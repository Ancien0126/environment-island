import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { islandLayout, makeTerrain, modelFor, landHeight, fishSwim } from './island-art';
import { GROUNDWATER_CUTAWAY, GUIDE_STOPS, ISLAND_SCALE, ISLAND_LENGTH, ISLAND_WIDTH, EXTENSIONS, LIMITS } from './config';
import { CameraAnimator } from './camera-animator';
import {createIslandGuide} from './island-guide';
import { TourManager } from './tour-manager';
import { createWeatherScene, dressIsland, type Weather } from './storybook';
import { createObservationModel, observationReading, openGroundwaterCutaway, type ObservationSeries } from './observation-models';
import type { IslandManifest,LayerId,Slot,VisualState,Vec3 } from './types';

export enum CameraMode {
  ORBIT = 'orbit',
  EXPLORE = 'explore',
  AUTO_TOUR = 'autoTour',
}

type Batch={meshes:THREE.InstancedMesh[]; local:THREE.Matrix4[]; slots:Slot[]; cellIds:string[]; kind:'fish'|'forest'|'terrace'};
type CameraPose={position:THREE.Vector3;target:THREE.Vector3};
const observationViews:Record<string,{center?:Vec3;offset:Vec3;width:number;height:number}>={
 'fish.bay':{center:[-51,0,2],offset:[-18,26,17],width:34,height:23},
 'forest.slope':{center:[-27,13,-23],offset:[17,27,24],width:29,height:22},
 'agri.terrace':{center:[49,7,-1],offset:[-12,26,24],width:25,height:18},
 'air.qingdao':{center:[45,20,-31],offset:[-13,16,24],width:16,height:20},
 'agri.erosion':{offset:[8,10,10],width:9,height:7},
 'agri.cereal':{offset:[-6,14,15],width:13,height:9},
 'agri.fertilizer':{offset:[7,9,12],width:8,height:7},
 'agri.well':{center:[(GROUNDWATER_CUTAWAY.left+GROUNDWATER_CUTAWAY.right)/2,1.75,GROUNDWATER_CUTAWAY.lip],offset:[-.8,5,19],width:14,height:13},
 'agri.film':{offset:[2,14,15],width:13,height:9},
 'agri.replenishment':{offset:[-9,14,13],width:8,height:10},
};
export interface AssetResult { ready:boolean; message:string; warnings:string[] }
export class IslandScene {
 scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(38,1,.1,1200);
 renderer:THREE.WebGLRenderer|null=null; controls:OrbitControls|null=null;
 manifest:ReturnType<typeof islandLayout>|null=null; private root:THREE.Group|null=null;
 private batches:Batch[]=[]; private water:THREE.Mesh[]=[]; private waterBase=new Map<THREE.Mesh,THREE.Material|THREE.Material[]>();
 private states:VisualState[]=[]; private frame=0; private clock=new THREE.Clock();private disposed=false;
 private hotspotRoot:HTMLElement; private hotspotElements:{el:HTMLButtonElement;position:THREE.Vector3}[]=[];
 private observationModels=new Map<string,ReturnType<typeof createObservationModel>>();
 private observationSeries:ObservationSeries|null=null;
 private homeSet=false;
 private weatherScene:ReturnType<typeof createWeatherScene>|null=null;
 private sails:THREE.Group|undefined;
 private layerBindings=new Map<LayerId,(state:VisualState)=>void>();
 private resizeObserver:ResizeObserver;
 private ray=new THREE.Raycaster();
 private pointer=new THREE.Vector2();
 private contacts=new Map<number,{startX:number;startY:number;x:number;y:number;dragged:boolean;ground?:THREE.Vector3}>();
 private pointerEvents=new AbortController();
 private guideHead=new THREE.Vector3();
 private foxLabel=document.createElement('span');
 private talkButton=document.querySelector<HTMLElement>('#guide-talk');
 private observationView?:{id:string;previous:CameraPose;from:CameraPose;started:number;returning:boolean;resumeTour:boolean};
 private reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

 // 新增：交互增强
 private cameraAnimator: CameraAnimator | null = null;
 guide=createIslandGuide();
 public nearby='';
 public onNearby?: (id:string)=>void;
 private tourManager: TourManager | null = null;
 private currentMode: CameraMode = CameraMode.ORBIT;
 public onModeChange?: (mode: CameraMode) => void;
 constructor(private container:HTMLElement,private onPoint:(id:LayerId)=>void){
  this.hotspotRoot=document.createElement('div');this.hotspotRoot.className='hotspots';container.append(this.hotspotRoot);
  this.foxLabel.className='fox-map-label';this.foxLabel.textContent='小狐狸';
  this.scene.background=new THREE.Color('#dce9eb');this.camera.position.set(90,80,105);
  try{
   this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:false});
   this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
   this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
   this.renderer.toneMapping=THREE.NeutralToneMapping;this.renderer.domElement.setAttribute('aria-label','可旋转、缩放和平移的岛屿场景');
   this.renderer.domElement.tabIndex=0;container.prepend(this.renderer.domElement);
   const canvas=this.renderer.domElement,options={signal:this.pointerEvents.signal};
   canvas.addEventListener('pointerdown',this.startGesture,options);
   canvas.addEventListener('pointermove',this.moveGesture,options);
   canvas.addEventListener('pointerup',this.endGesture,options);
   canvas.addEventListener('lostpointercapture',this.cancelGesture,options);
   canvas.addEventListener('pointercancel',this.cancelGesture,options);
   canvas.addEventListener('wheel',event=>{
    if(this.currentMode!==CameraMode.EXPLORE)return;
    event.preventDefault();
    const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1);
    this.zoom(Math.exp(THREE.MathUtils.clamp(pixels*.0016,-1,1)));
   },{...options,passive:false});
   this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;
   this.controls.maxPolarAngle=Math.PI*.49;this.controls.minDistance=15;this.controls.maxDistance=260;

   // 初始化交互增强功能
   this.cameraAnimator = new CameraAnimator(this.camera, this.controls);
   this.guide.setActive(false);
   this.tourManager = new TourManager(this.cameraAnimator,target=>this.guide.animal.localToWorld(target.set(0,1.55,0)));
   this.weatherScene=createWeatherScene(this.scene);
  }catch(e){console.warn('WebGL unavailable',e)}
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);this.resize();this.animate();
 }
 private resize(){const w=this.container.clientWidth,h=this.container.clientHeight;this.camera.aspect=w/Math.max(h,1);this.camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.max(Math.tan(THREE.MathUtils.degToRad(19)),0.555/Math.max(this.camera.aspect,0.1))));this.camera.updateProjectionMatrix();this.renderer?.setSize(w,h);}
 setWeather(weather:Weather){this.weatherScene?.setWeather(weather)}
 getCamera(){const target=!this.observationView&&this.currentMode===CameraMode.EXPLORE?this.guide.cameraTarget:this.controls?.target;return {position:this.camera.position.toArray(),target:target?.toArray()??[0,0,0]}}
 registerSceneLayer(id:LayerId,apply:(state:VisualState)=>void):()=>void {
  if(this.layerBindings.has(id))throw new Error(`图层 ${id} 已注册场景回调`);
  this.layerBindings.set(id,apply);const current=this.states.find(s=>s.id===id);if(current)apply(current);
  return ()=>this.layerBindings.delete(id);
 }
 resetCamera(){
  if(this.currentMode===CameraMode.EXPLORE){this.guide.resetView();return}
  if(!this.manifest)return;
  this.camera.position.fromArray(this.manifest.camera.position).multiplyScalar(ISLAND_SCALE);
  this.controls?.target.fromArray(this.manifest.camera.target).multiplyScalar(ISLAND_SCALE);this.controls?.update();
  this.camera.updateMatrixWorld();
 }
 rotateView(dx:number,dy:number){if(this.currentMode===CameraMode.EXPLORE)this.guide.rotateView(dx,dy)}
 zoom(factor:number){
  if(this.currentMode===CameraMode.EXPLORE){this.guide.zoomView(factor);return}
  if(!this.controls)return;
  this.camera.position.sub(this.controls.target).multiplyScalar(factor).clampLength(this.controls.minDistance,this.controls.maxDistance).add(this.controls.target);
  this.controls.update();
 }
 async loadIslandAssets():Promise<AssetResult>{
  if(!this.renderer)return {ready:false,message:'当前浏览器无法启用 WebGL，数据与图表仍可查看。',warnings:[]};
  let candidate:THREE.Group|null=null;
  try{
   const m=islandLayout();
   candidate=makeTerrain();candidate.scale.setScalar(ISLAND_SCALE);
   const warnings:string[]=[];
   const sails=dressIsland(candidate);
   this.clearAssets();this.manifest=m;this.root=candidate;this.scene.add(candidate);candidate=null;this.sails=sails;
   this.root!.getObjectByName('water_surface')?.traverse(o=>{if(o instanceof THREE.Mesh){this.water.push(o);this.waterBase.set(o,o.material);o.material=Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone()}});
   const fishSlots:Slot[]=Array.from({length:LIMITS.fish},()=>({position:[0,0,0],rotation:[0,0,0],scale:m.fish.scale}));
   const specs:[Batch['kind'],Slot[],string[]][]=[['fish',fishSlots,fishSlots.map((_,i)=>`fish-${i}`)],...(['forest','terrace'] as const).map(kind=>[kind,m.grids[kind].flatMap(c=>c.slots),m.grids[kind].flatMap(c=>c.slots.map(()=>c.cellId))] as [Batch['kind'],Slot[],string[]])];
   for(const spec of specs)this.addBatch(modelFor(spec[0]),...spec);
   openGroundwaterCutaway(this.root);
   this.root.add(this.guide.animal,this.guide.marker);
   this.guide.setActive(true);
   this.hotspotRoot.replaceChildren();this.hotspotElements=[];
   this.hotspotRoot.append(this.foxLabel);
   for(const point of EXTENSIONS){
    const model=createObservationModel(point.id,this.root);
    if(point.id!=='agri.well')model.root.position.y=landHeight(model.root.position.x,model.root.position.z);
    this.root.add(model.root);
    this.observationModels.set(point.id,model);
   }
   const nativeIds=new Set(m.hotspots.map(h=>h.id));
   for(const h of [...m.hotspots,...EXTENSIONS.filter(h=>!nativeIds.has(h.id))]){
    const el=document.createElement('button');
    el.className='hotspot';
    el.dataset.point=h.id;
    el.classList.toggle('hotspot-observation',EXTENSIONS.some(point=>point.id===h.id));
    el.textContent=h.label;
    el.title=`打开 ${h.label} 数据图表`;
    el.addEventListener('click',()=>this.onPoint(h.id));
    this.hotspotRoot.append(el);
    this.hotspotElements.push({el,position:new THREE.Vector3(h.position[0],this.observationModels.has(h.id)&&h.id!=='agri.well'?landHeight(h.position[0],h.position[2])+4:h.position[1],h.position[2]).multiplyScalar(ISLAND_SCALE)});
   }
   if(!this.homeSet){this.resetCamera();this.homeSet=true}
   if(this.controls){this.controls.minDistance=m.camera.minDistance??15;this.controls.maxDistance=m.camera.maxDistance??260}
   this.applyVisualState(this.states);
   return {ready:true,message:'模型已载入',warnings};
  }catch(e){if(candidate)this.disposeObject(candidate);return {ready:false,message:`等待模型：${e instanceof Error?e.message:String(e)}`,warnings:[]}}
 }
 private addBatch(model:THREE.Group,kind:Batch['kind'],slots:Slot[],cellIds:string[]){
  model.updateMatrixWorld(true);const batch:Batch={kind,slots,cellIds,meshes:[],local:[]};
  model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)throw new Error('动态复用模型暂不支持骨骼，请交付静态网格 GLB')});
  if(!slots.length){this.disposeObject(model);return}
  model.traverse(o=>{if(o instanceof THREE.Mesh){const mesh=new THREE.InstancedMesh(o.geometry,o.material,slots.length);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.castShadow=true;mesh.receiveShadow=true;mesh.count=0;mesh.frustumCulled=false;mesh.scale.setScalar(ISLAND_SCALE);this.scene.add(mesh);batch.meshes.push(mesh);batch.local.push(o.matrixWorld.clone())}});
  if(!batch.meshes.length)throw new Error(`${kind} GLB 内无可实例化网格`);
  this.batches.push(batch);
 }
 applyVisualState(states:VisualState[]):void {
  this.states=states;
  this.updateObservations();
  const air=states.find(s=>s.id==='air.qingdao');const haze=air?.enabled&&air.available?(air.airHazeStrength??0):0;
  this.scene.fog=haze?new THREE.FogExp2('#b5ccd4',haze*.0075):null;
  const water=states.find(s=>s.id==='fish.turbidity');const strength=water?.enabled&&water.available?(water.waterHazeStrength??0):0;
  for(const mesh of this.water){
   const originals=this.waterBase.get(mesh)!;const base=Array.isArray(originals)?originals:[originals], materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
   materials.forEach((mat,i)=>{mat.copy(base[i]);const color=(mat as THREE.MeshStandardMaterial).color;if(color&&strength)color.lerp(new THREE.Color('#777c60'),strength*.75)});
  }
  this.updateBatches(this.clock.getElapsedTime());
  for(const state of states)this.layerBindings.get(state.id)?.(state);
 }
 setObservationSeries(series:ObservationSeries):void{
  this.observationSeries=series;
  this.updateObservations();
 }
 private updateObservations(){
  const year=this.states[0]?.selectedYear??2000;
  for(const [id,model] of this.observationModels){
   const {sourceYear,value}=observationReading(this.observationSeries,id,year);
   const label=model.update(value,year);
   const button=this.hotspotRoot.querySelector<HTMLButtonElement>('button[data-point="'+id+'"]');
   if(button){
    const title=(button.textContent??'')+' · '+label+(sourceYear!==undefined&&sourceYear!==year?` · 使用 ${sourceYear} 年数据`:'');
    button.title=title;
    button.setAttribute('aria-label',title);
    button.classList.toggle('hotspot-no-reading',value===undefined);
   }
  }
 }
 private updateBatches(time:number,fishOnly=false){
  if(!this.manifest)return;
  for(const b of this.batches){
   if(fishOnly&&b.kind!=='fish')continue;
   const id=b.kind==='fish'?'fish.bay':b.kind==='forest'?'forest.slope':'agri.terrace';const state=this.states.find(s=>s.id===id);
   let count=0;
   if(state?.enabled&&state.available){
    const cellOffset=new Map<string,number>();
    b.slots.forEach((slot,i)=>{
     const cell=b.cellIds[i];const offset=cellOffset.get(cell)??0;cellOffset.set(cell,offset+1);
     const active=b.kind==='fish'?i<(state.fishCount??0):offset<((b.kind==='forest'?state.treeCounts:state.terraceCounts)?.[cell]??0);
     if(!active)return;
     const t=new THREE.Object3D();t.position.fromArray(slot.position);t.rotation.set(...slot.rotation);t.scale.fromArray(slot.scale);
     if(b.kind==='fish'){
      const {x,y,z,yaw}=fishSwim(i,time);
      t.position.set(x,y,z);
      t.rotation.y=yaw;
     }
     t.updateMatrix();b.meshes.forEach((mesh,j)=>mesh.setMatrixAt(count,new THREE.Matrix4().multiplyMatrices(t.matrix,b.local[j])));count++;
    });
   }
   b.meshes.forEach(mesh=>{mesh.count=count;mesh.instanceMatrix.needsUpdate=true});
  }
 }
 private startGesture=(event:PointerEvent)=>{
  if(event.button!==0||!this.root)return;
  const ground=this.contacts.size===0?this.pickGround(event):undefined;
  this.contacts.set(event.pointerId,{startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,dragged:false,ground});
  if(this.contacts.size>1)for(const p of this.contacts.values())p.dragged=true;
  if(this.currentMode===CameraMode.EXPLORE)this.renderer?.domElement.setPointerCapture(event.pointerId);
 };
 private moveGesture=(event:PointerEvent)=>{
  const g=this.contacts.get(event.pointerId);
  if(!g)return;
  if(!g.dragged&&Math.hypot(event.clientX-g.startX,event.clientY-g.startY)<6)return;
  g.dragged=true;
  if(this.currentMode===CameraMode.EXPLORE){
   if(this.contacts.size===1)this.rotateView(event.clientX-g.x,event.clientY-g.y);
   else if(this.contacts.size===2){
    const other=[...this.contacts.values()].find(p=>p!==g)!;
    const before=Math.hypot(g.x-other.x,g.y-other.y),after=Math.hypot(event.clientX-other.x,event.clientY-other.y);
    if(before>2&&after>2)this.zoom(before/after);
   }
  }
  g.x=event.clientX;g.y=event.clientY;
 };
 private endGesture=(event:PointerEvent)=>{
  const g=this.contacts.get(event.pointerId);
  if(!g)return;
  this.moveGesture(event);
  this.contacts.delete(event.pointerId);
  if(!g.dragged&&g.ground)this.guide.walkTo(g.ground.x,g.ground.z);
 };
 private cancelGesture=(event:PointerEvent)=>{this.contacts.delete(event.pointerId)};
 private pickGround=(event:PointerEvent)=>{
  if(!this.root||!this.renderer||document.querySelector('dialog[open]'))return;
  const ground=this.root.getObjectByName('island_ground');
  if(!ground)return;
  const rect=this.renderer.domElement.getBoundingClientRect();
  this.pointer.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
  this.camera.updateMatrixWorld();
  this.ray.setFromCamera(this.pointer,this.camera);
  const hit=this.ray.intersectObject(ground,false)[0];
  if(hit)return this.root.worldToLocal(hit.point);
 };
 private keepFoxInFrame(){
  if(!this.root||!this.controls||this.cameraAnimator?.animating)return;
  this.camera.updateMatrixWorld();
  const fox=this.guide.animal.localToWorld(this.guideHead.set(0,1.55,0));
  const screen=fox.clone().project(this.camera);
  if(Math.abs(screen.x)<.9&&Math.abs(screen.y)<.78&&Math.abs(screen.z)<1)return;
  if(Math.abs(screen.z)<1){
   screen.x=THREE.MathUtils.clamp(screen.x,-.89,.89);screen.y=THREE.MathUtils.clamp(screen.y,-.77,.77);
   fox.sub(screen.unproject(this.camera));
  }else fox.sub(this.controls.target);
  this.controls.target.add(fox);this.camera.position.add(fox);this.controls.update();
 }
 private animate=()=>{
  if(this.disposed)return;this.frame=requestAnimationFrame(this.animate);

  // 根据当前模式更新控制器
  const exploring=this.currentMode===CameraMode.EXPLORE;
  const now=performance.now(),framing=!!this.observationView;
  if(this.root)this.guide.update(this.camera,now,exploring&&!framing);
  if(framing)this.updateObservationView(now);
  if(!framing&&this.currentMode===CameraMode.ORBIT){
   this.controls?.update();
   this.keepFoxInFrame();
  }
  if(!framing&&this.currentMode===CameraMode.AUTO_TOUR)this.tourManager?.update();
  if(exploring){
    let nearest='',best=7;
    const p=this.guide.animal.position;
    for(const [id,[x,z]] of Object.entries(GUIDE_STOPS)){
     const distance=Math.hypot(x-p.x,z-p.z);
     if(distance<best){nearest=id;best=distance}
    }
    if(nearest!==this.nearby){this.nearby=nearest;this.onNearby?.(nearest)}
  }

  if(!document.hidden){
    const time=this.clock.getElapsedTime();
    this.updateBatches(time,true);
    this.weatherScene?.animate(time,this.sails);
    this.renderer?.render(this.scene,this.camera);
    this.foxLabel.hidden=exploring;
    if(!this.foxLabel.hidden){
     this.guideHead.set(0,3.12,0);this.guide.animal.localToWorld(this.guideHead).project(this.camera);
     this.foxLabel.hidden=Math.abs(this.guideHead.z)>1;
     this.foxLabel.style.left=(50+50*this.guideHead.x)+'%';
     this.foxLabel.style.top=(50-50*this.guideHead.y)+'%';
    }
    if(this.currentMode===CameraMode.EXPLORE&&this.nearby&&this.talkButton){
     this.guideHead.set(0,3.12,0);this.guide.animal.localToWorld(this.guideHead).project(this.camera);
     const rect=this.container.getBoundingClientRect();
     this.talkButton.style.left=(rect.left+(this.guideHead.x*.5+.5)*rect.width)+'px';
     this.talkButton.style.top=(rect.top+(.5-this.guideHead.y*.5)*rect.height)+'px';
    }
    for(const h of this.hotspotElements){const p=h.position.clone().project(this.camera);h.el.hidden=this.currentMode===CameraMode.EXPLORE||p.z>1||p.z< -1||Math.abs(p.x)>1||Math.abs(p.y)>1;h.el.style.left=`${(p.x*.5+.5)*100}%`;h.el.style.top=`${(-p.y*.5+.5)*100}%`}
  }
 };
 private disposeObject(object:THREE.Object3D){object.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())}})}
 private clearAssets(){for(const b of this.batches)for(const mesh of b.meshes){this.scene.remove(mesh);mesh.dispose();this.disposeObject(mesh)}this.batches=[];if(this.root){this.guide.animal.removeFromParent();this.scene.remove(this.root);this.disposeObject(this.root)}this.root=null;this.sails=undefined;this.observationModels.clear();this.water=[];for(const material of this.waterBase.values())(Array.isArray(material)?material:[material]).forEach(m=>m.dispose());this.waterBase.clear()}

 // ============ 新增：交互增强方法 ============

 /**
  * 聚焦到热点
  */
 focusOnHotspot(layerId: LayerId): void {
   if(this.observationView)return;
   const hotspot = this.hotspotElements.find(h => {
     return h.el.dataset.point === layerId;
   });

   if (hotspot && this.cameraAnimator) {
     this.cameraAnimator.focusOnHotspot(hotspot.position, 30, 20, 1500);
   }
 }

 private currentObservationPose():CameraPose{
  const target=new THREE.Vector3();
  this.camera.getWorldDirection(target);
  const distance=this.camera.position.distanceTo(
   !this.observationView&&this.currentMode===CameraMode.EXPLORE?this.guide.cameraTarget:this.controls!.target);
  return {position:this.camera.position.clone(),target:target.multiplyScalar(Math.max(1,distance)).add(this.camera.position)};
 }

 beginObservationView(id:string):void{
  if(!this.root||!this.controls||!observationViews[id])return;
  const pending=this.observationView,from=this.currentObservationPose();
  const resumeTour=pending?.resumeTour??!!this.tourManager?.playing;
  if(resumeTour)this.tourManager?.pause();
  this.cameraAnimator?.stop();this.guide.clear();this.controls.enabled=false;
  this.observationView={id,previous:pending?.previous??from,from,started:performance.now(),returning:false,resumeTour};
 }

 endObservationView():void{
  const view=this.observationView;
  if(!view||view.returning)return;
  view.from=this.currentObservationPose();
  view.started=performance.now();view.returning=true;
 }

 private updateObservationView(now:number):void{
  const view=this.observationView!,spec=observationViews[view.id];
  let destination=view.previous;
  if(!view.returning){
   const model=this.observationModels.get(view.id)?.root.position;
   const center=spec.center?new THREE.Vector3(...spec.center):model!.clone().add(new THREE.Vector3(0,1,0));
   center.multiplyScalar(ISLAND_SCALE);
   const direction=new THREE.Vector3(...spec.offset).multiplyScalar(ISLAND_SCALE);
   const tanY=Math.tan(THREE.MathUtils.degToRad(this.camera.getEffectiveFOV()*.5));
   const distance=Math.max(direction.length(),spec.width*ISLAND_SCALE/(1.6*tanY*this.camera.aspect),spec.height*ISLAND_SCALE/(1.03*tanY));
   const position=center.clone().add(direction.setLength(distance));
   const right=new THREE.Vector3().crossVectors(this.camera.up,direction).normalize();
   const up=new THREE.Vector3().crossVectors(direction,right).normalize();
   // Lower the optical axis so the exhibit sits above the dialogue bubble.
   const target=center.clone().addScaledVector(up,-.3*distance*tanY);
   position.y=Math.max(position.y,ISLAND_SCALE*landHeight(position.x/ISLAND_SCALE,position.z/ISLAND_SCALE)+3);
   destination={position,target};
  }
  const progress=this.reducedMotion.matches?1:THREE.MathUtils.clamp((now-view.started)/(view.returning?650:1000),0,1);
  const eased=progress*progress*(3-2*progress);
  this.camera.position.lerpVectors(view.from.position,destination.position,eased);
  this.controls!.target.lerpVectors(view.from.target,destination.target,eased);
  this.camera.lookAt(this.controls!.target);
  if(view.returning&&progress===1){
   this.observationView=undefined;
   this.controls!.enabled=this.currentMode!==CameraMode.EXPLORE;
   if(view.resumeTour&&this.currentMode===CameraMode.AUTO_TOUR)this.tourManager?.resume();
  }
 }

 /**
  * 切换相机模式
  */
 setCameraMode(mode: CameraMode): void {
   if (this.currentMode === mode) return;
   this.observationView=undefined;

   const oldMode = this.currentMode;
   this.currentMode = mode;

   // 退出旧模式
   if (oldMode === CameraMode.EXPLORE) {
     this.nearby='';this.onNearby?.('');this.resetCamera();
   } else if (oldMode === CameraMode.AUTO_TOUR) {
     this.tourManager?.pause();
   }

   // 进入新模式
   if (mode === CameraMode.ORBIT) {
     if (this.controls) {
       this.controls.enabled = true;
     }
   } else if (mode === CameraMode.EXPLORE) {
     if (this.controls) {
       this.controls.enabled = false;
     }
     this.cameraAnimator?.stop();
   } else if (mode === CameraMode.AUTO_TOUR) {
     // 导览模式保持OrbitControls启用，允许用户旋转视角
     if (this.controls) {
       this.controls.enabled = true;
     }
     this.tourManager?.start();
   }

   this.contacts.clear();
   this.onModeChange?.(mode);
 }

 /**
  * 获取当前相机模式
  */
 getCameraMode(): CameraMode {
   return this.currentMode;
 }

 /**
  * 获取导览管理器
  */
 getTourManager(): TourManager | null {
   return this.tourManager;
 }

 /**
  * 获取相机动画器
  */
 getCameraAnimator(): CameraAnimator | null {
   return this.cameraAnimator;
 }

 playArrival(onShore:()=>void,onLand:()=>void,onReady:()=>void=()=>{}){
   const animator=this.cameraAnimator,controls=this.controls;
   if(!animator||!controls||!this.root){onReady();onLand();return}
   const fox=this.guide.animal.getWorldPosition(new THREE.Vector3());
   this.guide.setActive(false);
   controls.enabled=false;
   const framing=this.camera.aspect<.8?1.18:1;
   this.camera.position.set(-149,87,129).multiplyScalar(framing);
   controls.target.set(-41,7,3);controls.update();
   // Present the bay from its settled starting pose before the camera moves.
   this.renderer?.render(this.scene,this.camera);
   onReady();
   animator.flyTo(new THREE.Vector3(-95,53,71).multiplyScalar(framing),new THREE.Vector3(-49,11,5),3100,()=>{
     onShore();
     const target=fox.clone();target.y+=2.75;
     animator.flyTo(target.clone().add(new THREE.Vector3(0,11.5,20)),target,2900,onLand);
   });
 }

 /**
  * 鸟瞰模式
  */
 birdEyeView(): void {
   const halfFov=Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2));
   const radius=Math.max(ISLAND_LENGTH,ISLAND_WIDTH/this.camera.aspect)*ISLAND_SCALE;
   this.cameraAnimator?.birdEyeView(new THREE.Vector3(0,0,0),radius*1.16/halfFov+15,1500);
 }

 dispose(){
   this.disposed=true;
   cancelAnimationFrame(this.frame);
   this.resizeObserver.disconnect();
   this.controls?.dispose();
   this.guide.marker.removeFromParent();
   this.pointerEvents.abort();
   this.clearAssets();
   this.weatherScene?.dispose();
   this.layerBindings.clear();
   this.renderer?.dispose();
   this.hotspotRoot.remove();

   // 清理新增的控制器
   this.cameraAnimator?.dispose();
   this.guide.dispose();
   this.tourManager?.dispose();
 }
}
export async function loadIslandAssets(scene:IslandScene):Promise<AssetResult>{return scene.loadIslandAssets()}
export function applyVisualState(scene:IslandScene,states:VisualState[]):void{scene.applyVisualState(states)}

import * as THREE from 'three';
import { bindConservationSlope, ink, landHeight } from './island-art';
import { EXTENSIONS, GROUNDWATER_CUTAWAY as cutaway } from './config';
import type {Vec3} from './types';

export type ObservationSeries = Record<string, Record<string, number>>;
export function observationReading(series:ObservationSeries|null,id:string,year:number){
 const records=series?.[id];
 const years=Object.keys(records??{}).map(Number).filter(y=>Number.isFinite(records?.[y])).sort((a,b)=>a-b);
 const sourceYear=years.filter(y=>y<=year).at(-1)??years[0];
 return {sourceYear,value:records?.[sourceYear]};
}

// The cutaway uses island world coordinates and opens toward the shoreline.
export function openGroundwaterCutaway(island:THREE.Object3D){
 for(const name of ['island_ground','riverbed','offshore_fade','water_surface']){
  island.getObjectByName(name)?.traverse(object=>{
   if(!(object instanceof THREE.Mesh))return;
   for(const material of Array.isArray(object.material)?object.material:[object.material]){
    const prepareMaterial=material.onBeforeCompile;
    const shaderKey=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>shaderKey+'|groundwater-cutaway';
    material.onBeforeCompile=(...args:Parameters<THREE.Material['onBeforeCompile']>)=>{
     const [shader,renderer]=args;
     prepareMaterial.call(material,shader,renderer);
     shader.vertexShader='varying vec3 cutawayPosition;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ncutawayPosition = transformed;');
     shader.fragmentShader='varying vec3 cutawayPosition;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
       if (cutawayPosition.x > ${cutaway.left.toFixed(1)} && cutawayPosition.x < ${cutaway.right.toFixed(1)} &&
           cutawayPosition.z > ${cutaway.lip.toFixed(1)} && cutawayPosition.z < ${cutaway.front.toFixed(1)}) discard;`);
    };
    material.needsUpdate=true;
   }
  });
 }
}
interface Exhibit {
 ground: Vec3;
 range: [number,number];
 metric: string;
 unit: string;
}
const exhibits:Record<string,Exhibit>={
 'agri.erosion': {ground:[-50,0,-35],range:[71.5,73.25],metric:'全国水土保持率',unit:'%'},
 'agri.cereal': {ground:[8,7.38,5],range:[250e6,700e6],metric:'全国谷物总产量',unit:'t'},
 'agri.fertilizer': {ground:[28,5.17,14],range:[0,60e6],metric:'全国化肥总用量（N + P₂O₅ + K₂O）',unit:'t'},
 'agri.well': {ground:[-12,0,cutaway.back],range:[-8,8],metric:'华北平原潜水 · 年平均埋深距平',unit:'m'},
 'agri.film': {ground:[15,3.84,20],range:[0,150],metric:'有公开值样本的残留中位数',unit:'kg/ha'},
 'agri.replenishment': {ground:[-23,.04,15],range:[0,18],metric:'石家庄生态补水全年合计',unit:'亿 m³'},
};

export function createObservationModel(id:string,island:THREE.Object3D){
 const spec=exhibits[id];
 const root=new THREE.Group(), reading=new THREE.Group();
 root.name=id;
 root.position.fromArray(EXTENSIONS.find(point=>point.id===id)?.position??spec.ground);
 if(id==='agri.well')root.position.set((cutaway.left+cutaway.right)/2,0,cutaway.back);
 root.add(reading);
 function mesh(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent=root){
   const item=new THREE.Mesh(geometry,ink(color));
   item.position.set(x,y,z);parent.add(item);return item;
 }
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string,parent=root)=>
   mesh(new THREE.BoxGeometry(w,h,d),color,x,y,z,parent);
 const cylinder=(x:number,y:number,z:number,top:number,bottom:number,h:number,color:string,parent=root)=>
   mesh(new THREE.CylinderGeometry(top,bottom,h,12),color,x,y,z,parent);
 const steps=(objects:THREE.Object3D[])=>(value:number)=>objects.forEach((item,i)=>item.visible=i<Math.ceil(value*objects.length));
 const localGround=(x:number,z:number)=>landHeight(root.position.x+x,root.position.z+z)-landHeight(root.position.x,root.position.z);
 function fieldSurface(x:number,z:number,width:number,depth:number,lift:number,color:string){
   const geometry=new THREE.PlaneGeometry(width,depth,Math.ceil(width/.3),Math.ceil(depth/.3));
   geometry.rotateX(-Math.PI/2);
   const vertices=geometry.getAttribute('position');
   for(let i=0;i<vertices.count;i++){
     vertices.setY(i,localGround(x+vertices.getX(i),z+vertices.getZ(i))+lift);
   }
   geometry.computeVertexNormals();
   mesh(geometry,color,x,0,z).receiveShadow=true;
 }
 let apply:(value:number)=>void;
 let onMissing:(()=>void)|undefined;
 switch(id){
  case 'agri.erosion': {
   const paint=bindConservationSlope(island,root.position.x,root.position.z);
   apply=paint;
   onMissing=()=>paint(undefined);
   break;
  }
  case 'agri.cereal': {
   fieldSurface(0,0,10,7,.09,'#826549');
   for(let row=0;row<6;row++)fieldSurface(0,row-2.5,9.25,.65,.19,row%2?'#a88455':'#97734d');
   const stalks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.055,.085,1,6),ink('#829950'),72);
   const heads=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.23,1),ink('#ebbc58'),72);
   for(const batch of [stalks,heads]){
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batch.frustumCulled=false;reading.add(batch);
   }
   const pose=new THREE.Object3D();
   apply=value=>{
    for(let i=0;i<72;i++){
     const x=(i%12-5.5)*.78,z=Math.floor(i/12)-2.5+.11*Math.cos(i*3.1);
     const y=localGround(x,z)+.19,height=(.55+1.22*value)*(.9+.2*(i%5)/4);
     pose.position.set(x,y+height*.5,z);pose.scale.set(1,height,1);pose.updateMatrix();stalks.setMatrixAt(i,pose.matrix);
     pose.position.y=y+height;pose.scale.set(.68,1.45,.68);pose.updateMatrix();heads.setMatrixAt(i,pose.matrix);
    }
    stalks.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;
   };
   break;
  }
  case 'agri.fertilizer': {
   fieldSurface(0,0,4.8,5.5,.11,'#9a7851');
   for(const z of [-1.4,0,1.4]){
    for(let i=-3;i<=3;i++){
     const x=.55*i;
     box(x,localGround(x,z)+.23,z,.49,.22,1.16,i%2?'#b18a61':'#c29b6d');
    }
   }
   const bags=Array.from({length:20},(_,i)=>{
    const tier=Math.floor(i/8),slot=i%8;
    const x=(slot%4-1.5)*.87,z=(Math.floor(slot/4)-.5)*1.38;
    const bag=mesh(new THREE.CapsuleGeometry(.29,.43,4,8),tier===0?'#e8ddba':'#c3dcd4',x,localGround(x,z)+.57+tier*.52,z,reading);
    bag.rotation.z=Math.PI/2;
    bag.scale.y=.88;
    return bag;
   });
   apply=steps(bags);
   break;
  }
  case 'agri.well': {
   // Cross-sections run from the shaded rear wall to the open shoreline.
   const lip=cutaway.lip-cutaway.back, floorY=-4.4;
   const terrain=(x:number,z:number)=>landHeight(root.position.x+x,cutaway.back+z);
   const arch=(x:number)=>Math.sqrt(Math.max(0,1-(x/5.65)**2));
   const roof=(x:number,z:number)=>terrain(x,z)-.5-(1-arch(x))*3.6
      +.12*Math.sin(x*2+z)*arch(x);
   function surface(uCount:number,vCount:number,point:(u:number,v:number)=>number[],color:string){
    const vertices:number[]=[],indices:number[]=[];
    for(let j=0;j<=vCount;j++)for(let i=0;i<=uCount;i++){
     vertices.push(...point(i/uCount,j/vCount));
     if(i<uCount&&j<vCount){
      const a=j*(uCount+1)+i,b=a+uCount+1;
      indices.push(a,b,a+1,a+1,b,b+1);
     }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const rock=mesh(geometry,color,0,0,0);
    rock.material.side=THREE.DoubleSide;
    return rock;
   }
   const bands=['#89694c','#b6946d','#edd6a8','#c1a47c'];
   bands.forEach((color,k)=>surface(64,1,(u,v)=>{
    const x=12*u-6,y=terrain(x,lip);
    return [x,THREE.MathUtils.lerp(y,roof(x,lip),(k+v)/bands.length),lip];
   },color));
   surface(48,12,(u,v)=>{
    const x=12*u-6,z=v*lip;return [x,roof(x,z),z];
   },'#cfb88e');
   surface(48,8,(u,v)=>{
    const x=12*u-6,z=.3*Math.sin(x*1.8)*Math.sin(Math.PI*v);
    return [x,THREE.MathUtils.lerp(floorY,roof(x,0),v),z];
   },'#8e785f');
   for(const sign of [-1,1])surface(10,12,(u,v)=>{
    const z=v*lip,x=sign*(5.65+.35*u-.48*Math.sin(Math.PI*u));
    return [x,THREE.MathUtils.lerp(floorY,roof(sign*6,z),u),z];
   },'#c6aa80');
   // The pool intersects a sloping basin, so the exposed banks follow its level.
   const basinZ=4.25;
   const radius=(angle:number)=>1+.065*Math.cos(3*angle)+.04*Math.sin(5*angle);
   surface(72,16,(u,v)=>{
    const angle=u*Math.PI*2,r=radius(angle)*v;
    return [5.65*r*Math.cos(angle),floorY+2.55*v*v,basinZ+3.85*r*Math.sin(angle)];
   },'#dfc79c');
   const pool=surface(72,3,(u,v)=>{
    const angle=u*Math.PI*2,r=radius(angle)*v;
    return [5.65*r*Math.cos(angle),0,3.85*r*Math.sin(angle)];
   },'#30c9c4');
   pool.name='groundwater-saturated-zone';reading.add(pool);pool.position.z=basinZ;
   for(let i=0;i<18;i++){
    const x=5*Math.sin(i*2.4),z=.7+3*((i*.618)%1),height=.28+.65*((i*.37)%1);
    const tooth=mesh(new THREE.ConeGeometry(.13+.06*(i%3),height,7),'#e2cb9f',x,roof(x,z)-height/2+.04,z);
    tooth.rotation.z=Math.PI;
   }
   const ground=terrain(2.4,1.5);
   cylinder(2.4,ground+.18,1.5,.45,.49,.36,'#ccc5aa');
   cylinder(2.4,ground+.38,1.5,.32,.32,.04,'#385d63');
   apply=value=>{
    const height=.35+1.9*(1-value),radiusScale=Math.sqrt(height/2.55);
    pool.position.y=floorY+height+.015;
    pool.scale.set(radiusScale,1,radiusScale);
   };
   break;
  }
  case 'agri.film': {
   fieldSurface(0,0,10,7,.09,'#826549');
   for(let row=0;row<6;row++)fieldSurface(0,row-2.5,9.25,.65,.19,row%2?'#a88455':'#97734d');
   const scraps=Array.from({length:30},(_,i)=>{
    const x=((i*7)%5-2)*1.78+.19*Math.cos(i*3),z=(i*5%6)-2.5+.12*Math.sin(i);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([
       -.37,.02,-.24, .29,0,-.31, .45,.07,.13, .07,.02,.29, -.25,.11,.15,
    ],3));
    geometry.setIndex([0,4,1,1,4,2,2,4,3]);geometry.computeVertexNormals();
    const scrap=mesh(geometry,i%3?'#e4eef1':'#c4d7de',x,localGround(x,z)+.24,z,reading);
    scrap.material.side=THREE.DoubleSide;scrap.rotation.y=i*.7;return scrap;
   });
   apply=steps(scraps);
   break;
  }
  case 'agri.replenishment': {
   box(0,.2,0,3.9,.45,7.3,'#7b786c');
   for(const x of [-1.8,1.8])box(x,.62,0,.44,1.18,7.4,'#b2ac95');
   const water=box(0,.49,0,3.05,.28,6.8,'#419fc3',reading);
   apply=value=>{water.scale.set(.48+value*.52,1+value*2,.18+value*.82)};
   break;
  }
  default: throw new Error('未知观测模型 '+id);
 }
 return {root,update(value:number|undefined,year:number){
   reading.visible=value!==undefined;
   if(value===undefined){onMissing?.();return year+' 年无观测'}
   const [min,max]=spec.range;
   apply(THREE.MathUtils.clamp((value-min)/(max-min),0,1));
   return spec.metric+' '+value.toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+spec.unit;
 }};
}


import * as T from 'three';
import PF from 'pathfinding';
import {isWalkable, landHeight} from './island-art';
import {GUIDE_SPAWN, ISLAND_SCALE} from './config';
import {createFoxCharacter} from './fox-character';

type Step = [number,number];
const bounds=100;
const movementKeys=new Set(['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright']);

function clearSegment(x:number,z:number,tx:number,tz:number){
 const steps=Math.ceil(Math.hypot(tx-x,tz-z)/.35);
 for(let i=1;i<=steps;i++){
  if(!isWalkable(x+(tx-x)*i/steps,z+(tz-z)*i/steps))return false;
 }
 return true;
}

export function createIslandGuide(){
 const {animal,animate}=createFoxCharacter();
 const marker=new T.Mesh(new T.RingGeometry(.48,.64,36),new T.MeshBasicMaterial({
  color:'#ffef92',side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false
 }));
 marker.name='walk-destination';marker.visible=false;
 animal.position.set(GUIDE_SPAWN[0],landHeight(...GUIDE_SPAWN),GUIDE_SPAWN[1]);animal.rotation.y=.24;

 let active=false,talking=false,last=0,grid:InstanceType<typeof PF.Grid>|undefined;
 let path:Step[]=[];
 const finder=new PF.AStarFinder({diagonalMovement:PF.DiagonalMovement.OnlyWhenNoObstacles});
 const keys=new Set<string>(),events=new AbortController();
 const cameraTarget=new T.Vector3(),eye=new T.Vector3();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const defaultPitch=Math.atan2(11.5,20),defaultDistance=23;
 let yaw=0,pitch=defaultPitch,viewDistance=defaultDistance;
 function rotateView(dx:number,dy:number){
  yaw-=dx*.007;
  pitch=T.MathUtils.clamp(pitch+dy*.006,.22,1.2);
 }
 function zoomView(factor:number){
  viewDistance=T.MathUtils.clamp(viewDistance*factor,12,72);
 }
 function resetView(){
  yaw=0;pitch=defaultPitch;viewDistance=defaultDistance;
 }
 function cancelPath(){path=[];marker.visible=false}
 function clear(){keys.clear();cancelPath()}
 function press(key:string,on:boolean){
  if(!on){keys.delete(key);return}
  if(active&&!talking){cancelPath();keys.add(key)}
 }
 window.addEventListener('blur',clear,{signal:events.signal});
 window.addEventListener('keydown',e=>{
  if(!active||talking||!movementKeys.has(e.key.toLowerCase())||document.querySelector('dialog[open]')||
   (e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,[contenteditable="true"]')))return;
  e.preventDefault();press(e.key.toLowerCase(),true);
 },{signal:events.signal});
 window.addEventListener('keyup',e=>press(e.key.toLowerCase(),false),{signal:events.signal});

 function walkTo(x:number,z:number){
  if(!active||talking)return false;
  clear();
  if(!isWalkable(x,z))return false;
  const p=animal.position;
  if(!clearSegment(p.x,p.z,x,z)){
   if(!grid){
    const size=2*bounds+1;
    grid=new PF.Grid(Array.from({length:size},(_,j)=>
     Array.from({length:size},(_,i)=>isWalkable(i-bounds,j-bounds)?0:1)));
   }
   function cell(px:number,pz:number):Step|undefined{
    let nearest:Step|undefined,best=Infinity;
    for(let j=Math.floor(pz)-1;j<=Math.ceil(pz)+1;j++){
     for(let i=Math.floor(px)-1;i<=Math.ceil(px)+1;i++){
      const d=Math.hypot(i-px,j-pz);
      if(d<best&&grid!.isWalkableAt(i+bounds,j+bounds)&&clearSegment(px,pz,i,j)){
       nearest=[i+bounds,j+bounds];best=d;
      }
     }
    }
    return nearest;
   }
   const start=cell(p.x,p.z),end=cell(x,z);
   if(!start||!end)return false;
   const route=finder.findPath(...start,...end,grid.clone());
   if(!route.length)return false;
   const waypoints=PF.Util.compressPath(route).map(([i,j]):Step=>[i-bounds,j-bounds]);
   let [sx,sz]=[p.x,p.z];
   for(const [tx,tz] of waypoints){
    if(!clearSegment(sx,sz,tx,tz))return false;
    sx=tx;sz=tz;
   }
   path=waypoints;
  }
  path.push([x,z]);marker.position.set(x,landHeight(x,z)+.06,z);
  const normal=new T.Vector3(landHeight(x-.2,z)-landHeight(x+.2,z),.4,landHeight(x,z-.2)-landHeight(x,z+.2)).normalize();
  marker.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
  marker.visible=true;return true;
 }
 function update(camera:T.PerspectiveCamera,now:number,followCamera=true){
  if(!active)return;
  const dt=Math.min(.1,(now-last)/1000);last=now;
  const p=animal.position,distance=7*dt;
  let movementYaw=yaw;
  if(!followCamera){
   camera.getWorldDirection(eye);
   movementYaw=Math.hypot(eye.x,eye.z)>.001?Math.atan2(-eye.x,-eye.z):0;
  }
  const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
  const right=down('d','arrowright')-down('a','arrowleft'),back=down('s','arrowdown')-down('w','arrowup');
  let dx=right*Math.cos(movementYaw)+back*Math.sin(movementYaw),dz=back*Math.cos(movementYaw)-right*Math.sin(movementYaw);
  let step=distance;
  if(path.length){
   const [x,z]=path[0];dx=x-p.x;dz=z-p.z;step=Math.min(distance,Math.hypot(dx,dz));
   if(Math.hypot(dx,dz)<=distance+.00001)path.shift();
   if(!path.length)marker.visible=false;
  }
  const norm=Math.hypot(dx,dz),ox=p.x,oz=p.z;
  if(norm){
   const x=p.x+dx*step/norm,z=p.z+dz*step/norm;
   if(clearSegment(p.x,p.z,x,z)){p.x=x;p.z=z}
   else if(!marker.visible){
    if(isWalkable(x,p.z))p.x=x;
    if(isWalkable(p.x,z))p.z=z;
   }else cancelPath();
  }
  const walking=Math.hypot(p.x-ox,p.z-oz)>.001;
  if(walking||talking){
   const target=talking?Math.atan2(camera.position.x-p.x*ISLAND_SCALE,camera.position.z-p.z*ISLAND_SCALE)+.12:
    Math.atan2(p.x-ox,p.z-oz);
   animal.rotation.y+=Math.atan2(Math.sin(target-animal.rotation.y),Math.cos(target-animal.rotation.y))*(reduced.matches?1:1-Math.exp(-14*dt));
  }
  p.y=landHeight(p.x,p.z);
  animate(reduced.matches?0:now/1000,walking,talking);
  cameraTarget.copy(p).multiplyScalar(ISLAND_SCALE);
  cameraTarget.y+=talking?2.15:2.75;
  if(!followCamera)return;
  const radius=talking?viewDistance*(14/defaultDistance):viewDistance,angle=talking?.38:pitch;
  eye.set(Math.sin(yaw)*Math.cos(angle),Math.sin(angle),Math.cos(yaw)*Math.cos(angle)).multiplyScalar(radius).add(cameraTarget);
  eye.y=Math.max(eye.y,ISLAND_SCALE*landHeight(eye.x/ISLAND_SCALE,eye.z/ISLAND_SCALE)+4);
  camera.position.lerp(eye,reduced.matches?1:1-Math.exp(-7*dt));camera.lookAt(cameraTarget);
 }
 return {animal,marker,update,walkTo,press,clear,rotateView,zoomView,resetView,cameraTarget,
  setTalking(value:boolean){talking=value&&active;clear()},
  setActive(value:boolean){active=value;talking=false;clear();last=performance.now();animate(0,false,false)},
  dispose(){
   events.abort();marker.removeFromParent();marker.geometry.dispose();marker.material.dispose();animal.removeFromParent();
   const materials=new Set<T.Material>();
   animal.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();materials.add(o.material)}});
   materials.forEach(m=>m.dispose());
  }};
}

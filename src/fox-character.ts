import * as THREE from 'three';
import {ink} from './island-art';

export function createFoxCharacter(){
 const animal=new THREE.Group(),rig=new THREE.Group(),head=new THREE.Group();
 animal.name='island-fox';
 animal.add(rig);
 rig.add(head);
 head.position.y=1.82;

 const fur=ink('#ef9e53'),cream=ink('#fff0ce'),socks=ink('#7b4c4a');
 const eyes=ink('#322739'),glint=ink('#fffae8'),blush=ink('#ed886c');
 const jacket=ink('#59a998'),collar=ink('#afe1b0'),bag=ink('#d49767');
 const sphere=()=>new THREE.SphereGeometry(1,24,16);
 function oval(parent:THREE.Object3D,material:THREE.MeshToonMaterial,
               x:number,y:number,z:number,sx:number,sy:number,sz:number){
  const part=new THREE.Mesh(sphere(),material);
  part.position.set(x,y,z);
  part.scale.set(sx,sy,sz);
  part.castShadow=true;
  parent.add(part);
  return part;
 }

 oval(rig,jacket,0,.86,-.04,.545,.58,.415);
 oval(rig,collar,0,1.28,.04,.42,.15,.338);
 oval(rig,bag,0,.91,-.405,.3,.35,.152);
 oval(rig,cream,0,1.018,-.535,.238,.109,.047);
 for(const y of [.83,1.015])oval(rig,cream,0,y,.379,.044,.044,.025);

 oval(head,fur,0,0,0,.808,.716,.674);
 oval(head,cream,0,-.222,.487,.602,.329,.25);
 const nose=oval(head,eyes,0,-.111,.716,.128,.078,.079);
 nose.rotation.z=.1;
 const mouth=oval(head,eyes,0,-.295,.714,.086,.031,.023);
 const tongue=oval(head,blush,0,-.335,.736,.044,.028,.012);
 tongue.visible=false;
 const legs:THREE.Group[]=[],arms:THREE.Group[]=[],lids:THREE.Group[]=[],ears:THREE.Group[]=[];
 for(const side of [-1,1]){
  const ear=new THREE.Group();
  ear.position.set(side*.485,.468,-.036);
  ear.rotation.z=-side*.26;
  head.add(ear);ears.push(ear);
  oval(ear,fur,0,.225,0,.222,.459,.173);
  oval(ear,blush,0,.242,.117,.139,.32,.073);
  oval(head,cream,side*.491,-.177,.444,.277,.28,.187);
  const lid=new THREE.Group();
  lid.position.set(side*.314,.02,.589);
  lid.rotation.y=side*.2;
  head.add(lid);lids.push(lid);
  oval(lid,eyes,0,0,0,.11,.149,.054);
  oval(lid,glint,-.026,.053,.043,.033,.038,.019);
  oval(head,blush,side*.508,-.113,.597,.09,.039,.029).rotation.y=side*.31;

  const arm=new THREE.Group(),leg=new THREE.Group();
  arm.position.set(side*.43,1.112,0);
  arm.rotation.z=side*.265;
  rig.add(arm);arms.push(arm);
  oval(arm,jacket,0,-.112,0,.162,.236,.168);
  oval(arm,fur,0,-.303,.014,.135,.153,.136);
  leg.position.set(side*.232,.327,0);
  rig.add(leg);legs.push(leg);
  oval(leg,fur,0,-.084,.01,.151,.192,.151);
  oval(leg,socks,0,-.177,.093,.194,.15,.269);
 }

 const tail=new THREE.Group();
 tail.position.set(.05,.63,-.377);
 rig.add(tail);
 oval(tail,fur,.115,.242,-.424,.291,.333,.535).rotation.x=.46;
 oval(tail,cream,.143,.367,-.754,.254,.259,.311).rotation.x=.46;

 function animate(timeSeconds:number,walking:boolean,talking:boolean){
  const phase=timeSeconds*13;
  const step=walking?Math.sin(phase):0;
  rig.position.y=walking?.065*Math.abs(Math.sin(phase)):.013+.013*Math.sin(timeSeconds*2.7);
  head.rotation.z=walking?.029*step:talking?.095:Math.sin(timeSeconds*1.35)*.035;
  head.rotation.x=talking?Math.sin(timeSeconds*6)*.056:walking?-.045:0;
  tail.rotation.y=(walking?.3:.105)*Math.sin(timeSeconds*(walking?8:2.4));
  const blink=Math.min(1,Math.abs((timeSeconds+.7)%4.25-4.08)/.115);
  lids.forEach(lid=>lid.scale.y=.055+.945*blink);
  legs.forEach((leg,i)=>leg.rotation.x=(i===0?1:-1)*step*.46);
  arms.forEach((arm,i)=>arm.rotation.x=(i===0?-1:1)*step*.33+
   (talking&&i===1?-.55+.22*Math.sin(timeSeconds*7):0));
  ears.forEach((ear,i)=>ear.rotation.z=(i===0?1:-1)*(.26+.035*Math.sin(timeSeconds*4+i)));
  mouth.scale.y=talking?.039+.049*Math.abs(Math.sin(timeSeconds*13)):.031;
  tongue.visible=talking;
 }

 return {animal,animate};
}

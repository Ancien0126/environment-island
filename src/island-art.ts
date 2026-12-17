import * as T from 'three';
import { COTTAGES, GROUNDWATER_CUTAWAY, ISLAND_LENGTH, ISLAND_SCALE, ISLAND_WIDTH, LIMITS, RANDOM_SEED } from './config';
import type { IslandManifest, GridCell, Slot } from './types';

const ramp = new T.DataTexture(new Uint8Array([62, 106, 185, 237, 255]), 5, 1, T.RedFormat);
ramp.minFilter = ramp.magFilter = T.NearestFilter;
ramp.needsUpdate = true;
export const ink = (color: T.ColorRepresentation, vertices = false) =>
  new T.MeshToonMaterial({ color, gradientMap: ramp, vertexColors: vertices });

const clamp = T.MathUtils.clamp;
function coast(a: number) {
  const bay = Math.atan2(Math.sin(a - 3.02), Math.cos(a - 3.02));
  const bluff=a-1.9;
  return 1 + 0.1*Math.sin(3*a+0.4) + 0.065*Math.cos(5*a) - 0.54*Math.exp(-bay*bay/0.125)
    +.17*Math.exp(-bluff*bluff/.06);
}
const paths: [number,number][][]=[
  [[-31,8],[-31,14],[-23,20],[-9,23],[5,22],[15,16],[26,9],[35,-1],[37,-13],[41,-29]],
  [[-31,14],[-38,20],[-43,27],[-35,35],[-26,40],[-21,47]],
  [[-9,23],[-11,9],[-16,-5],[-21,-15],[-28,-22],[-40,-25],[-47,-32]],
  [[5,22],[16,28],[31,33],[41,30],[46,19],[43,7],[35,-1]],
];
const pathEdges=paths.flatMap(path=>path.slice(1).map(([bx,bz],i)=>{
  const [ax,az]=path[i],dx=bx-ax,dz=bz-az;
  return {ax,az,dx,dz,lengthSquared:dx*dx+dz*dz};
}));
function trailDistance(x:number,z:number){
  let best=Infinity;
  for(const {ax,az,dx,dz,lengthSquared} of pathEdges){
    const px=x-ax,pz=z-az,t=clamp((px*dx+pz*dz)/lengthSquared,0,1);
    best=Math.min(best,(px-t*dx)**2+(pz-t*dz)**2);
  }
  return Math.sqrt(best);
}
function nearCutaway(x:number,z:number,margin=0){
  const {left,right,lip,front}=GROUNDWATER_CUTAWAY;
  return x>left-margin&&x<right+margin&&z>lip-margin&&z<front+margin;
}
export function isWalkable(x:number,z:number){
  if(Math.hypot(x-45,z+31)<4.1||Math.hypot(x+19,z+33)<3.9)return false;
  for(const [cx,cz,angle,size] of COTTAGES){
    const dx=x-cx,dz=z-cz,cos=Math.cos(angle),sin=Math.sin(angle);
    if(Math.abs(dx*cos-dz*sin)<3.25*size+.45&&Math.abs(dx*sin+dz*cos)<2.5*size+.45)return false;
  }
  return landHeight(x,z)>.27&&!nearCutaway(x,z,.65);
}
export function landHeight(x: number, z: number) {
  const u=x/ISLAND_WIDTH, v=z/ISLAND_LENGTH, edge=coast(Math.atan2(v,u))-Math.hypot(u,v);
  if(edge<-.055){
    const offshore=(-edge-.055)*35;
    const shelf=T.MathUtils.smoothstep(offshore,0,14);
    const ridge=Math.sin(x*.24+z*.16+.6*Math.sin(z*.32));
    const channel=Math.cos(z*.17-x*.08);
    return -1.65-.29*offshore+shelf*(1.55*ridge+.8*channel);
  }
  const hill=(cx:number,cz:number,w:number,d:number)=>Math.exp(-((x-cx)**2/w+(z-cz)**2/d));
  const rise=3.4+20*hill(-29,-28,420,290)+17*hill(39,-29,260,230)+5.4*hill(49,9,370,540)
    +2.6*hill(-1,10,500,620)+11*hill(-21,49,126,115);
  return -1.65 + 1.65*T.MathUtils.smoothstep(edge,-0.055,0)
    + rise*T.MathUtils.smoothstep(edge,0,0.27)
    + T.MathUtils.smoothstep(edge,0.05,0.22)*(0.45*Math.sin(x*.32+z*.12)+.34*Math.sin(z*.43));
}

const terraceWidth=25.2, terracePitch=2.45;
function terraceZ(x:number,row:number){
  return -16+row*terracePitch+.008*(x-47)**2+1.5*Math.sin((x-37)*.13)
    - Math.max(0,46-x)*Math.max(0,row-7)*.20;
}
function treadPoint(x:number,row:number,fraction:number){
  const z=terraceZ(x,row+fraction),back=terraceZ(x,row+.01),front=terraceZ(x,row+.99);
  const y=Math.max(landHeight(x,back),landHeight(x,(back+front)/2),landHeight(x,front));
  return new T.Vector3(x,y+.16,z);
}
function grid(kind:'forest'|'terrace'):GridCell[] {
  return Array.from({length:144},(_,i)=>{
    const row=Math.floor(i/12), col=i%12;
    const slots:Slot[]=[];
    const n=kind==='forest'?LIMITS.treePerCell:LIMITS.terracePerCell;
    for(let j=0;j<n;j++){
      const f=kind==='forest';
      if(f){
        const x=-42+col*4.25+(j%3)*.96+.65*Math.sin(row*.78+col);
        const seedZ=-35+row*1.82+Math.floor(j/3)*.82+1.6*Math.sin(col*.85+row*.27);
        let z=seedZ;
        // Find the nearest planting position on this contour outside the sails and the trail.
        for(let offset=0;;offset++){
          const delta=Math.ceil(offset/2)*.55*(offset%2===1?1:-1);
          z=seedZ+delta;
          if(Math.hypot(x+19,z+33)>=10.8&&trailDistance(x,z)>=2.8)break;
        }
        const scale=.97+((i*13+j*7)%11)*.052;
        slots.push({position:[x,landHeight(x,z),z],rotation:[0,i*2.4+j,0],scale:[scale,scale,scale]});
      }else{
        const x=38+(col+.5)*terraceWidth/12,strip=(j+.5)/LIMITS.terracePerCell;
        const p=treadPoint(x,row,strip),tangent=treadPoint(x+.5,row,strip).sub(treadPoint(x-.5,row,strip)).normalize();
        // Each narrow crop strip follows the tread's cross-slope and plan curvature.
        slots.push({position:p.toArray(),rotation:[0,-Math.atan2(tangent.z,tangent.x),Math.asin(tangent.y)],scale:[terraceWidth/12,1,1]});
      }
    }
    return {cellId:'r'+String(row).padStart(2,'0')+'c'+String(col).padStart(2,'0'),slots};
  });
}
const fishSchools=[
  {x:-46,z:2,rx:6.7,rz:2.15},
  {x:-62,z:-6,rx:5,rz:3},
  {x:-63,z:9,rx:5,rz:3},
  {x:-67,z:2,rx:6,rz:5},
];
export function fishSwim(index:number,time:number){
  // Keep half the visible fish in the inner bay, including at low counts.
  const band=index%6;
  const school=fishSchools[band<3?0:band-2];
  const phase=time*.24+index*2.399963+RANDOM_SEED%71;
  const rx=school.rx*(.57+.43*((index*37%61)/60));
  const rz=school.rz*(.58+.42*((index*19%59)/58));
  const x=school.x+Math.cos(phase)*rx,z=school.z+Math.sin(phase)*rz;
  const y=T.MathUtils.lerp(-1.37,-1.18,(index*23%60)/59);
  const yaw=Math.atan2(-Math.sin(phase)*rx,Math.cos(phase)*rz)+.1*Math.sin(phase*20);
  return {x,y,z,yaw};
}
export function islandLayout():Pick<IslandManifest,'camera'|'grids'|'hotspots'|'fish'> {
  return {
    camera:{position:[-50,89,174],target:[0,3,0],minDistance:6,maxDistance:335},
    grids:{forest:grid('forest'),terrace:grid('terrace')},
    fish:{min:[-73,-1.37,-9],max:[-39.3,-1.18,12],scale:[1,1,1]},
    hotspots:[{id:'fish.bay',label:'江湾 · 长江干流',position:[-46,2,2]},
      {id:'forest.slope',label:'山林 · 延安',position:[-18,landHeight(-18,-18)+5,-18]},
      {id:'agri.terrace',label:'梯田 · 庄浪',position:[49,landHeight(49,-1)+4,-1]},
      {id:'air.qingdao',label:'空气质量 · 青岛',position:[45,landHeight(45,-31)+19,-31]}],
  };
}

function solid(parent:T.Object3D,shape:T.BufferGeometry,color:string,x:number,y:number,z:number) {
  const mesh=new T.Mesh(shape,ink(color));
  mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true;
  parent.add(mesh); return mesh;
}
export function modelFor(kind:'fish'|'forest'|'terrace'){
  const g=new T.Group();
  if(kind==='forest'){
    solid(g,new T.CylinderGeometry(.075,.15,1.7,8),'#855f48',0,.85,0);
    for(const [i,x,y,z] of [[0,0,2,0],[1,-.37,1.61,.17],[2,.43,1.8,.1]]){
      const leaves=solid(g,new T.IcosahedronGeometry(i===0?.79:.55,1),['#579752','#73ab52','#93bb59'][i],x,y,z);
      leaves.scale.y=1.17;
    }
  }else if(kind==='fish'){
    const body=solid(g,new T.SphereGeometry(1,20,12),'#d47832',0,0,0);
    body.scale.set(.32,.34,.92);
    body.material.emissive.set('#a34b18');body.material.emissiveIntensity=.56;
    const belly=solid(g,new T.SphereGeometry(1,16,10),'#fff1b4',0,-.095,.185);
    belly.scale.set(.293,.265,.68);
    belly.material.emissive.set('#e2ab5e');belly.material.emissiveIntensity=.45;
    const tailShape=new T.Shape();
    tailShape.moveTo(-.7,0);tailShape.quadraticCurveTo(-1.14,.125,-1.47,.36);
    tailShape.quadraticCurveTo(-1.39,.16,-1.27,0);
    tailShape.quadraticCurveTo(-1.39,-.16,-1.47,-.36);
    tailShape.quadraticCurveTo(-1.14,-.125,-.7,0);
    const tail=solid(g,new T.ShapeGeometry(tailShape),'#d78638',0,0,0);
    tail.rotation.y=-Math.PI/2;tail.material.side=T.DoubleSide;
    for(const sign of [-1,1]){
      const fin=solid(g,new T.SphereGeometry(1,10,8),'#ffc76e',sign*.27,-.025,.02);
      fin.scale.set(.225,.041,.292);fin.rotation.y=sign*.45;
      solid(g,new T.SphereGeometry(.075,8,6),'#283542',sign*.225,.105,.57);
    }
  }else{
    solid(g,new T.BoxGeometry(.98,.26,.43),'#748e3f',0,.07,0);
    for(const z of [-.15,0,.15]){
      solid(g,new T.BoxGeometry(.985,.09,.075),'#bed377',0,.23,z);
    }
  }
  return g;
}

function addTerraceTreads(root:T.Group){
  const vertices:number[]=[],colors:number[]=[];
  const shade=[new T.Color('#96633b'),new T.Color('#c4a065'),new T.Color('#e3bc7b')];
  function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:number){
    const color=shade[tint];
    for(const point of [a,b,c,c,b,d]){
      vertices.push(...point.toArray());colors.push(color.r,color.g,color.b);
    }
  }
  for(let row=0;row<12;row++){
    for(let col=0;col<36;col++){
      const left=38+col*terraceWidth/36,right=left+terraceWidth/36;
      const front=treadPoint(left,row,.98),frontRight=treadPoint(right,row,.98);
      const back=treadPoint(left,row,.02),backRight=treadPoint(right,row,.02);
      const below=(p:T.Vector3)=>new T.Vector3(p.x,landHeight(p.x,p.z)-.16,p.z);
      quad(front,frontRight,back,backRight,1);
      quad(below(front),below(frontRight),front,frontRight,0);
      quad(below(backRight),below(back),backRight,back,0);
      if(col===0)quad(below(back),below(front),back,front,0);
      if(col===35)quad(below(frontRight),below(backRight),frontRight,backRight,0);
      const crest=front.clone().lerp(back,.07),rightCrest=frontRight.clone().lerp(backRight,.07);
      crest.y+=.05;rightCrest.y+=.05;
      quad(front,frontRight,crest,rightCrest,2);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const material=ink('#ffffff',true);material.side=T.DoubleSide;
  const treads=new T.Mesh(geometry,material);
  treads.name='terrace-treads';treads.receiveShadow=true;root.add(treads);
}

export function bindConservationSlope(island:T.Object3D,cx:number,cz:number){
  const terrain=island.getObjectByName('island_ground') as T.Mesh<T.BufferGeometry>;
  const positions=terrain.geometry.getAttribute('position'),colors=terrain.geometry.getAttribute('color');
  const patch:{index:number;base:T.Color;weight:number;tone:number}[]=[];
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i),y=positions.getY(i);
    const radius=Math.hypot((x-cx)/12,(z-cz)/8);
    if(radius>=1||y<=2.1)continue;
    const margin=T.MathUtils.smoothstep(trailDistance(x,z),1.8,2.6);
    const weight=(1-T.MathUtils.smoothstep(radius,.52,1))*margin;
    if(weight>0)patch.push({index:i,base:new T.Color().fromBufferAttribute(colors,i),weight,
      tone:.91+.09*Math.sin(x*.7+z*.43)*Math.cos(z*.56)});
  }
  const soil=new T.Color('#ac7950'),grass=new T.Color('#6da34c'),shade=new T.Color(),color=new T.Color();
  let previous:number|undefined;
  return (cover:number|undefined)=>{
    if(cover===previous)return;
    previous=cover;
    for(const {index,base,weight,tone} of patch){
      color.copy(base);
      if(cover!==undefined)color.lerp(shade.copy(soil).lerp(grass,cover).multiplyScalar(tone),weight);
      colors.setXYZ(index,color.r,color.g,color.b);
    }
    colors.needsUpdate=true;
  };
}

export function makeTerrain(){
  const root=new T.Group();
  const surface=new T.PlaneGeometry(180,148,300,252);
  surface.rotateX(-Math.PI/2);
  const positions=surface.getAttribute('position'),colors=[];
  const color=new T.Color(),grass=new T.Color('#99c75d'),darkGrass=new T.Color('#579d62'),sand=new T.Color('#ffd99b'),stone=new T.Color('#b18170');
  for(let i=0;i<positions.count;i++){
    const px=positions.getX(i),pz=positions.getZ(i);
    const x=px+Math.sign(px)*Math.max(0,Math.abs(px)-79)**2;
    const z=pz+Math.sign(pz)*Math.max(0,Math.abs(pz)-63)**2;
    const y=landHeight(x,z);
    positions.setXYZ(i,x,y,z);
    const slope=Math.hypot(landHeight(x+.5,z)-y,landHeight(x,z+.5)-y)*2;
    const path=1-T.MathUtils.smoothstep(trailDistance(x,z),1.05,1.8);
    color.copy(grass).lerp(darkGrass,clamp(.25+.2*Math.sin(x*.27+z*.11)+slope*.17,0,.9));
    color.lerp(stone,T.MathUtils.smoothstep(slope,1.2,2.4)*.95);
    color.lerp(sand,Math.max(1-T.MathUtils.smoothstep(y,.7,2.1),path*.92));
    if(y>1.5){
      const meadow=.5+.5*Math.sin(.63*x+.37*z+1.8*Math.sin(.29*z))*Math.cos(.47*z-.18*x);
      color.multiplyScalar(.94+.095*meadow);
    }
    if(y<.8){
      const ripple=Math.sin(2.8*x+.8*z+1.3*Math.sin(z*.65));
      color.multiplyScalar(.91+.075*ripple+.045*Math.cos(x*1.4-z*1.8));
    }
    colors.push(color.r,color.g,color.b);
  }
  surface.setAttribute('color',new T.Float32BufferAttribute(colors,3));surface.computeVertexNormals();
  const terrain=new T.Mesh(surface,ink('#ffffff',true));terrain.name='island_ground';terrain.receiveShadow=true;root.add(terrain);
  addTerraceTreads(root);
  let seed=42;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const stoneShape=new T.IcosahedronGeometry(1,1);
  const rocks=new T.InstancedMesh(stoneShape,ink('#ffffff'),170);
  const pose=new T.Object3D();
  for(let i=0;i<rocks.count;i++){
    const a=random()*Math.PI*2, r=coast(a)+random()*.065-.035;
    const x=Math.cos(a)*ISLAND_WIDTH*r,z=Math.sin(a)*ISLAND_LENGTH*r,size=.25+random()**2*1.75;
    pose.position.set(x,landHeight(x,z)+size*.24,z);pose.rotation.set(random(),a,random());
    pose.scale.set(size*1.5,size*.83,size);pose.updateMatrix();rocks.setMatrixAt(i,pose.matrix);
    if(nearCutaway(x,z,2))rocks.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0));
    rocks.setColorAt(i,color.set(i%3===0?'#bbac9d':'#948e91'));
  }
  rocks.castShadow=true;rocks.receiveShadow=true;root.add(rocks);
  const gravel=new T.InstancedMesh(stoneShape,ink('#ffffff'),680);
  for(let i=0;i<gravel.count;i++){
    const a=i*.061+random()*.12,r=coast(a)+.04*Math.sin(i*.08)+random()*.09;
    const x=ISLAND_WIDTH*r*Math.cos(a),z=ISLAND_LENGTH*r*Math.sin(a),size=.09+.29*random()**2;
    pose.position.set(x,landHeight(x,z)+size*.2,z);
    pose.scale.set(size*1.6,size*.65,size);
    if(nearCutaway(x,z,1))pose.scale.setScalar(0);
    pose.rotation.set(.2,a,random()*.35);pose.updateMatrix();
    gravel.setMatrixAt(i,pose.matrix);gravel.setColorAt(i,color.set(i%3?'#a49881':'#c3b597'));
  }
  root.add(gravel);
  const blossoms=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),ink('#ffffff'),2800);
  for(let i=0;i<blossoms.count;i++){
    const a=random()*Math.PI*2,r=Math.sqrt(random())*coast(a)*.94;
    const x=Math.cos(a)*ISLAND_WIDTH*r,z=Math.sin(a)*ISLAND_LENGTH*r,y=landHeight(x,z);
    pose.position.set(x,y+.12,z);pose.rotation.set(0,a,0);pose.scale.set(.10,.16,.1);
    if(y<1.7||nearCutaway(x,z)||trailDistance(x,z)<1.8)pose.scale.setScalar(0);
    pose.updateMatrix();blossoms.setMatrixAt(i,pose.matrix);
    blossoms.setColorAt(i,color.set(['#fff8ce','#ffcf68','#f7b4ba','#57964b'][i%4]));
  }
  root.add(blossoms);
  return root;
}

// The shore function mirrors the CPU height field so the surf follows each inlet.
export function ocean(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{time:{value:0},wind:{value:.6},deep:{value:new T.Color('#287eae')},sky:{value:new T.Color('#acdceb')}},
    vertexShader:`
      uniform float time,wind;
      attribute float bedHeight;
      varying float bed;
      varying vec3 pos;
      float waves(vec2 p) {
        return wind*(.24*sin(dot(p,vec2(.24,.10))-time*1.6)
          +.13*sin(dot(p,vec2(-.12,.34))-time*1.9)+.05*sin(p.x*.69+p.y*.41-time*2.5));
      }
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        pos=position;pos.y+=waves(pos.xz);w=modelMatrix*vec4(pos,1.);bed=bedHeight;gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform vec3 deep,sky;uniform float time,wind;
      varying float bed;
      varying vec3 pos;
      float coast(float a){float b=atan(sin(a-3.02),cos(a-3.02));float cliff=a-1.9;return 1.+.10*sin(3.*a+.4)+.065*cos(5.*a)-.54*exp(-b*b/.125)+.17*exp(-cliff*cliff/.06);}
      void main(){
        vec2 p=pos.xz;vec2 uv=p/vec2(${ISLAND_WIDTH.toFixed(1)},${ISLAND_LENGTH.toFixed(1)});float d=(length(uv)-coast(atan(uv.y,uv.x)))*62.;
        if(p.x>${GROUNDWATER_CUTAWAY.left.toFixed(1)} && p.x<${GROUNDWATER_CUTAWAY.right.toFixed(1)} &&
           p.y>${GROUNDWATER_CUTAWAY.lip.toFixed(1)} && p.y<${GROUNDWATER_CUTAWAY.front.toFixed(1)})discard;
        float wobble=sin(p.x*.65+p.y*.23-time)*.27+sin(p.y*.8+time*.9)*.15;
        float breaker=sin(d*3.0-time*2.3+wobble)*.5+.5;
        float coastFoam=smoothstep(.84,.98,breaker)*exp(-abs(d-.7)*.55)*(.58+.42*sin(dot(p,vec2(.31,.44))+wobble));
        float swell=sin(dot(p,vec2(.24,.10))-time*1.6)+.46*sin(dot(p,vec2(-.12,.34))-time*1.9);
        float ripple=p.y*3.4+p.x*.37+1.8*sin(p.x*.57-time)+.7*sin(p.y*.83+p.x*.91);
        float glints=smoothstep(.85,.98,sin(ripple+time*1.45))
          *smoothstep(.68,1.24,swell)*smoothstep(.1,.91,sin(p.x*1.27+p.y*.63+time));
        float depth=max(0.,pos.y-bed);
        float path=depth/max(.65,normalize(cameraPosition/${ISLAND_SCALE.toFixed(2)}-pos).y);
        vec3 transmission=exp(-vec3(.53,.19,.09)*path);
        vec3 bottomLight=vec3(.69,.77,.57)*(.92+.08*sin(p.x*2.8+p.y*.8+1.3*sin(p.y*.65)));
        vec3 base=mix(deep*.62,bottomLight,transmission);
        base*=.96+.04*smoothstep(-.42,.34,swell);
        float farFade=smoothstep(90.,420.,length(p));
        base=mix(base,sky,.91*farFade);
        float foam=clamp(coastFoam*1.4+glints*(.60+wind*.12)*(1.-farFade),0.,1.);
        float bayClarity=1.-smoothstep(.65,1.2,length((p-vec2(-55.,2.))/vec2(22.,14.)));
        float opacity=1.-mix(.68,.91,bayClarity)*exp(-mix(.48,.11,bayClarity)*path);
        gl_FragColor=vec4(mix(base,vec3(.88,1.,.96),foam),max(opacity,foam));
        #include <colorspace_fragment>
      }`,
  });
  const geometry=new T.PlaneGeometry(2,2,300,300);geometry.rotateX(-Math.PI/2);
  // Concentrate mesh detail around the island and stretch the outer rings to the horizon.
  const p=geometry.getAttribute('position');
  const stretch=(v:number)=>v*100+Math.sign(v)*Math.pow(Math.abs(v),7)*770;
  const bed=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=stretch(p.getX(i)),z=stretch(p.getZ(i));
    p.setXYZ(i,x,0,z);bed[i]=landHeight(x,z);
  }
  geometry.setAttribute('bedHeight',new T.BufferAttribute(bed,1));
  const sea=new T.Mesh(geometry,material);sea.name='animated_ocean';sea.renderOrder=2;return sea;
}

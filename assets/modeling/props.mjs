import * as T from 'three';
import { Batch, color, material, range, rand, pick, mix, surface } from './mesh.mjs';
import { ground, shore, pathX, gridSlots } from './terrain.mjs';

export function plantTree(batch,x,y,z,s,kind,tint){
  const P=(a,b,c)=>[x+a*s,y+b*s,z+c*s];
  const egg=(p,r,col,rot=0)=>batch.egg(P(...p),r.map(k=>k*s),col,[0,rot,0]);
  batch.pole(P(0,-.12,0),P(.07,1.95,0),.19*s,.10*s,'#715c43');
  if(kind==='pine'){
    for(const [dy,width,height] of [[1.1,1.22,1.85],[1.85,.98,1.75],[2.55,.68,1.55]]){
      const g=new T.LatheGeometry([[0,0],[.70,.025],[1,.13],[.88,.3],[.50,.66],[.05,1],[0,1.015]].map(([a,b])=>new T.Vector2(a,b)),9);
      batch.add(g,P(0,dy-.3,0),[width*s,height*s,width*s],tint,[0,dy,0],
        (a,b,c)=>color(tint).multiplyScalar(.78+.29*b+.06*a));
    }
  }else{
    batch.pole(P(0,.78,0),P(-.68,1.9,.1),.105*s,.065*s,'#766147');
    batch.pole(P(.02,1.1,0),P(.56,2.04,.13),.09*s,.05*s,'#766147');
    egg([-.52,2.22,.06],[.88,.97,.83],mix(tint,'#598061',.13),1);
    egg([.48,2.57,-.13],[1.0,1.22,.93],tint,.48);
    egg([.06,2.86,.28],[.90,1.05,.88],mix(tint,'#cbce76',.12),.72);
  }
}
export function treeModel(){
  const b=new Batch();plantTree(b,0,0,0,1,'oak','#81a35d');
  for(const [x,z] of [[-.19,.09],[.12,.16],[.14,-.13]]){
    b.pole([x*1.9,-.16,z*1.9],[0,.38,0],.085,.12,'#796746',6);
  }
  return b.mesh('slope_oak',material('oak_leaf_and_bark'));
}
export function terraceModel(){
  // Cross section includes a soil wall and a raised lip on the downhill (+Z) side.
  const section=[[-.50,-.53],[-.50,.07],[-.43,.13],[.24,.14],[.36,.21],[.46,.18],[.50,.05],[.50,-.53]];
  const strips=['#a37e51','#d2bd82','#8eae62','#b1bf73','#d2bc80','#b39863','#a58559'];
  const pts=[],cols=[],idx=[];
  for(let k=0;k<section.length-1;k++){
    const start=pts.length/3;
    for(const x of [-.493,.493])for(const [z,y] of section.slice(k,k+2)){
      pts.push(x,y,z);cols.push(...color(strips[k]).toArray());
    }
    idx.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  for(const x of [-.493,.493]){
    const q=pts.length/3;
    for(const [z,y] of section){pts.push(x,y,z);cols.push(...color('#b19363').toArray())}
    for(let i=1;i<section.length-1;i++)idx.push(q,q+i,q+i+1);
  }
  return surface(pts,idx,cols,'terrace_plot',material('terrace_soil_crop_rim',{side:T.DoubleSide}));
}
export function fishModel(){
  const group=new T.Group();group.name='bay_fish';
  const body=new Batch(),tail=new Batch();
  const geo=new T.SphereGeometry(1,12,8);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const z=pos.getZ(i),factor=.84+.21*z+.13*Math.cos(z*2.9);
    pos.setXYZ(i,pos.getX(i)*factor,pos.getY(i)*factor,z);
  }
  geo.computeVertexNormals();
  body.add(geo,[0,0,.04],[.21,.32,.75],'#8fa99d',[0,0,0],
    (x,y,z)=>mix('#d2d6bc','#345e61',.55+.46*y));
  for(const sign of [-1,1]){
    body.egg([sign*.133,.075,.49],[.075,.076,.078],'#d9cf9f');
    body.egg([sign*.181,.081,.505],[.042,.049,.044],'#314e4c');
    body.egg([sign*.175,-.095,.13],[.07,.10,.205],'#81998a',[0,sign*.38,sign*.36]);
  }
  body.egg([0,.236,.005],[.061,.167,.22],'#709491',[-.38,0,0]);
  const fin=new T.Shape();
  fin.moveTo(-.04,.07);fin.lineTo(.28,.40);fin.quadraticCurveTo(.36,.43,.32,.31);
  fin.lineTo(.17,0);fin.lineTo(.32,-.29);fin.quadraticCurveTo(.36,-.40,.27,-.35);
  fin.lineTo(-.04,-.06);fin.closePath();
  tail.add(new T.ExtrudeGeometry(fin,{depth:.045,bevelEnabled:true,bevelSize:.016,bevelThickness:.015,bevelSegments:1}),[-.022,0,0],[1,1,1],'#66878a',[0,Math.PI/2,0]);
  const tailNode=tail.mesh('tail_pivot',material('fin_sage'));tailNode.position.z=-.60;
  group.add(body.mesh('fish_body',material('fish_silver')),tailNode);return group;
}

function cottage(b,x,z,s,roof){
  const y=ground(x,z),P=(a,h,c)=>[x+a*s,y+h*s,z+c*s];
  const box=(a,h,c,w,t,d,col,rot=0)=>b.box(P(a,h,c),[w*s,t*s,d*s],col,[rot,0,0]);
  box(0,.02,0,4,.62,3.1,'#898b75');box(0,1.26,0,3.8,2.44,2.92,'#ebd9ae');
  // Gable end walls, beams and two overhanging roof planes.
  const tri=new T.Shape();tri.moveTo(-1.46,0);tri.lineTo(1.46,0);tri.lineTo(0,1.04);tri.closePath();
  b.add(new T.ExtrudeGeometry(tri,{depth:3.8,bevelEnabled:false}),P(-1.9,2.46,0),[s,s,s],'#ecdbb3',[0,Math.PI/2,0]);
  const angle=.605;
  for(const side of [-1,1]){
    box(0,2.91,side*.89,4.52,.20,2.2,roof,side*angle);
    for(let n=-9;n<=9;n++){
      const a=n*.232;
      b.pole(P(a,3.59,0),P(a,2.34,side*1.82),.047*s,.047*s,mix(roof,'#eed1a4',n%3===0?.26:.13),6);
    }
  }
  b.pole(P(-2.33,3.61,0),P(2.33,3.61,0),.125*s,.125*s,roof);
  box(.96,3.5,-.53,.46,1,.45,'#c6b99b');box(.96,4.05,-.53,.6,.15,.58,'#8b7764');
  box(-.55,.95,1.49,.74,1.84,.12,'#466d61');box(-.55,1.18,1.57,.5,.75,.05,'#73918a');
  for(const a of [.85,-1.36]){
    box(a,1.32,1.49,.68,.77,.14,'#637c72');box(a,1.32,1.57,.48,.55,.04,'#99b6ac');
    box(a,1.34,1.60,.52,.055,.04,'#ecdbb2');box(a,1.32,1.60,.05,.58,.04,'#ecdbb2');
    box(a,.89,1.60,.82,.12,.25,'#a48765');
  }
  box(-1.93,1.42,0,.12,.73,.89,'#54766c');box(-.55,.18,1.83,1.17,.22,.63,'#baae90');
}
function makeJetty(b){
  for(let i=0;i<=17;i++){
    const x=-17.45+i*.54;
    b.box([x,.96,5.55],[.505,.22,2.08],pick(['#c4a079','#b3956f','#c9ac80']),[0,.01*Math.sin(i),0]);
  }
  for(const x of [-17.55,-14.55,-11.6,-8.6])for(const z of [4.62,6.48]){
    b.pole([x,ground(x,z)-.18,z],[x,1.45,z],.16,.13,'#755f49');
    b.egg([x,1.45,z],[.16,.08,.16],'#bca37d');
  }
  // Small survey skiff: nested hull rings form a visibly open cockpit.
  const p=[],c=[],idx=[],N=18;
  for(const [w,len,y,paint] of [[.07,1.2,.12,'#557b73'],[.57,1.9,.45,'#5c847a'],[.6,1.94,.61,'#e8cea2'],[.46,1.71,.58,'#dcbf90'],[.29,1.38,.32,'#a08463']]){
    for(let i=0;i<N;i++){
      const a=Math.PI*2*i/N;
      p.push(-15.7+len*Math.cos(a),y+.10*Math.abs(Math.cos(a))**4,7.65+w*Math.sin(a));
      c.push(...color(paint).toArray());
    }
  }
  for(let j=0;j<4;j++)for(let i=0;i<N;i++){
    const a=j*N+i,h=j*N+(i+1)%N;idx.push(a,h,a+N,h,h+N,a+N);
  }
  for(let i=1;i<N-1;i++)idx.push(4*N,4*N+i,4*N+i+1);
  for(const x of [-16.35,-15.15])b.box([x,.54,7.65],[.22,.10,.89],'#c6a57e');
  b.pole([-17,.68,7.29],[-14.34,.70,8.02],.04,.05,'#886d50');
  return surface(p,idx,c,'survey_skiff',material('skiff_paint',{side:T.DoubleSide}));
}
function grasses(b,x,z,s,reed=false){
  const y=ground(x,z)-.05;
  for(let i=0;i<(reed?6:4);i++){
    const a=range(0,6.28),r=range(.04,.3)*s,h=range(.36,.92)*s;
    const X=x+r*Math.cos(a),Z=z+r*Math.sin(a);
    const tip=[X+.28*s*Math.cos(a),y+h,Z+.28*s*Math.sin(a)];
    b.pole([X,y,Z],tip,(reed?.065:.09)*s,.012*s,pick(reed?['#819a65','#83986b']:['#789757','#acc079','#86a263']),4);
    if(reed&&i%3===0)b.egg(tip,[.075*s,.22*s,.075*s],'#987849');
  }
}

export function buildScenery(){
  const plants=new Batch(),stones=new Batch(),houses=new Batch(),details=new Batch(),shadows=[];
  const plots=gridSlots('terrace').flatMap(cell=>cell.slots);
  const shadow=(x,z,r,alpha)=>shadows.push({x:x+r*.78,z:z-r*.45,r,alpha});
  const trees=[
    [-32,-14,5],[-24,-25,5],[-13,-28,6],[1,-28,5],[12,-21,5],[24,-17,5],[34,-9,3],
    [-31,22,3],[-22,24,4],[-14,25,3],[6,23,4],[25,22,3],[35,11,3],
    [-5,-2,3],[-1,13,2]
  ];
  for(const [cx,cz,n] of trees)for(let i=0;i<n;i++){
    const x=cx+range(-3.8,3.8),z=cz+range(-2.8,2.8);
    if(shore(x,z)<2||Math.abs(x-pathX(z))<1.5||plots.some(s=>Math.hypot(x-s.position[0],z-s.position[2])<2.25))continue;
    const s=range(.87,1.53),pine=rand()<(cz<0?.63:.29);
    plantTree(plants,x,ground(x,z)-.12,z,s,pine?'pine':'oak',pick(pine?['#4d8068','#5d8b6b','#598369']:['#91ac67','#83a779','#aac078','#82aa73']));
    shadow(x,z,1.53*s,.54);
  }
  // Weathered side-by-side granite ribs, exposed along a break in the canopy.
  for(const [x,z,w,h,tilt] of [[-14,-22,2.8,4.0,-.29],[-11.4,-22.4,2.1,3.1,-.25],[-7.3,-22.6,2.5,3.75,-.34],[-4.8,-22.8,1.7,2.8,-.22]]){
    stones.egg([x,ground(x,z)+.70,z],[w,h,1.75],'#b9baa9',[.1,.23,tilt],1);
    shadow(x,z,w,.4);
  }
  for(const [cx,cz,n,size] of [[-15,-21,9,2.55],[-6,-24,10,2.05],[7,-21,5,1.75],[-27,17,6,.95],[29,17,5,.9]]){
    for(let i=0;i<n;i++){
      const x=cx+range(-3.5,3.5),z=cz+range(-2.4,2.4),s=range(.5,1.24)*size;
      stones.egg([x,ground(x,z)+.16*s,z],[s,1.03*s,s*.84],pick(['#a6ac95','#babda8','#9ca48f']),[range(-.25,.25),range(0,6),.12]);
      shadow(x,z,s,.24);
    }
  }
  for(let i=0;i<4200;i++){
    const x=range(-48,47),z=range(-37,36),d=shore(x,z);
    if(d< -3.6||d>2.45||rand()>.37+.22*Math.sin(x*.22+z*.36))continue;
    const s=range(.27,1.16)*(d<0?.8:1);
    stones.egg([x,ground(x,z)+.10*s,z],[s,s*range(.43,.76),s*range(.64,.91)],
      pick(d<0?['#86a494','#a1b9a5','#94aa92']:['#bab9a1','#cfccb1','#a7ad93']),[.12,range(0,6.28),.09],1);
  }
  // Submerged gravel bars and water grasses give the fish an independent depth reference.
  for(const [cx,cz,count] of [[-37,1,26],[-25,8,19],[-20,1,24],[-32,11,16]]){
    for(let i=0;i<count;i++){
      const x=cx+range(-3.0,3.0),z=cz+.29*(x-cx)+range(-.83,.83),s=range(.11,.54);
      stones.egg([x,ground(x,z)+.12*s,z],[s,.45*s,.67*s],pick(['#94ab96','#7b998c','#b6bea0']),[0,range(0,6),.12],1);
      if(i%5===0)grasses(details,x+.54,z,range(.63,1.0));
    }
  }
  for(let i=0;i<520;i++){
    const x=range(-42,43),z=range(-33,32),d=shore(x,z);
    if(d<2.7||Math.abs(x-pathX(z))<1.5||(x>6&&x<36&&z>-10&&z<23)||(x>1&&x<8&&z>9&&z<19))continue;
    grasses(details,x,z,range(.42,.96));
    if(i%11===0)for(let j=0;j<3;j++){
      const X=x+range(-.7,.7),Z=z+range(-.7,.7),y=ground(X,Z);
      details.pole([X,y,Z],[X,y+.4,Z],.025,.02,'#75935c');
      details.egg([X,y+.42,Z],[.12,.07,.12],'#ead58c',undefined,0);
    }
  }
  for(let i=0;i<110;i++){
    const x=range(-38,-8),z=range(-11,22),d=shore(x,z);
    if(d>-.85&&d<1.55)grasses(details,x,z,range(.9,1.6),true);
  }
  cottage(houses,3.8,16,1.07,'#b87351');shadow(3.8,16,2.75,.38);
  cottage(houses,8.4,19,.69,'#617e73');shadow(8.4,19,1.7,.31);
  // Three short split-rail fences frame the hamlet without crossing the data plots.
  for(const [cx,cz,n] of [[.2,19.6,3],[6.6,22.2,3],[-5,10,3]]){
    for(let i=0;i<n;i++){
      const x=cx+i*1.16,z=cz+.19*i,y=ground(x,z);
      houses.pole([x,y-.15,z],[x,y+.93,z],.11,.09,'#967856',6);
      if(i){const X=x-1.16,Z=z-.19;for(const h of [.37,.74])houses.pole([X,ground(X,Z)+h,Z],[x,y+h,z],.065,.063,'#b89d76',6)}
    }
  }
  const boat=makeJetty(houses);
  for(const [x,z] of [[-17.8,-.6],[-39,3.6]]){
    houses.egg([x,.05,z],[.37,.24,.37],'#ba704d');
    houses.pole([x,.12,z],[x,1.24,z],.08,.06,'#e6d8ad');houses.egg([x,1.24,z],[.13,.13,.13],'#b36a48');
  }
  // Sparse, broken surface glints trace the shoal and leave the middle of the bay open.
  const waves=new Batch();
  for(let i=0;i<410;i++){
    const x=range(-51,49),z=range(-39,39),d=shore(x,z);
    if(d>-.65||d< -5.2||Math.hypot(x/56,z/43)>.96)continue;
    waves.egg([x,.032,z],[range(.28,.77),.013,range(.045,.10)],'#bbdac5',[0,range(-.19,.19),0],0);
  }
  return {shadows,objects:[plants.mesh('boundary_woodland'),stones.mesh('shore_and_ridge_stones'),houses.mesh('field_station_and_jetty'),details.mesh('meadow_and_reeds'),waves.mesh('shoal_glints'),boat]};
}

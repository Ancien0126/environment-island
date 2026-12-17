import * as T from 'three';
import {clamp,smooth,color,mix,material,surface,generator} from './mesh.mjs';

const {sin,cos,exp,hypot,abs}=Math;
export const STEP=.625;
export const bow=x=>.017*(x-22)**2+.6*sin(x*.16);
export function shore(x,z){
  const a=Math.atan2(z/34,x/44);
  const outside=(1+.064*sin(3*a+.7)+.045*cos(5*a-.8)+.022*sin(8*a)-hypot(x/44,z/34))*34;
  const cove=(hypot((x+35)/26,(z-4+.85*sin(x*.18))/13.8)-1)*14;
  return Math.min(outside,cove);
}
export function elevation(x,z){
  const d=shore(x,z),w=z-bow(x);
  if(d<0) return -3.9*(1-exp(d/3.5))+.10*sin(x*.7)*cos(z*.54)*smooth(0,4,-d);
  const ridge=12*exp(-1*((x+4)/22)**2-((z+17-.012*(x+5)**2)/8.8)**2);
  const crest=5*exp(-1*((x+13)/7)**2-((z+16)/7)**2);
  const meadow=1.1+.46*sin(x*.15+.6)*cos(z*.18)+1.4*exp(-1*((x+7)/21)**2-((z-15)/12)**2);
  const terraces=7.7-.235*w + .17*cos(x*.22);
  const mask=smooth(1,10,x)*smooth(41,33,x)*smooth(-16,-6,w)*smooth(27,19,w);
  const field=terraces + .28*(.5-((w+60)/1.3-Math.floor((w+60)/1.3)));
  const h=(meadow+ridge+crest)*(1-mask)+field*mask;
  return (1-exp(-d/2.7))*(.85+h);
}
// Exact barycentric interpolation of the exported height field, including at ledges.
export function ground(x,z){
  const ax=Math.floor(x/STEP)*STEP,az=Math.floor(z/STEP)*STEP;
  const u=(x-ax)/STEP,v=(z-az)/STEP;
  if(u+v<=1)return elevation(ax,az)*(1-u-v)+elevation(ax+STEP,az)*u+elevation(ax,az+STEP)*v;
  return elevation(ax+STEP,az+STEP)*(u+v-1)+elevation(ax+STEP,az)*(1-v)+elevation(ax,az+STEP)*(1-u);
}
export const pathX=z=>-1.7+3.4*sin((z-3)*.13)+.13*z;
export function gridSlots(kind){
  const forest=kind==='forest',cells=[];
  for(let row=0;row<12;row++)for(let col=0;col<12;col++){
    const cellId='r'+String(row).padStart(2,'0')+'c'+String(col).padStart(2,'0');
    const r=generator(19137+row*181+col*53+(forest?711:0));
    const u=(col-5.5)/6,v=(row-5.5)/6,slots=[];
    const glade=Math.abs(u-.23*Math.sin(v*4)-.16)<.15 && v<.33;
    const available=forest ? u*u+(v+.16*Math.sin(u*4))**2<.86 && !glade : u*u*.88+v*v<.92;
    if(available)for(let i=0;i<(forest?8:4);i++){
      let x,z,rotation,scale;
      if(forest){
        // Dispersed low-count ranks. A fixed per-cell offset avoids grid-like rows.
        const k=[0,6,3,5,2,4,1,7][i];
        x=-27+(col+((k%4)+.17+.65*r())/4)*3.05;
        z=-25+(row+(Math.floor(k/4)+.15+.7*r())/2)*1.65;
        const s=.35+.35*r();rotation=[0,r()*Math.PI*2,0];scale=[s,s*(.85+.42*r()),s];
      }else{
        const k=[0,2,1,3][i];
        x=7+(col+.5)*2.4;
        z=-9+(row+(k+.5)/4)*2.6+bow(x);
        const slope=(bow(x+.02)-bow(x-.02))/.04;
        const dh=(ground(x+1.2,z+1.2*slope)-ground(x-1.2,z-1.2*slope))/2.4;
        const along=new T.Vector3(1,dh,slope).normalize();
        const normal=new T.Vector3(-slope,0,1).cross(along).normalize();
        const across=along.clone().cross(normal);
        const frame=new T.Matrix4().makeBasis(along,normal,across);
        rotation=new T.Euler().setFromRotationMatrix(frame).toArray().slice(0,3);
        scale=[2.409*Math.hypot(1,slope,dh),.74,.635/Math.hypot(1,slope)];
      }
      const fixed=n=>Number(n.toFixed(5)) || 0;
      slots.push({position:[x,ground(x,z)-(forest?.07:.015),z].map(fixed),rotation:rotation.map(fixed),scale:scale.map(fixed)});
    }
    const onRock=forest && slots.some(({position:[x,,z]})=>
      hypot((x+13.5)/5.2,(z+21.8)/3.3)<1 || hypot((x+5.5)/4.6,(z+22.5)/3.3)<1);
    cells.push({cellId,slots:onRock||slots.some(s=>s.position[1]<.45)?[]:slots});
  }
  return cells;
}
function paintGround(x,z,y,shadows){
  const d=shore(x,z), w=z-bow(x);
  const grain=.5+.23*sin(x*.44+sin(z*.4))+.21*sin(z*.37+x*.19)+.06*cos(x*2.1-z*1.8);
  if(y<0){
    const silt=.48+.29*sin(.37*z+.12*x+1.25*sin(x*.22))+.18*cos(z*.85-.19*x);
    const bed=mix('#307879','#91bb9f',smooth(-3.8,-.35,y)*.65+grain*.10+silt*.25);
    const shoal=exp(-1*((x+27)/12)**2-((z-5)/7)**2);
    bed.lerp(color('#acc2a2'),shoal*(.07+.16*silt));
    return bed.lerp(color('#e2cda0'),smooth(-1.1,.1,y)*.9);
  }
  let c=mix('#8eaf71','#b6c985',grain);
  c.lerp(mix('#a2ad72','#829d67',grain),smooth(4,12,y)*.8);
  const woodland=exp(-1*((x+10)/17)**2-((z+16)/8)**2);
  c.lerp(mix('#758a58','#a7ac75',grain),woodland*.56);
  const field=smooth(1,11,x)*smooth(40,33,x)*smooth(-15,-6,w)*smooth(25,18,w);
  c.lerp(mix('#a8a472','#c1ad77',grain),field*.85);
  c.lerp(mix('#c4b28c','#e8d5ab',grain),1-smooth(.35,2.4,d));
  // A walking trail links the research cottage and the field station.
  const trail=(1-smooth(.48,1.05,abs(x-pathX(z))))*smooth(-11,-6,z)*smooth(27,23,z)*smooth(2,4,d);
  c.lerp(color('#dfc494'),trail*.9);
  const spur=(1-smooth(.42,.92,abs(z-(6+.24*x+.85*sin(x*.29)))))*smooth(-10,-8,x)*smooth(11,8,x);
  c.lerp(color('#dec69a'),spur*.85);
  let shade=0;
  for(const s of shadows){
    const dx=x-s.x,dz=z-s.z;
    if(abs(dx)>s.r*3||abs(dz)>s.r*3)continue;
    const a=(dx+.65*dz)/s.r,b=(dz-.65*dx)/s.r;
    shade=Math.max(shade,exp(-a*a*.40-b*b*1.25)*s.alpha);
  }
  return c.multiplyScalar(1-shade);
}

export function buildTerrain(shadows){
  const sizes=[96,80],nx=sizes[0]*2+1,nz=sizes[1]*2+1;
  const groups=new Map();
  function addTri(name,tri,points,paints,alpha){
    if(!groups.has(name))groups.set(name,{p:[],c:[],idx:[],map:new Map()});
    const g=groups.get(name);
    for(const id of tri){
      if(!g.map.has(id)){
        g.map.set(id,g.p.length/3);g.p.push(...points[id]);g.c.push(...paints[id].toArray());
        if(name==='offshore_fade')g.c.push(alpha[id]);
      }
      g.idx.push(g.map.get(id));
    }
  }
  const p=[],cols=[],alpha=[];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=(i-sizes[0])*STEP,z=(j-sizes[1])*STEP,y=elevation(x,z);
    const r=hypot(x/58,z/46);
    p.push([x,y,z]);cols.push(paintGround(x,z,y,shadows));alpha.push(1-smooth(.77,1.0,r));
  }
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const a=j*nx+i;
    for(const tri of [[a,a+nx,a+1],[a+1,a+nx,a+nx+1]]){
      if(tri.every(k=>alpha[k]===0))continue;
      const submerged=tri.every(k=>p[k][1]<0);
      const name=!submerged?'island_ground':tri.some(k=>alpha[k]<1)?'offshore_fade':'riverbed';
      addTri(name,tri,p,cols,alpha);
    }
  }
  const objs=[];
  for(const [name,g] of groups){
    const fade=name==='offshore_fade';
    objs.push(surface(g.p,g.idx,g.c,name,material(name+'_pigment',{transparent:fade,depthWrite:!fade})));
  }
  const wp=[],wc=[],wi=[],N=144,R=24;
  for(let j=0;j<=R;j++)for(let i=0;i<N;i++){
    const a=i/N*2*Math.PI,f=(j+.001)/(R+.001),x=59*f*cos(a),z=47*f*sin(a);
    wp.push(x,0,z);
    wc.push(...color('#72c4ba').toArray(),1-smooth(.82,1,f));
    if(j<R){const k=j*N+i,h=j*N+(i+1)%N;wi.push(k,h+N,k+N,k,h,h+N)}
  }
  objs.push(surface(wp,wi,wc,'water_surface',material('jade_water',{transparent:true,opacity:.28,roughness:.66,depthWrite:false,side:T.DoubleSide})));
  return objs;
}

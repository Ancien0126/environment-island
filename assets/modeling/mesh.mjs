import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries,mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { writeFile } from 'node:fs/promises';

export const SEED = 726041;
export function generator(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const rand = generator(SEED);
export const range = (a,b) => a + (b-a)*rand();
export const pick = list => list[Math.floor(rand()*list.length)];
export const clamp = n => Math.max(0,Math.min(1,n));
export const smooth = (a,b,x) => {const t=clamp((x-a)/(b-a)); return t*t*(3-2*t)};
export const color = hex => new T.Color(hex);
export const mix = (a,b,t) => color(a).lerp(color(b),clamp(t));
export const v = (x,y,z) => new T.Vector3(x,y,z);
export const material = (name,extra={}) => Object.assign(new T.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:0,...extra}),{name});

// All static pieces in a batch share one vertex-colour material and draw call.
export class Batch {
  parts = [];
  add(shape, pos, size, tint, rotation=[0,0,0], tintAt=null) {
    const g=shape.index ? shape.toNonIndexed() : shape.clone();
    g.deleteAttribute('uv'); const p=g.attributes.position, c=[];
    for(let i=0;i<p.count;i++){
      const paint=tintAt ? tintAt(p.getX(i),p.getY(i),p.getZ(i)) : color(tint);
      c.push(paint.r,paint.g,paint.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    const quaternion=rotation.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...rotation));
    g.applyMatrix4(new T.Matrix4().compose(v(...pos),quaternion,v(...size)));
    this.parts.push(g);
  }
  egg(pos,size,tint,rot=[0,0,0],detail=1) {
    const shape=new T.IcosahedronGeometry(1,detail);
    // Rounded silhouette with a trace of deliberate clay facets.
    const p=shape.attributes.position,n=shape.attributes.normal;
    for(let i=0;i<p.count;i++){
      const a=v(n.getX(i),n.getY(i),n.getZ(i)).lerp(v(p.getX(i),p.getY(i),p.getZ(i)),.72).normalize();
      n.setXYZ(i,a.x,a.y,a.z);
    }
    this.add(shape,pos,size,tint,rot,(x,y,z)=>color(tint).multiplyScalar(.89+.13*(y+1)/2+.035*x));
  }
  pole(a,b,r1,r2,tint,segments=8) {
    const start=v(...a),end=v(...b),d=end.clone().sub(start);
    this.add(new T.CylinderGeometry(r2,r1,d.length(),segments),start.addScaledVector(d,.5).toArray(),
      [1,1,1],tint,new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()));
  }
  box(pos,size,tint,rot=[0,0,0]) {this.add(new T.BoxGeometry(1,1,1),pos,size,tint,rot)}
  mesh(name,mat=material(name+'_clay')) {
    const g=mergeVertices(mergeGeometries(this.parts));
    const obj=new T.Mesh(g,mat);obj.name=name;return obj;
  }
}
export function surface(points,indices,colors,name,mat){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,colors.length/(points.length/3)));
  g.setIndex(indices);g.computeVertexNormals();
  const obj=new T.Mesh(g,mat);obj.name=name;return obj;
}

// Node supplies Blob, while the exporter expects the browser FileReader contract.
class BlobReader {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
  async readAsDataURL(blob){this.result='data:application/octet-stream;base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.()}
}
export async function exportGlb(scene,filename){
  globalThis.FileReader ??= BlobReader;
  const bytes=await new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true});
  await writeFile(filename,new Uint8Array(bytes));
}

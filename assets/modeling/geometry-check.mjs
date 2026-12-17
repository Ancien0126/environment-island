import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gridSlots } from './terrain.mjs';

const base=new URL('../../public/assets/island/',import.meta.url);
const m=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'));
const asset={};
for(const [key,file] of Object.entries(m.assets)){
  const bytes=await readFile(new URL(file,base));
  const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.ok(!doc.buffers.some(b=>b.uri));assert.ok(!doc.images?.some(i=>i.uri));
  asset[key]=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
  asset[key].updateMatrixWorld(true);
}
const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
const land=asset.island.getObjectByName('island_ground'),bed=asset.island.getObjectByName('riverbed');
function height(mesh,x,z){
  cast.ray.origin.set(x,60,z);
  const hit=cast.intersectObject(mesh,false)[0];
  assert.ok(hit,'missing ground at '+[x,z]);return hit.point.y;
}
test('four self-contained GLBs, identity roots, named materials and tail pivot',()=>{
  for(const scene of Object.values(asset)){
    assert.ok(scene.matrix.equals(new T.Matrix4()));
    assert.ok(scene.children[0].matrix.equals(new T.Matrix4()));
  }
  assert.ok(land&&bed);
  const water=asset.island.getObjectByName('water_surface');assert.ok(water.material.transparent);
  const verts=water.geometry.attributes.position;
  for(let i=0;i<verts.count;i++)assert.equal(verts.getY(i),0);
  assert.equal(water.material.name,'jade_water');assert.ok(asset.fish.getObjectByName('tail_pivot'));
});
for(const [kind,count,depth] of [['forest',8,.07],['terrace',4,.015]]){
  test(kind+' complete grid, deterministic slots and contact with exported triangles',()=>{
    assert.deepEqual(m.grids[kind],gridSlots(kind));assert.equal(m.grids[kind].length,144);
    for(const [i,cell] of m.grids[kind].entries()){
      assert.equal(cell.cellId,'r'+String(Math.floor(i/12)).padStart(2,'0')+'c'+String(i%12).padStart(2,'0'));
      assert.ok([0,count].includes(cell.slots.length));
      for(const s of cell.slots){
        const [x,y,z]=s.position;
        assert.ok(y>0);assert.ok(Math.abs(height(land,x,z)-y-depth)<.001,cell.cellId);
      }
    }
  });
}
test('fish envelope clears the exported riverbed and surface throughout the swim box',()=>{
  const fish=new T.Box3().setFromObject(asset.fish);
  const radius=Math.hypot(Math.max(-fish.min.x,fish.max.x),Math.max(-fish.min.z,fish.max.z))*m.fish.scale[0];
  const bottom=m.fish.min[1]+fish.min.y*m.fish.scale[1];
  assert.ok(m.fish.max[1]+fish.max.y*m.fish.scale[1]<0);
  const [x0,,z0]=m.fish.min,[x1,,z1]=m.fish.max;
  // Sample the full expanded rectangle and every terrain vertex inside it.
  for(let x=x0-radius;x<=x1+radius;x+=.6)for(let z=z0-radius;z<=z1+radius;z+=.6){
    assert.ok(height(bed,x,z)<bottom,'ground too high at '+[x,z]);
  }
  const p=bed.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    if(p.getX(i)>=x0-radius-.625&&p.getX(i)<=x1+radius+.625&&p.getZ(i)>=z0-radius-.625&&p.getZ(i)<=z1+radius+.625)assert.ok(p.getY(i)<bottom);
  }
});


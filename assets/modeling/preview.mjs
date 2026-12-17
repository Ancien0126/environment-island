import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer,preview} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const out=fileURLToPath(new URL('../previews/',import.meta.url));
await mkdir(out,{recursive:true});
const built=process.argv.includes('--dist');
const options={host:'127.0.0.1',port:0};
const server=built?await preview({preview:options,logLevel:'error'}):await createServer({server:options,logLevel:'error'});
if(!built)await server.listen();
const url=server.resolvedUrls.local[0];
const report={url,source:built?'dist':'development',renderer:'Edge · WebGL2 · Three.js',states:[],errors:[],files:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1380,height:920}});
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>window.environmentIsland?.scene?.manifest?.status==='ready');
  assert.equal(await page.locator('#waiting').isVisible(),false);
  report.app=await page.locator('#asset-detail').textContent();
  assert.equal(report.app,'模型已载入');
  await page.screenshot({path:resolve(out,'course-home.jpg'),type:'jpeg',quality:88});
  const moved=await page.evaluate(()=>{
    const {scene}=window.environmentIsland;
    const meshes=scene.batches.find(b=>b.kind==='fish').meshes;
    scene.updateBatches(0,true);const before=Array.from(meshes[0].instanceMatrix.array.slice(12,15));
    scene.updateBatches(1,true);const after=Array.from(meshes[0].instanceMatrix.array.slice(12,15));
    return meshes[0].count>0 && Math.hypot(...after.map((n,i)=>n-before[i]))>.01;
  });
  assert.ok(moved);report.fishMotion=moved;
  // Render real assets inside the running application; only the local browser session sees these states.
  const cases=[
    ['overview','gallery',48,4,2,0,0],['forest','ridge',24,4,2,0,0],['terraces','terrace',24,4,2,0,0],
    ['bay-clear','bay',48,4,2,0,0],['bay-turbid','bay',48,4,2,0,.8],
    ['empty','gallery',0,0,0,0,0],['full','gallery',60,8,4,0,0],['haze','gallery',48,4,2,.55,0],
    ['low-angle','shoreline',24,2,1,0,0],['restored','gallery',48,4,2,0,0]
  ];
  for(const [name,camera,fish,trees,plots,air,water] of cases){
    const result=await page.evaluate(({camera,fish,trees,plots,air,water})=>{
      const {scene}=window.environmentIsland,m=scene.manifest,preview=m.preview;
      const states=window.environmentIsland.store.visualStates().map(s=>({...s,enabled:true,available:true}));
      const grid=(key,n)=>Object.fromEntries(m.grids[key].map(c=>[c.cellId,n]));
      for(const s of states){
        if(s.id==='fish.bay')s.fishCount=fish;
        if(s.id==='forest.slope')s.treeCounts=grid('forest',trees);
        if(s.id==='agri.terrace')s.terraceCounts=grid('terrace',plots);
        if(s.id==='air.qingdao')s.airHazeStrength=air;
        if(s.id==='fish.turbidity')s.waterHazeStrength=water;
      }
      scene.applyVisualState(states);scene.updateBatches(5.2);
      // Audition the delivered opacity endpoints; current production app supplies the tint only.
      if(water)for(const mesh of scene.water){mesh.material.opacity=preview.water.turbid.opacity;mesh.material.color.set(preview.water.turbid.color)}
      const cam=camera==='home'?m.camera:preview.cameras[camera];
      scene.camera.position.fromArray(cam.position);scene.controls.target.fromArray(cam.target);scene.controls.update();
      const w=1080,h=720;
      scene.camera.aspect=w/h;scene.camera.updateProjectionMatrix();scene.renderer.setSize(w,h,false);
      scene.renderer.render(scene.scene,scene.camera);
      return {image:scene.renderer.domElement.toDataURL('image/webp',.93),
        counts:scene.batches.map(b=>b.meshes[0].count),cells:[m.grids.forest,m.grids.terrace].map(g=>g.filter(c=>c.slots.length).length),
        fog:scene.scene.fog?.density??0,opacity:scene.water[0].material.opacity,drawCalls:scene.renderer.info.render.calls};
    },{camera,fish,trees,plots,air,water});
    assert.deepEqual(result.counts,[fish,trees*result.cells[0],plots*result.cells[1]]);
    assert.ok(Math.abs(result.fog-air*.018)<1e-6);
    const bytes=Buffer.from(result.image.split(',')[1],'base64');assert.ok(bytes.length>1000);
    const {image,...details}=result;
    if(name==='restored'){
      assert.deepEqual(details.counts,report.states[0].counts);
      assert.equal(result.opacity,report.states[0].opacity);
    }else{await writeFile(resolve(out,name+'.webp'),bytes);report.files.push(name+'.webp')}
    report.states.push({name,...details});
  }
  assert.deepEqual(report.errors,[]);report.status='passed';
} catch(error){report.status='failed';report.failure=String(error);throw error}
finally{await writeFile(resolve(out,'verification.json'),JSON.stringify(report,null,2)+'\n');await browser.close();await server.close()}


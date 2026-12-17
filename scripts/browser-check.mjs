// End-to-end checks of our own application in a fresh isolated Edge profile.
// Any injected data/GLB is a minimal test fixture, never a delivered island model.
import {chromium,expect} from '@playwright/test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const out=resolve('reports');await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
const page=await context.newPage(),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));
const check=async(name,fn)=>{try{await fn();checks.push({name,status:'passed'});console.log('PASS',name)}catch(e){checks.push({name,status:'failed',message:e.message});throw e}};
const url=process.env.PREVIEW_URL??'http://127.0.0.1:5173';
try{
 await page.goto(url);await page.waitForFunction(()=>!!window.environmentIsland);
 await check('initial 2000 paused, island ready, four main layers enabled',async()=>{
  expect(await page.locator('#year-label').textContent()).toBe('2000');await expect(page.locator('#waiting')).toBeHidden();
  expect(await page.evaluate(()=>window.environmentIsland.store.playing)).toBe(false);
  expect(await page.locator('[role=switch][aria-checked=true]').count()).toBe(4);
 });
 await page.screenshot({path:resolve(out,'desktop-home.png')});
 await check('fox dialogue follows the requested single-image, paired-image and no-image choices',async()=>{
  const imageManifest=JSON.parse(await readFile('public/images/governance/manifest.json','utf8'));
  expect(Object.keys(imageManifest.items).length).toBe(10);
  expect(imageManifest.items['agri.replenishment']).toMatchObject({mode:'single',single:{file:'ecological-replenishment.jpg'}});
  expect(imageManifest.items['fish.bay']).toMatchObject({mode:'single',single:{file:'yangtze-porpoise.jpg'}});
  expect(imageManifest.items['forest.slope']).toMatchObject({mode:'pair',before:{file:'yanan-before.jpg'},after:{file:'yanan-after.jpg'}});
  expect(imageManifest.items['agri.erosion']).toMatchObject({mode:'pair',before:{file:'erosion-before.jpg'},after:{file:'erosion-after.jpg'}});
  expect(imageManifest.items['agri.terrace']).toMatchObject({mode:'pair',before:{file:'terrace-before.jpg'},after:{file:'terrace-after.jpg'}});
  expect(imageManifest.items['air.qingdao'].mode).toBe('pair');
  for(const id of ['agri.well','agri.cereal','agri.film','agri.fertilizer'])expect(imageManifest.items[id].mode).toBe('none');
  for(const item of Object.values(imageManifest.items)){
   expect(['pair','single','none']).toContain(item.mode);
   const sides=item.mode==='pair'?[item.before,item.after]:item.mode==='single'?[item.single]:[];
   for(const side of sides){
    const image=await readFile(resolve('public/images/governance',side.file));
    expect(image.subarray(0,2).toString('hex')).toBe('ffd8');expect(image.length).toBeGreaterThan(1000);
   }
  }
  await page.waitForFunction(()=>document.body.classList.contains('exploring'));
  await page.route('**/api/guide*',r=>r.fulfill({json:{line:'江湾的水面有好多小水花呀！'}}));
  await page.evaluate(()=>{localStorage.removeItem('environment-island-visited-areas');const {scene}=window.environmentIsland;scene.nearby='fish.bay';scene.onNearby('fish.bay')});
  await expect(page.locator('#quest-count')).toHaveText('1');await page.locator('#guide-talk').click();
  await expect(page.locator('#guide-imagery')).toBeVisible();await expect(page.locator('#guide-image-single')).toBeVisible();
  await expect(page.locator('.guide-image-pair')).toBeHidden();
  await expect(page.locator('#guide-image-single')).toHaveAttribute('src',/yangtze-porpoise\.jpg$/);
  await page.waitForFunction(()=>{const image=document.querySelector('#guide-image-single');return image.complete&&image.naturalWidth>0});
  await page.screenshot({path:resolve(out,'governance-comparison-dialogue.png')});
  await page.locator('#guide-close').click();await expect(page.locator('#guide-dialog')).toBeHidden();
  await page.evaluate(()=>{const {scene}=window.environmentIsland;scene.nearby='agri.replenishment';scene.onNearby('agri.replenishment');document.querySelector('#guide-talk').click()});
  await expect(page.locator('#guide-image-single')).toBeVisible();await expect(page.locator('#guide-image-single')).toHaveAttribute('src',/ecological-replenishment\.jpg$/);
  await expect(page.locator('.guide-image-pair')).toBeHidden();
  await expect(page.locator('#guide-image-single')).toHaveAttribute('alt','生态补水后的河道与水坝');
  await page.locator('#guide-close').click();await expect(page.locator('#guide-dialog')).toBeHidden();
  await page.evaluate(()=>{const {scene}=window.environmentIsland;scene.nearby='forest.slope';scene.onNearby('forest.slope');document.querySelector('#guide-talk').click()});
  await expect(page.locator('.guide-image-pair')).toBeVisible();
  await expect(page.locator('.guide-image-card figcaption').nth(0)).toHaveText('治理前');await expect(page.locator('.guide-image-card figcaption').nth(1)).toHaveText('治理后');
  await expect(page.locator('.guide-image-card figcaption a')).toHaveCount(0);
  await expect(page.locator('#guide-image-before')).toHaveAttribute('src',/yanan-before\.jpg$/);await expect(page.locator('#guide-image-after')).toHaveAttribute('src',/yanan-after\.jpg$/);
  await page.waitForFunction(()=>['#guide-image-before','#guide-image-after'].every(selector=>{const image=document.querySelector(selector);return image.complete&&image.naturalWidth>0}));
  await page.locator('#guide-close').click();await expect(page.locator('#guide-dialog')).toBeHidden();
  await page.evaluate(()=>{const {scene}=window.environmentIsland;for(const id of ['agri.terrace','air.qingdao','agri.erosion','agri.cereal','agri.fertilizer','agri.well','agri.film']){scene.nearby=id;scene.onNearby(id)}});
  await expect(page.locator('#quest-count')).toHaveText('10');await expect(page.locator('#guide-dialog')).toBeVisible();await expect(page.locator('#guide-title')).toHaveText('我们把小岛都逛遍啦！');
  await page.locator('#guide-close').click();await page.reload();await page.waitForFunction(()=>!!window.environmentIsland);await expect(page.locator('#quest-count')).toHaveText('10');
  await page.locator('#quest-tracker summary').click();await expect(page.locator('#quest-conclusion')).toBeVisible();
  await page.locator('#quest-tracker summary').click();
 });
 await check('camera survives year, layer and chart changes',async()=>{
  await page.locator('#mode-orbit').click();
  if(await page.locator('#reopen-layers').isVisible())await page.locator('#reopen-layers').click();
  const before=await page.evaluate(()=>window.environmentIsland.scene.getCamera());
  await page.getByRole('button',{name:'跳转到 2020 年',exact:true}).click();
  await page.getByRole('switch',{name:'空气灰霾图层',exact:true}).click();
  await page.locator('.hotspot').filter({hasText:'江湾'}).first().click({force:true});
  await expect(page.locator('#chart-layer')).toHaveCount(0);
  await expect(page.locator('#layers [data-chart]')).toHaveCount(0);
  expect(await page.evaluate(()=>window.environmentIsland.scene.getCamera())).toEqual(before);
  expect(await page.evaluate(()=>window.environmentIsland.store.visualStates()[0].fishCount)).toBe(24);
  await page.getByRole('button',{name:'跳转到 2025 年',exact:true}).click();
  expect(await page.evaluate(()=>window.environmentIsland.store.visualStates()[0].fishCount)).toBe(48);
  expect(await page.evaluate(()=>window.environmentIsland.scene.getCamera())).toEqual(before);
 });
 await check('actual chart-point click drives global year',async()=>{
  await page.waitForFunction(()=>window.environmentIsland.getChart()?.getZr().animation.isFinished());
  const xy=await page.evaluate(()=>window.environmentIsland.getChart().convertToPixel({seriesIndex:0},[2022,1.8]));
  const box=await page.locator('#chart').boundingBox();await page.mouse.click(box.x+xy[0],box.y+xy[1]);
  await expect(page.locator('#year-label')).toHaveText('2022');
 });
 await page.screenshot({path:resolve(out,'desktop-chart.png')});
 await check('CSV export keeps original six records and derived-2020 note',async()=>{
  const promise=page.waitForEvent('download');await page.locator('#export-csv').click();const d=await promise;const path=resolve(out,'fish-export.csv');await d.saveAs(path);
  const text=await readFile(path,'utf8');expect(text.split('\r\n')).toHaveLength(7);expect(text).toContain('换算');expect(text).toContain('"1.2"');
 });
 await check('PNG export is a nonempty PNG with provenance',async()=>{
  const promise=page.waitForEvent('download');await page.locator('#export-png').click();const d=await promise;const path=resolve(out,'fish-export.png');await d.saveAs(path);const b=await readFile(path);expect(b.subarray(1,4).toString()).toBe('PNG');expect(b.length).toBeGreaterThan(10000);
 });
 await check('air bulletin remains independent, raw μg/m³; no missing-main haze',async()=>{
  await page.evaluate(()=>window.environmentIsland.openChart('air.qingdao'));const sceneBefore=await page.evaluate(()=>window.environmentIsland.store.visualStates().find(v=>v.id==='air.qingdao'));await page.locator('#chart-series').selectOption('comparison');expect(await page.evaluate(()=>window.environmentIsland.store.visualStates().find(v=>v.id==='air.qingdao'))).toEqual(sceneBefore);await expect(page.locator('#chart-unit')).toHaveText('μg/m³');await expect(page.locator('#chart-scope')).toContainText('不驱动场景');
  await page.getByRole('button',{name:'跳转到 2025 年',exact:true}).click();await expect(page.locator('#chart-value')).toHaveText('24');
  expect(await page.evaluate(()=>window.environmentIsland.store.visualStates().find(v=>v.id==='air.qingdao').available)).toBe(true);
 });
 await check('playback stops at 2025 without resetting camera',async()=>{
  await page.locator('#close-chart').click();await page.getByRole('button',{name:'跳转到 2020 年',exact:true}).click();const before=await page.evaluate(()=>window.environmentIsland.scene.getCamera());
  await page.getByRole('button',{name:'播放年份',exact:true}).click();await expect(page.locator('#year-label')).toHaveText('2025',{timeout:8000});await expect(page.locator('#play')).toHaveAttribute('aria-label','播放年份');
  expect(await page.evaluate(()=>window.environmentIsland.store.playing)).toBe(false);expect(await page.evaluate(()=>window.environmentIsland.scene.getCamera())).toEqual(before);
 });
 await check('drag, zoom, pan operate without resetting selection',async()=>{
  const before=await page.evaluate(()=>window.environmentIsland.scene.getCamera());
  await page.mouse.move(480,230);await page.mouse.down();await page.mouse.move(590,280,{steps:12});await page.mouse.up();await page.mouse.wheel(0,-220);
  await page.mouse.move(500,250);await page.mouse.down({button:'right'});await page.mouse.move(540,280,{steps:8});await page.mouse.up({button:'right'});
  await page.waitForTimeout(400);const after=await page.evaluate(()=>window.environmentIsland.scene.getCamera());expect(after.position).not.toEqual(before.position);expect(after.target).not.toEqual(before.target);await expect(page.locator('#year-label')).toHaveText('2025');
 });
 for(const [width,height,name] of [[1024,768,'tablet'],[390,844,'mobile']]){
  await page.setViewportSize({width,height});await page.reload();await page.waitForFunction(()=>!!window.environmentIsland);
  await check(`${name} layout has no page overflow`,async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true));
  await page.screenshot({path:resolve(out,`${name}-home.png`)});
  await page.evaluate(()=>window.environmentIsland.openChart('fish.bay'));await page.screenshot({path:resolve(out,`${name}-chart.png`)});await page.locator('#close-chart').click();
 }
 await check('model loader and instance interface using isolated in-memory test fixture',async()=>{
  const m=JSON.parse(await readFile('public/assets/island/manifest.example.json','utf8'));delete m.status;
  for(const [kind,count] of [['forest',8],['terrace',4]])m.grids[kind][0].slots=Array.from({length:count},(_,i)=>({position:[i,1,0],rotation:[0,i*.1,0],scale:[1,1,1]}));
  // Minimal GLB with two named triangles only, to test loading/matrix/material interfaces.
  const f32=new Float32Array([-1,0,0,1,0,0,0,1,0]);const bin=Buffer.from(f32.buffer);
  const j={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[{name:'water_surface',mesh:0},{name:'riverbed',mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],materials:[{pbrMetallicRoughness:{baseColorFactor:[.2,.5,.5,1]}}],buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:bin.length}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-1,0,0],max:[1,1,0]}]};
  let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+bin.length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);const glb=Buffer.concat([header,json,bh,bin]);
  await page.route('**/assets/island/manifest.json',r=>r.fulfill({json:m}));await page.route('**/assets/island/*.glb',r=>r.fulfill({contentType:'model/gltf-binary',body:glb}));
  await page.evaluate(()=>window.environmentIsland.checkAssets());await expect(page.locator('#waiting')).toBeHidden();
  const result=await page.evaluate(()=>{
   const {scene,store}=window.environmentIsland;const raw=(kind,year,value)=>({year,value,unit:'ratio',region:'测试专用演示数据',source:'test-only',cells:[{cellId:'r00c00',value,validAreaM2:900}]});
   for(const [id,kind] of [['forest.slope','forest'],['agri.terrace','terrace']])store.data.set(id,{...store.data.get(id),status:'demo',records:[raw(kind,2023,.5)]});
   store.data.set('air.qingdao',{...store.data.get('air.qingdao'),status:'demo',records:[{year:2020,value:75,unit:'μg/m³',region:'测试专用演示数据',source:'test-only'},{year:2025,value:15,unit:'μg/m³',region:'测试专用演示数据',source:'test-only'}]});
   store.setLayerVisible('air.qingdao',true);store.setYear(2025);
   return {counts:scene.batches.map(b=>({kind:b.kind,count:b.meshes[0]?.count})),fog:scene.scene.fog?.density,terraceYear:store.visualStates().find(v=>v.id==='agri.terrace').sourceYear};
  });
  expect(result.counts).toEqual([{kind:'fish',count:48},{kind:'forest',count:4},{kind:'terrace',count:2}]);expect(result.terraceYear).toBe(2023);
  const independence=await page.evaluate(()=>{const {scene,store}=window.environmentIsland;const before=scene.getCamera();store.setYear(2020);const high=scene.scene.fog.density;store.setYear(2025);const low=scene.scene.fog.density;store.setLayerVisible('air.qingdao',false);return {before,after:scene.getCamera(),high,low,cleared:scene.scene.fog===null,fish:scene.batches[0].meshes[0].count}});
  expect(independence.high).toBeGreaterThan(independence.low);expect(independence.cleared).toBe(true);expect(independence.fish).toBe(48);expect(independence.before).toEqual(independence.after);
  // Restore actual delivery data and waiting manifest; fixtures never persist on disk.
  await page.unrouteAll();await page.reload();await page.waitForFunction(()=>!!window.environmentIsland);
 });
 await check('no uncaught application exceptions',async()=>expect(errors).toEqual([]));
}finally{
 await writeFile(resolve(out,'browser-results.json'),JSON.stringify({browser:'Microsoft Edge headless, isolated profile',url,checks,errors,syntheticFixture:'minimal in-memory GLB and demo records used only for interface tests; no actual island assets validated'},null,2));await browser.close();
}

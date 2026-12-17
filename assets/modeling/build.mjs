import * as T from 'three';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve,dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { buildTerrain,gridSlots } from './terrain.mjs';
import { buildScenery,treeModel,fishModel,terraceModel } from './props.mjs';
import { exportGlb,SEED } from './mesh.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const target=resolve(process.argv[2]??join(here,'../../public/assets/island'));
await mkdir(target,{recursive:true});
const run={state:'started',node:process.version,three:T.REVISION,seed:SEED,gridSeed:19137,
  input:'原创程序几何，codex-astra-modeling.md、五份课程说明与用户提供的风格参考图',cost:0,externalCalls:0,
  target,hashes:{}};
const log=async()=>writeFile(join(here,'build-log.json'),JSON.stringify(run,null,2)+'\n');
await log();
try{
  const scenery=buildScenery();
  const island=new T.Group();island.name='environment_island';
  island.add(...buildTerrain(scenery.shadows),...scenery.objects);
  const assets={island:'island.glb',fish:'fish.glb',tree:'tree.glb',terrace:'terrace-segment.glb'};
  const models={island,fish:fishModel(),tree:treeModel(),terrace:terraceModel()};
  for(const [key,obj] of Object.entries(models)){
    const scene=new T.Scene();scene.name=key+'_scene';scene.add(obj);
    await exportGlb(scene,join(target,assets[key]));
  }
  const manifest={version:'2.0.0',status:'ready',assets,
    camera:{position:[-42,70,99],target:[-8,.2,4],minDistance:6,maxDistance:190},
    scene:{background:'#98c9c4',ambientColor:'#e0eff5',ambientIntensity:1.27,sunColor:'#fff0d7',sunIntensity:2.28,sunPosition:[-48,76,32]},
    fish:{min:[-40,-1.85,-1],max:[-20,-.61,9],scale:[.80,.80,.80],forward:'+Z',tailNode:'tail_pivot'},
    grids:{forest:gridSlots('forest'),terrace:gridSlots('terrace')},
    hotspots:[{id:'fish.bay',position:[-32,1.2,4],label:'江湾 · 长江干流'},
      {id:'forest.slope',position:[-12,18,-18],label:'山林 · 延安'},
      {id:'agri.terrace',position:[26,9,3],label:'梯田 · 庄浪'},
      {id:'air.qingdao',position:[18,22,-21],label:'空气质量 · 青岛'}],
    preview:{water:{node:'water_surface',material:'jade_water',color:'#72c4ba',opacity:.28,roughness:.66,
      clear:{strength:0,opacity:.28},turbid:{strength:.8,opacity:.78,color:'#819280'}},
      air:{color:'#abb3b4',type:'FogExp2',densityMultiplier:.018,strengths:[0,.55]},
      cameras:{gallery:{position:[-35,67,95],target:[0,1.0,3]},ridge:{position:[-33,30,11],target:[-10,9,-15]},terrace:{position:[30,27,40],target:[19,6,7]},
        bay:{position:[-37,17,25],target:[-26,-.9,4]},shoreline:{position:[-64,10,32],target:[-5,4,-6]}}},
    coordinates:{up:'+Y',east:'+X',north:'-Z',seaLevel:0,rotation:'XYZ radians'},
    years:[2000,2025]};
  await writeFile(join(target,'manifest.json'),JSON.stringify(manifest,null,1)+'\n');
  for(const file of [...Object.values(assets),'manifest.json']){
    const bytes=await readFile(join(target,file));
    run.hashes[file]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  }
  run.state='complete';await log();console.log(JSON.stringify(run,null,2));
}catch(error){run.state='failed';run.error=String(error);await log();throw error}


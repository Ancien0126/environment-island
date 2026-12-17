import {readFile,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {validateManifest} from '../src/manifest';
const base=resolve('public/assets/island');const raw=JSON.parse(await readFile(resolve(base,'manifest.json'),'utf8'));const manifest=validateManifest(raw);
const missing:string[]=[];for(const p of Object.values(manifest.assets)){try{await access(resolve(base,p))}catch{missing.push(p)}}
console.log(JSON.stringify({schema:'valid',status:raw.status??'ready',grid:{forest:manifest.grids.forest.length,terrace:manifest.grids.terrace.length},missing},null,2));
if(raw.status!=='waiting'&&missing.length)process.exitCode=1;

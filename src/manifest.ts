import type { IslandManifest, Vec3 } from './types';
function vector(v:unknown):v is Vec3{return Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number'&&Number.isFinite(x))}
export function validateManifest(input:unknown):IslandManifest {
 const m=input as IslandManifest;
 if(!m||typeof m.version!=='string'||!m.assets||!m.camera||!m.scene||!m.fish||!m.grids||!Array.isArray(m.hotspots))throw new Error('模型清单缺少必要字段');
 for(const file of Object.values(m.assets))if(typeof file!=='string'||!file.endsWith('.glb')||file.includes('..')||file.startsWith('/')||file.includes(':'))throw new Error('模型须为资产目录内的相对 GLB 路径');
 if(!['island','fish','tree','terrace'].every(k=>k in m.assets))throw new Error('缺少模型路径');
 for(const v of [m.camera.position,m.camera.target,m.scene.sunPosition,m.fish.min,m.fish.max,m.fish.scale])if(!vector(v))throw new Error('相机、光照或鱼群坐标错误');
 if(m.fish.max[1]>0||m.fish.min.some((v,i)=>v>=m.fish.max[i]))throw new Error('鱼群区域须在水下且 min < max');
 if(!['background','ambientColor','sunColor'].every(k=>/^#[0-9a-f]{6}$/i.test((m.scene as unknown as Record<string,string>)[k]))||![m.scene.ambientIntensity,m.scene.sunIntensity].every(v=>Number.isFinite(v)&&v>=0))throw new Error('场景配色或光照参数无效');
 for(const [kind,max] of [['forest',8],['terrace',4]] as const){
  const cells=m.grids[kind];if(!Array.isArray(cells)||cells.length!==144)throw new Error(`${kind} 必须有 12×12 固定网格`);
  const ids=new Set<string>();
  for(const cell of cells){
   if(!/^r(0[0-9]|1[01])c(0[0-9]|1[01])$/.test(cell.cellId)||ids.has(cell.cellId)||!Array.isArray(cell.slots)||![0,max].includes(cell.slots.length))throw new Error(`${kind} 网格 ID 或槽位数量错误`);
   ids.add(cell.cellId);
   for(const s of cell.slots)if(!vector(s.position)||!vector(s.rotation)||!vector(s.scale)||s.scale.some(n=>n<=0))throw new Error('槽位变换无效');
  }
 }
 const ids=new Set<string>();for(const h of m.hotspots){if(!vector(h.position)||typeof h.id!=='string'||typeof h.label!=='string'||ids.has(h.id))throw new Error('点位无效');ids.add(h.id)}
 return m;
}

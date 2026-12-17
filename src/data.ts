import type { LayerConfig, LayerData, RecordValue, Resolution, VisualState } from './types';
import { AIR_POINTS, LIMITS } from './config';
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export function validateLayerData(input: unknown, expectedId?: string): LayerData {
 const d = input as LayerData;
 if (!d || typeof d !== 'object' || typeof d.id !== 'string' || (expectedId && d.id !== expectedId) || !['verified','missing','demo'].includes(d.status) || !Array.isArray(d.records) || !Array.isArray(d.gaps) || ['title','unit','region','description','sourceUrl'].some(k=>typeof (d as unknown as Record<string,unknown>)[k]!=='string')) throw new Error('数据包结构或图层 ID 不正确');
 const years = new Set<number>();
 for (const r of d.records) {
  if (!Number.isInteger(r.year) || r.year<1900 || r.year>2100 || years.has(r.year) || !(r.value===null || finite(r.value)) || r.unit!==d.unit || r.region!==d.region || typeof r.source!=='string' || !r.source) throw new Error('记录的年份、单位、地区、来源或数值无效');
  years.add(r.year);
  if (r.cells) {
   if (r.cells.length!==144) throw new Error('空间图层必须提供完整的 12×12 网格');
   const ids=new Set<string>();
   for(const c of r.cells){
    if(!/^r(0[0-9]|1[01])c(0[0-9]|1[01])$/.test(c.cellId)||ids.has(c.cellId)||!finite(c.validAreaM2)||c.validAreaM2<0||!(c.value===null||(finite(c.value)&&c.value>=0&&c.value<=1))||(c.value!==null&&c.validAreaM2===0)) throw new Error('网格数据无效');
    ids.add(c.cellId);
   }
   const valid=r.cells.filter(c=>c.value!==null&&c.validAreaM2>0), area=valid.reduce((s,c)=>s+c.validAreaM2,0);
   const mean=area?valid.reduce((s,c)=>s+c.value!*c.validAreaM2,0)/area:null;
   if((r.value===null)!==(mean===null)||(mean!==null&&Math.abs(mean-r.value!)>1e-7)||(r.validAreaM2!==undefined&&Math.abs(r.validAreaM2-area)>1e-4)) throw new Error('空间汇总必须等于有效面积加权网格比例');
  }
 }
 if(['forest.slope','agri.terrace'].includes(d.id)&&d.records.length&&(!d.boundary||d.records.some(r=>!r.cells))) throw new Error('空间资料缺少边界或固定网格');
 if(d.comparison) validateLayerData(d.comparison);
 return {...d,records:[...d.records].sort((a,b)=>a.year-b.year)};
}
export async function loadLayerData(config: LayerConfig, signal?: AbortSignal): Promise<LayerData> {
 try {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${config.file}`,{signal});
  if(!response.ok) throw new Error(`HTTP ${response.status}`);
  const data=validateLayerData(await response.json(),config.id);
  if(data.status==='demo') throw new Error('正式入口禁止载入演示数据');
  if(config.kind==='water'&&data.records.length&&!config.range) throw new Error('浊度固定量程尚未核定');
  return data;
 } catch(e) {
  return {id:config.id,title:config.name,unit:'—',region:config.region,status:'missing',description:'数据未接入',records:[],sourceUrl:'',gaps:[e instanceof Error?e.message:String(e)]};
 }
}
export function resolveYear(records: RecordValue[], selectedYear: number): Resolution {
 if(!Number.isInteger(selectedYear)) throw new Error('年份必须为整数');
 const valid=records.filter(r=>finite(r.value)).sort((a,b)=>a.year-b.year);
 const record=valid.filter(r=>r.year<=selectedYear).at(-1)??valid[0]??null;
 return {selectedYear,sourceYear:record?.year??null,record,fallback:!!record&&record.year!==selectedYear};
}
export function normalizeValue(raw: number|null, min: number, max: number): number|null {
 if(!finite(min)||!finite(max)||max<=min) throw new Error('固定量程必须是有限数且 max > min');
 return finite(raw)?Math.min(1,Math.max(0,(raw-min)/(max-min))):null;
}
export function airStrength(raw: number): number {
 if(!finite(raw)) return 0;
 if(raw<=AIR_POINTS[0][0]) return AIR_POINTS[0][1];
 for(let i=1;i<AIR_POINTS.length;i++){
  const [x,y]=AIR_POINTS[i], [px,py]=AIR_POINTS[i-1];
  if(raw<=x) return py+(raw-px)/(x-px)*(y-py);
 }
 return AIR_POINTS.at(-1)![1];
}
export function mapToVisual(config: LayerConfig, resolution: Resolution, enabled: boolean): VisualState {
 const {record,selectedYear,sourceYear}=resolution;
 const v: VisualState={id:config.id,selectedYear,sourceYear,available:!!record,enabled};
 if(!record||!enabled) return v;
 if(config.kind==='fish') v.fishCount=Math.round(LIMITS.fish*normalizeValue(record.value,...config.range!)!);
 if(config.kind==='air') v.airHazeStrength=airStrength(record.value!);
 if(config.kind==='water'&&config.range) v.waterHazeStrength=normalizeValue(record.value,...config.range)!;
 if(config.kind==='forest'||config.kind==='terrace'){
  const counts=Object.fromEntries((record.cells??[]).map(c=>[c.cellId,c.value===null?null:Math.round((config.kind==='forest'?LIMITS.treePerCell:LIMITS.terracePerCell)*normalizeValue(c.value,0,1)!)]));
  if(config.kind==='forest') v.treeCounts=counts; else v.terraceCounts=counts;
 }
 return v;
}

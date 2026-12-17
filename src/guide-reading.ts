import {EXTENSIONS,LAYERS} from './config';
import {resolveYear} from './data';
import type {RecordValue} from './types';

interface Point {
 scenery: string;
 cue: string;
 tell: (value:number,year:number,previous:Reading|null)=>string;
}
type Reading=Pick<RecordValue,'year'|'value'>;
function comparison(value:number,year:number,previous:Reading|null,up:string,down:string){
 if(!previous||previous.value===null||year===previous.year)return '暂时没有更早的年份可以比一比。';
 if(value===previous.value)return '和'+previous.year+'年的记录持平。';
 return '比'+previous.year+'年的记录'+(value>previous.value?up:down)+'。';
}
const points:Record<string,Point>={
 'fish.bay':{
  scenery:'嘘，看看江湾上那圈小水花！',
  cue:'江湾、水花、鱼影',
  tell:(v,y,p)=>(y>=2021?'长江重点水域实行十年禁渔，鱼儿有更多机会长大、繁殖。':'给水里的鱼留出长大、繁殖的空间，江湾才会有生机。')+'江豚回来啦，江湾又热闹起来啦！'+y+'年，长江干流这个监测点的鱼类资源指标'+comparison(v,y,p,'高了一些','低了一些'),
 },
 'forest.slope':{
  scenery:'看，满坡树冠挨在一起，真想在树荫里歇一会儿。',
  cue:'山坡、树冠、树荫',
  tell:(v,y,p)=>'延安把一些陡坡耕地还给树林和草地，让根须帮忙牵住黄土。'+y+'年，延安这一带的林地'+comparison(v,y,p,'占得更多了','占得更少了'),
 },
 'agri.terrace':{
  scenery:'瞧，山坡给庄稼搭了一层层台阶！',
  cue:'山坡、田埂、田间台阶',
  tell:(v,y,p)=>'庄浪把坡地修成梯田，下雨时田埂让水走慢一点，也能少冲走些泥。'+y+'年，这片观测区里的梯田'+comparison(v,y,p,'占得更多了','占得更少了'),
 },
 'air.qingdao':{
  scenery:'来，陪我抬头看看海边的天空。',
  cue:'天空、海岸、远处的轮廓',
  tell:(v,y,p)=>(y>=2013?'少烧散煤、少让工地扬尘，都是我国治理细颗粒污染的办法。':'空气里那些细小颗粒，有时会把远处的轮廓遮得灰蒙蒙。')+y+'年，青岛近地面空气里的细颗粒'+comparison(v,y,p,'多了一些','少了一些'),
 },
 'agri.erosion':{
  scenery:'下雨的时候，泥土会不会跟着水一起跑呀？',
  cue:'雨水、坡地、泥土、草根',
  tell:(v,y,p)=>'给坡地种草、修田埂，都是我国留住泥土的办法。'+y+'年，全国的水土保持率'+comparison(v,y,p,'提高了','降低了'),
 },
 'agri.cereal':{
  scenery:'闻到了吗？田里有谷物的香气。',
  cue:'田野、谷穗、谷粒',
  tell:(v,y,p)=>'护好耕地、把水浇到作物需要的地方，庄稼才有条件长好。'+y+'年，全国收的谷物'+comparison(v,y,p,'更多了','更少了'),
 },
 'agri.fertilizer':{
  scenery:'小苗的叶子晒太阳，根在土里找养分。',
  cue:'田埂、小苗、土壤',
  tell:(v,y,p)=>'测测土里缺什么，再给庄稼配肥，能少补些用不上的养分。'+y+'年，全国农田用的氮、磷、钾肥'+comparison(v,y,p,'折合养分更多了','折合养分更少了'),
 },
 'agri.well':{
  scenery:'往洞底瞧，那条水线贴着岩壁呢。',
  cue:'岩壁、洞底、水线',
  tell:(v,y,p)=>(y>=2014?'少抽井水，能给地下水多留些恢复的时间。':'地下的水要慢慢渗进去，水位跟着补给和用水一起变。')+y+'年，华北平原的浅层地下水平均'+(v===0?'接近参考水位。':v>0?'比参考水位更低，离地面远了些。':'比参考水位更高，离地面近了些。')+(p&&p.value!==null?'和'+p.year+'年的记录相比，埋深距平'+(v>p.value?'增大了。':v<p.value?'减小了。':'没有变化。'):''),
 },
 'agri.film':{
  scenery:'土里那点薄薄的亮光，可能是地膜碎片哦。',
  cue:'土块、地膜碎片、田垄',
  tell:(v,y,p)=>y+'年采的一些农田土样里，'+(v>0?'还能找到用过的地膜。':'残膜的中间水平很低。')+(p&&p.value!==null?'和'+p.year+'年的记录相比，残膜中位数'+(v>p.value?'高了一些。':v<p.value?'低了一些。':'差不多。'):'')+'收完庄稼，趁地膜还没碎就卷起来集中回收，土里就能少留些碎片。',
 },
 'agri.replenishment':{
  scenery:'听，水顺着渠往河里流呢。',
  cue:'水渠、河道、浅滩',
  tell:(v,y,p)=>'石家庄'+y+'年给河湖补的水'+comparison(v,y,p,'更多了','更少了')+'生态补水，不仅可以增加水体自净能力、缓解水体污染，还具有恢复水生态系统、维护生物多样性和调节局部气候、减轻城市热岛效应等重要作用。',
 },
};

export const GUIDE_UNAVAILABLE='这里的变化，等我看清楚了再讲给你听。';

export function guideReading(id:string,year:number,data:unknown){
 const point=points[id];
 if(!point||!data||typeof data!=='object')return null;
 let records:Reading[]=[];
 if('records' in data&&Array.isArray(data.records))records=data.records;
 else if(id in data){
  const values=(data as Record<string,Record<string,number>>)[id];
  if(values&&typeof values==='object')records=Object.entries(values).map(([y,value])=>({year:Number(y),value}));
 }
 const valid=records.filter(r=>Number.isInteger(r?.year)&&typeof r.value==='number'&&Number.isFinite(r.value)).sort((a,b)=>a.year-b.year);
 const current=resolveYear(valid as RecordValue[],year).record;
 if(!current||current.value===null)return null;
 const previous=valid.filter(record=>record.year<current.year).at(-1)??null;
 return {scenery:point.scenery,cue:point.cue,detail:point.tell(current.value,current.year,previous)};
}

export function guideDataPath(id:string){
 const layer=LAYERS.find(l=>l.id===id);
 if(layer)return 'data/'+layer.file;
 return EXTENSIONS.some(l=>l.id===id)?'observations/island-annual.json':null;
}

export async function localGuideLine(id:string,year:number,signal:AbortSignal){
 const path=guideDataPath(id);
 if(!path)return GUIDE_UNAVAILABLE;
 try{
  const response=await fetch(import.meta.env.BASE_URL+path,{signal});
  if(response.ok){
   const reading=guideReading(id,year,await response.json());
   if(reading)return reading.scenery+reading.detail;
  }
 }catch{/* The caller handles cancellation and can show the quiet fallback. */}
 return GUIDE_UNAVAILABLE;
}

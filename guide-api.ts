import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Plugin,Connect} from 'vite';
import {YEAR_MIN,YEAR_MAX} from './src/config';
import {GUIDE_UNAVAILABLE,guideDataPath,guideReading} from './src/guide-reading';

export function readSceneDialogue(content:unknown,cue:string,fact:string){
 if(typeof content!=='string')return null;
 try{
  const {line}=JSON.parse(content);
  if(typeof line!=='string')return null;
  const normalized=line.replace(/\s/g,'');
  const sentenceCount=(normalized.match(/[。！？]/g)??[]).length;
  if(normalized.length<90||normalized.length>360||sentenceCount<4||sentenceCount>9)return null;
  if(!normalized.includes(fact.replace(/\s/g,'')))return null;
  if(!cue.split('、').some(word=>normalized.includes(word)))return null;
  if(/https?:|来源：|来源是|虚构|我无法/.test(normalized))return null;
  return normalized;
 }catch{return null}
}

export function guideApi(key:string|undefined):Plugin{
 const cache=new Map<string,string>();
 const handler:Connect.NextHandleFunction=async(req,res)=>{
  const reply=(line:string,ai=false)=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify({line,ai}))};
  if(req.method!=='POST'||req.headers['sec-fetch-site']==='cross-site'||
     (req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)){res.statusCode=403;res.end();return}
  const url=new URL(req.url??'/','http://localhost'),id=url.searchParams.get('id')??'',year=Number(url.searchParams.get('year'));
  const path=guideDataPath(id);
  if(!path||!Number.isInteger(year)||year<YEAR_MIN||year>YEAR_MAX){res.statusCode=400;res.end();return}
  const tag=id+'/'+year,cached=cache.get(tag);
  if(cached){reply(cached,true);return}
  let fallback=GUIDE_UNAVAILABLE;
  try{
   const reading=guideReading(id,year,JSON.parse(readFileSync(resolve('public',path),'utf8')));
   if(!reading){reply(fallback);return}
   const {scenery,cue,detail}=reading;
   fallback=scenery+detail;
   if(!key){reply(fallback);return}
   const upstream=await fetch('https://api.deepseek.com/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),
    body:JSON.stringify({model:'deepseek-flash',max_tokens:420,thinking:{type:'disabled'},response_format:{type:'json_object'},messages:[
     {role:'system',content:'你是生态小岛里活泼、细心的小狐狸，正陪玩家走近一个场景。请用自然、有画面感的中文写一段 4 到 6 句、约 110 到 180 个汉字的现场讲解，输出 JSON {"line":"完整对话"}。开头要结合眼前场景，句式和语气要随主题、年份变化，避免套用固定招呼。把用户提供的事实句原样完整地放进对话一次，年份、比较对象、变化方向都必须保留。围绕给出的治理方法和观测变化解释为什么值得开心，但不能把时间上的同时变化写成已证实的因果，不能增加未提供的事实、数字、地点、政策或承诺。可以写小狐狸的动作、好奇和邀请。不要说数据来源。'},
     {role:'user',content:'眼前场景词：'+cue+'\n\n当年观测事实（请逐字保留）：'+detail+'\n\n请让玩家听出这个实际观测年份与上次记录的差异，写出完整、自然、有细节的狐狸讲解。'}
    ]})});
   if(!upstream.ok){reply(fallback);return}
   const line=readSceneDialogue((await upstream.json()).choices?.[0]?.message?.content,cue,detail);
   if(!line){reply(fallback);return}
   cache.set(tag,line);reply(line,true);
  }catch{reply(fallback)}
 };
 return {name:'island-guide',configureServer(s){s.middlewares.use('/api/guide',handler)},configurePreviewServer(s){s.middlewares.use('/api/guide',handler)}};
}

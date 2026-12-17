import * as echarts from 'echarts/core';
import {LineChart,ScatterChart} from 'echarts/charts';
import {TooltipComponent,GridComponent,MarkLineComponent,LegendComponent} from 'echarts/components';
import {CanvasRenderer} from 'echarts/renderers';
import {resolveYear} from './data';
import type {LayerData} from './types';
echarts.use([LineChart,ScatterChart,TooltipComponent,GridComponent,MarkLineComponent,LegendComponent,CanvasRenderer]);
export {echarts};
export function buildChartOption(layer:LayerData,year:number):echarts.EChartsCoreOption {
 const resolved=resolveYear(layer.records,year), rows=layer.records.filter(r=>r.value!==null);
 const makeSeries=(d:LayerData,name:string,color:string,highlightYear:number|null=null)=>({
  name,type:'line',smooth:false,connectNulls:false,showSymbol:true,
  symbol:'circle',symbolSize:(value:number[])=>value[0]===highlightYear?10:6,
  lineStyle:{width:2.5,color,cap:'round'},itemStyle:{color,borderColor:'#fff',borderWidth:2},
  areaStyle:d===layer?{color:'rgba(40, 132, 119, 0.11)'}:undefined,
  emphasis:{focus:'series',scale:1.35},
  data:d.records.map(r=>[r.year,r.value]),animationDuration:260,
 });
 const main={...makeSeries(layer,layer.title,'#278477',resolved.sourceYear),markLine:{silent:true,symbol:'none',label:{show:true,fontSize:10,color:'#52645f',backgroundColor:'#fff',padding:[3,5],borderRadius:4,formatter:(p:{name:string})=>p.name},lineStyle:{color:'#a6b7b1',type:'dashed',width:1},data:[{name:`选年 ${year}`,xAxis:year},...(resolved.sourceYear!==null&&resolved.sourceYear!==year?[{name:`资料 ${resolved.sourceYear}`,xAxis:resolved.sourceYear,lineStyle:{color:'#278477',type:'solid',width:1.5}}]:[])]}};
 const truncatedLayers = new Set(['fish.bay','forest.slope','agri.terrace','air.qingdao']);
 const yMin = (()=>{
  if (!truncatedLayers.has(layer.id) || rows.length === 0) return 0;
  const vals = rows.map(r=>r.value as number).filter(v=>v!=null&&isFinite(v));
  if (!vals.length) return 0;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi <= 0) return 0;
  // 若数据最小值 > 20% * 最大值，就截断 Y 轴
  if (lo > hi * 0.2) {
   const pad = (hi - lo) * 0.15;
   // 截断到数据最小值以下15%，保留整数
   return Math.max(0, Math.floor(lo - pad));
  }
  return 0;
 })();
 return {
  backgroundColor:'transparent',textStyle:{fontFamily:'Microsoft YaHei, sans-serif',fontSize:12,color:'#53645f'},
  animation:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  grid:{left:58,right:22,top:42,bottom:42,containLabel:false},
  tooltip:{trigger:'axis',confine:true,backgroundColor:'#173d38',borderWidth:0,textStyle:{color:'#f6fbf8',fontSize:12},axisPointer:{type:'line',lineStyle:{color:'#8ca9a1',type:'dotted'}},valueFormatter:(value:unknown)=>`${value??'无资料'} ${layer.unit}`},
  legend:{show:!!layer.comparison,top:0,left:4,itemWidth:12,itemHeight:8,textStyle:{fontSize:11,color:'#53645f'}},
  xAxis:{type:'value',name:'年份',nameLocation:'end',nameGap:14,min:Math.min(2000,...rows.map(r=>r.year)),max:Math.max(2025,...rows.map(r=>r.year)),minInterval:1,splitNumber:5,axisLabel:{formatter:(v:number)=>String(v),color:'#74837e',fontSize:10,margin:10},splitLine:{show:true,lineStyle:{color:'#eef2ef',type:'dashed'}},axisLine:{lineStyle:{color:'#d7e1dc'}},axisTick:{show:false}},
  yAxis:{type:'value',name:layer.unit,nameLocation:'end',nameGap:12,nameTextStyle:{align:'left',color:'#74837e',fontSize:10},min:yMin,splitNumber:4,splitLine:{lineStyle:{color:'#edf2ef'}},axisLine:{show:false},axisTick:{show:false},axisLabel:{color:'#74837e',fontSize:10,margin:10}},
  series:[main,...(layer.comparison?.records.length?[makeSeries(layer.comparison,layer.comparison.title,'#8caaa1')]:[])],
 };
}
export function layerCsv(layer:LayerData):string {
 const escape=(v:unknown)=>{const s=String(v??'');const safe=typeof v!=='number'&&/^[=+@\-\t\r]/.test(s)?`'${s}`:s;return `"${safe.replaceAll('"','""')}"`};
 const fields=['year','value','unit','region','source','method','reportYear','validAreaM2','cellId','cellValue','cellValidAreaM2'];
 const rows=layer.records.flatMap(r=>{const prefix=[r.year,r.value,r.unit,r.region,r.source,r.method,r.reportYear,r.validAreaM2];return r.cells?.length?r.cells.map(c=>[...prefix,c.cellId,c.value,c.validAreaM2]):[[...prefix,'','','']]});
 return '\uFEFF'+[fields,...rows].map(row=>row.map(escape).join(',')).join('\r\n');
}
function download(url:string,name:string){const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove()}
export function exportLayerCsv(layer:LayerData):void {const url=URL.createObjectURL(new Blob([layerCsv(layer)],{type:'text/csv;charset=utf-8;'}));download(url,`${layer.id}-原始序列.csv`);setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function exportChartPng(chart:echarts.EChartsType,layer:LayerData,year:number):void {
 const canvas=document.createElement('canvas');canvas.width=1600;const ctx=canvas.getContext('2d')!;
 ctx.font='19px Microsoft YaHei';const wrapped:string[]=[];
 const lines=[layer.description,...[...new Set(layer.records.map(r=>r.source))],...layer.gaps.map(s=>`缺口：${s}`)];
 for(const text of lines){let line='';for(const ch of text){if(ctx.measureText(line+ch).width>1490){wrapped.push(line);line=''}line+=ch}wrapped.push(line)}
 canvas.height=850+wrapped.length*28;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#243237';ctx.font='bold 32px Microsoft YaHei';ctx.fillText(layer.title,50,54);
 ctx.font='22px Microsoft YaHei';const r=resolveYear(layer.records,year);ctx.fillText(`选年 ${year} · 资料 ${r.sourceYear??'无'} · ${layer.region} · ${layer.unit}`,50,98);
 const img=new Image();img.onload=()=>{
  ctx.drawImage(img,30,120,1540,660);ctx.font='19px Microsoft YaHei';let y=810;
  for(const line of wrapped){ctx.fillText(line,50,y);y+=28}
  download(canvas.toDataURL('image/png'),`${layer.id}-${year}.png`);
 };img.src=chart.getDataURL({pixelRatio:2,backgroundColor:'#fff',excludeComponents:['toolbox']});
}

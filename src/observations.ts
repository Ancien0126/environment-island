import {echarts} from './charts';
import {CalendarComponent,VisualMapComponent} from 'echarts/components';
import {HeatmapChart} from 'echarts/charts';
import {resolveYear} from './data';
import {YEAR_MIN,YEAR_MAX} from './config';
import type {LayerData} from './types';
echarts.use([CalendarComponent,VisualMapComponent,HeatmapChart]);

// File, display title, grouping fields, plotted measurements (field | label | unit).
const tables = [
 ['air_qingdao_grid','青岛 PM₂.₅ 年均浓度','','pm25_ug_m3|PM₂.₅ 年均浓度|μg/m³'],
 ['air_qingdao_daily','青岛逐日 · 空气日历','','pm25_ug_m3|PM2.5|μg/m³'],
 ['air_qingdao_annual','青岛公报 · 空气年均','','pm25_ug_m3|PM2.5|μg/m³'],
 ['air_china_annual','全国对照 · 城市空气年均','','pm25_ug_m3|PM2.5|μg/m³'],
 ['air_china_monthly','全国对照 · 城市空气月报','','pm25_ug_m3|PM2.5|μg/m³;pm10_ug_m3|PM10|μg/m³;o3_ug_m3|臭氧|μg/m³;so2_ug_m3|二氧化硫|μg/m³;no2_ug_m3|二氧化氮|μg/m³;co_mg_m3|一氧化碳|mg/m³;good_days_pct|优良天数|%'],
 ['agri_zhuanglang_terrace_2km','庄浪 · 梯田网格','','terrace_area_ha|梯田面积|ha;classified_county_area_ha|分类面积|ha'],
 ['agri_zhuanglang_terrace_annual','庄浪 · 梯田面积','','terrace_area_ha|梯田面积|ha;classified_area_ha|分类面积|ha'],
 ['agri_china_soil_erosion_annual','全国 · 水土保持','','soil_erosion_area_10k_km2|水土流失面积|万 km²;soil_conservation_pct|水土保持率|%'],
 ['agri_cereal','全国 · 谷物产量','','cereals_production_t|谷物总产量|t;rice_production_t|水稻产量|t;maize_production_t|玉米产量|t;wheat_production_t|小麦产量|t','agri_china_fertilizer_cereal_annual'],
 ['agri_fertilizer','全国 · 化肥用量','','fertilizer_npk_total_t|化肥总用量（N + P₂O₅ + K₂O）|t;fertilizer_n_t|氮肥|t;fertilizer_p2o5_t|磷肥（P₂O₅）|t;fertilizer_k2o_t|钾肥（K₂O）|t','agri_china_fertilizer_cereal_annual'],
 ['agri_china_cropland_npk_annual','全国 · 耕地养分收支','metric element unit','value|养分指标|'],
 ['agri_china_mulch_use_region_annual','分地区 · 农膜投入','region','film_use_1000_t|农膜使用量|千吨;mulched_area_1000_ha|覆膜面积|千 ha'],
 ['agri_china_mulch_residue_samples','分地区 · 残膜采样点','region','residue_kg_ha|地膜残留|kg/ha'],
 ['agri_china_mulch_residue_region_year','分地区 · 残膜统计','region','mean_residue_kg_ha|平均残留|kg/ha;median_residue_kg_ha|中位残留|kg/ha;samples_with_values|有效样本|条;samples_total|全部样本|条'],
 ['agri_gansu_mulch_recovery_annual','甘肃 · 农膜回收','metric','rate_pct|回收率|%;film_use_10k_t|使用量|万吨;recovered_or_disposed_film_10k_t|回收或处置量|万吨;mulched_area_10k_mu|覆膜面积|万亩'],
 ['agri_north_china_groundwater_monthly','华北 · 地下水变化','area aquifer','depth_anomaly_m|埋深距平|m;upper_bound_m|上界|m;lower_bound_m|下界|m;depth_stl_trend_m|埋深趋势|m'],
 ['agri_north_china_groundwater_wells','华北 · 地下水监测井','city aquifer','depth_m|井深水位埋深|m'],
 ['agri_shijiazhuang_replenishment_monthly','石家庄 · 生态补水','','ecological_water_replenishment_100million_m3|生态补水量|亿 m³;benchmark_groundwater_table_m|基准水位|m;scenario1_groundwater_table_m|情景一水位|m;water_table_recovery_increment_m|水位恢复增量|m;replenishment_leakage_increment_100million_m3|渗漏增量|亿 m³;benchmark_groundwater_storage_change_100million_m3|基准储量变化|亿 m³;scenario1_groundwater_storage_change_100million_m3|情景一储量变化|亿 m³;groundwater_storage_recovery_increment_100million_m3|储量恢复增量|亿 m³']
];
type Row = (string|null)[];
export function observations(year:()=>number,jump:(y:number)=>void,airGrid:()=>LayerData|undefined){
 const panel=document.createElement('aside');
 panel.id='observations';panel.className='observation-drawer floating';panel.setAttribute('aria-label','环境观测资料');panel.hidden=true;
 panel.innerHTML='<div class="dialog-top"><h2>环境观测资料</h2><button class="icon-button" aria-label="关闭">×</button></div><div class="obs-controls"><label>资料序列<select id="obs-table"></select></label><label>指标<select id="obs-metric"></select></label><label>地区 / 分类<select id="obs-group"></select></label><label>观测期<select id="obs-time"></select></label></div><div id="obs-plot"></div><div id="obs-detail" aria-live="polite"></div><a href="/observations/sources.md" download>下载资料口径与来源</a>';
 document.querySelector('#app')!.append(panel);
 const select=(id:string)=>panel.querySelector<HTMLSelectElement>('#obs-'+id)!;
 const table=select('table'),metric=select('metric'),group=select('group'),time=select('time');
 const detail=panel.querySelector<HTMLElement>('#obs-detail')!;
 const plot=panel.querySelector<HTMLElement>('#obs-plot')!;
 let returnFocus:HTMLElement|null=null;
 let chart:echarts.EChartsType,fields:string[]=[],rows:Row[]=[],subset:Row[]=[],dates:string[]=[],version=0;
 let timeKey='',lon='',lat='',entity='',daily=false,drilled='';
 const field=(r:Row,k:string)=>r[fields.indexOf(k)];
 const groupKey=(r:Row)=>tables[table.selectedIndex][2].split(' ').filter(Boolean).map(k=>field(r,k)).join(' · ');
 function options(el:HTMLSelectElement,values:string[],labels=values){el.replaceChildren(...values.map((v,i)=>new Option(labels[i],v)))}
 options(table,tables.map(t=>t[0]),tables.map(t=>t[1]));
 function pickDate(s:string){const y=Number(s.slice(0,4));if(y>=YEAR_MIN&&y<=YEAR_MAX)jump(y)}
 function draw(){
   if(!subset.length)return;
   const grid=table.value==='air_qingdao_grid';
   const [key,label,unit0]=metric.value.split('|'),unit=unit0||field(subset[0],'unit')||'';
   const val=(r:Row)=>{
     const value=field(r,key);
     return value!=null&&value!==''&&Number.isFinite(Number(value))?Number(value):null;
   };
   const spatial=!!lon&&!drilled;
   const current=spatial?subset.filter(r=>field(r,timeKey)===time.value):drilled?subset.filter(r=>field(r,entity)===drilled):daily?subset.filter(r=>field(r,timeKey)?.startsWith(time.value)):subset;
   const values=current.map(val).filter((v):v is number=>v!==null);
   if(!current.length){chart.clear();detail.textContent='所选观测期暂无资料。';return}
   const title=drilled?'编号 '+drilled+' · '+label:label;
   const series=spatial?{type:'scatter',symbol:entity==='grid_id'?'rect':'circle',symbolSize:entity==='grid_id'?9:8,data:current.map(r=>[Number(field(r,lon)),Number(field(r,lat)),val(r)])}:daily?{type:'heatmap',coordinateSystem:'calendar',data:current.map(r=>[field(r,timeKey),val(r)])}:{type:'line',connectNulls:false,showSymbol:current.length<100,data:grid?current.map(r=>[Number(field(r,timeKey)),val(r)]):current.map(val)};
   chart.setOption({animation:false,title:undefined,color:['#267b83'],tooltip:{trigger:'item',renderMode:'richText',formatter:(p:{dataIndex:number})=>{const r=current[p.dataIndex];return [field(r,timeKey),entity?field(r,entity):'',label+' '+(val(r)??'无公开值')+' '+unit].filter(Boolean).join('\n')}},
    grid:{left:78,right:32,top:35,bottom:52},
    ...(daily?{calendar:{range:time.value,top:50,left:32,right:18,cellSize:['auto',17],yearLabel:{show:false},dayLabel:{firstDay:1},monthLabel:{nameMap:'cn'}}}:{xAxis:spatial?{type:'value',scale:true,name:'经度'}:grid?{type:'value',min:2000,max:2025,minInterval:1,axisLabel:{formatter:'{value}'}}:{type:'category',data:current.map(r=>field(r,timeKey))},yAxis:{type:'value',scale:true,name:spatial?'纬度':unit}}),
    ...((daily||spatial)&&values.length?{visualMap:{type:'continuous',show:true,dimension:spatial?2:1,min:Math.min(...values),max:Math.max(Math.min(...values)+.001,...values),orient:'horizontal',bottom:0,left:'center',itemWidth:8,itemHeight:100,inRange:{color:['#daece2','#78b8a3','#236d8d']}}}:{}),series:[series]},true);
   detail.replaceChildren(document.createTextNode(title+' · '+unit+'　'+current.length+' 条观测，'+values.length+' 条有值'));
   if(grid)detail.append(document.createElement('br'),document.createTextNode('数据来源为 CHAP 年度网格估算'));
   if(spatial&&entity!=='sample_id'){
     const picker=document.createElement('select');picker.setAttribute('aria-label','点位历史');
     picker.append(new Option(entity==='well_id'?'按井号查看历史':'按格号查看历史',''));
     for(const r of current)picker.append(new Option(field(r,entity)!,field(r,entity)!));
     picker.onchange=()=>{drilled=picker.value;draw()};detail.append(picker);
   }
   if(drilled){const back=document.createElement('button');back.className='text-button';back.textContent='返回点位图';back.onclick=()=>{drilled='';draw()};detail.append(back)}
   const reading=document.createElement('p');detail.append(reading);
   function inspect(r:Row){reading.textContent=[field(r,timeKey),entity?field(r,entity):'',label+' '+(val(r)??'无公开值')+' '+unit, daily?'有效小时 '+field(r,'valid_hours')+' · '+field(r,'status'):''].filter(Boolean).join('　')}
   if(grid){
     const {record,sourceYear}=resolveYear(airGrid()?.records??[],year());
     reading.textContent=record?`小岛选年 ${year()} · 灰霾使用 ${sourceYear} 年网格估算 · ${record.value} ${unit}`:'当前年份无可用网格估算';
   }else{
     const chosen=Number(time.value.slice(0,4));
     const records=current.filter(r=>val(r)!==null);
     inspect(records.filter(r=>Number(field(r,timeKey)?.slice(0,4))<=chosen).at(-1)??records[0]??current.at(-1)!);
   }
   chart.off('click');chart.on('click',p=>{const r=current[p.dataIndex];if(!r)return;pickDate(field(r,timeKey)!);if(spatial&&entity!=='sample_id'){drilled=field(r,entity)!;draw()}else inspect(r)});
 }
 function filter(){
   drilled='';subset=rows.filter(r=>groupKey(r)===group.value);
   dates=[...new Set(subset.map(r=>field(r,timeKey)).filter((s):s is string=>!!s).map(s=>daily?s.slice(0,4):s))].sort();
   const selected=dates.filter(s=>Number(s.slice(0,4))<=year()).at(-1)??dates[0]??'';
   options(time,dates);time.value=selected;
   time.parentElement!.hidden=!daily&&!lon;
   if(!subset.length){chart.clear();detail.textContent='所选地区或分类暂无资料。';return}
   draw()
 }
 async function load(){
   const n=++version;subset=[];chart.clear();detail.textContent='正在读取观测记录…';
   const [file,,,defs,source=file]=tables[table.selectedIndex];
   try{
   let data:{fields:string[];rows:Row[]};
   if(file==='air_qingdao_grid'){
    const grid=airGrid();
    if(!grid?.records.length){detail.textContent='青岛年度网格估算暂不可用。';return}
    data={fields:['year','pm25_ug_m3'],rows:grid.records.map(r=>[String(r.year),r.value===null?null:String(r.value)])};
   }else{
    const res=await fetch(import.meta.env.BASE_URL+'observations/'+source+'.json');
    if(!res.ok)throw Error('HTTP '+res.status);
    data=await res.json();
   }
   if(n!==version)return;
   if(!Array.isArray(data.fields)||!Array.isArray(data.rows))throw Error('资料格式错误');
   fields=data.fields;rows=data.rows;timeKey=['date','month','year','sampling_year'].find(k=>fields.includes(k))??'';
   if(!timeKey)throw Error('缺少观测日期列');
   lon=['lon','center_lon'].find(k=>fields.includes(k))||'';lat=lon==='lon'?'lat':'center_lat';
   entity=['well_id','grid_id','sample_id'].find(k=>fields.includes(k))||'';daily=timeKey==='date';
   const metrics=defs.split(';');options(metric,metrics,metrics.map(s=>s.split('|')[1]));
   const groups=[...new Set(rows.map(groupKey))].sort();
   if(file==='agri_north_china_groundwater_monthly'){
    const labels:Record<string,string>={NCP:'华北平原',Beijing:'北京',Baoding:'保定',Hengshui:'衡水',Tangshan:'唐山',unconfined:'潜水',confined:'承压水'};
    options(group,groups,groups.map(key=>key.split(' · ').map(value=>labels[value]??value).join(' · ')));
    group.value='NCP · unconfined';
   }else options(group,groups);
   if(group.selectedIndex<0&&groups.length)group.selectedIndex=0;
   group.parentElement!.hidden=groups.length<2;filter()
   }catch{if(n===version)detail.textContent='读取失败，请重新选择资料序列。'}
 }
 table.onchange=load;group.onchange=filter;metric.onchange=draw;time.onchange=()=>{drilled='';pickDate(time.value);draw()};
 const close=(restoreFocus=true)=>{
  panel.hidden=true;document.body.classList.remove('observation-open');
  if(restoreFocus)returnFocus?.focus();
  returnFocus=null;
 };
 const closeButton=panel.querySelector<HTMLButtonElement>('button')!;
 closeButton.onclick=()=>close();
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden)close()});
 new ResizeObserver(()=>chart?.resize()).observe(plot);
 return {
  open:(prefix:string)=>{
   if(panel.hidden)returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
   panel.hidden=false;document.body.classList.add('observation-open');chart??=echarts.init(plot);
   table.value=prefix;if(table.selectedIndex<0)table.selectedIndex=0;void load();closeButton.focus();
  },
  close:()=>close(false),
 };
}

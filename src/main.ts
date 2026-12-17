import './style.css';
import './explore.css';
import {bindGuideDialogue} from './guide-dialogue';
import {observations} from './observations';
import {LAYERS,EXTENSIONS,YEAR_MIN,YEAR_MAX} from './config';
import {loadLayerData,resolveYear} from './data';
import {IslandStore} from './store';
import {IslandScene, CameraMode} from './scene';
import {observationReading,type ObservationSeries} from './observation-models';
import {WEATHER_OPTIONS} from './storybook';
import {buildChartOption,echarts,exportChartPng,exportLayerCsv} from './charts';
import {icon} from './icons';
import type {LayerData,LayerId} from './types';

const $=<T extends HTMLElement=HTMLInputElement>(q:string)=>document.querySelector<T>(q)!;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
document.body.classList.add('arriving');
document.querySelector('#app')!.innerHTML=`
 <main id="scene" aria-label="岛屿观察台"></main>
 <section id="arrival" aria-label="登岛开场">
  <div class="arrival-caption"><h2>一座岛的环境年鉴</h2><p>从长江的水花，到山坡上的新绿</p></div>
  <button id="skip-intro" type="button" hidden>跳过开场</button>
 </section>
 <button id="guide-talk" hidden aria-label="听小狐狸讲解"><span aria-hidden="true">···</span></button>
 <dialog id="guide-dialog" aria-label="小狐狸的生态讲解">
  <div class="guide-tag">小狐狸</div>
  <header><div class="guide-heading"><strong id="guide-title"></strong><small id="guide-ai-status" hidden>AI 即兴讲解</small></div><button id="guide-close" aria-label="结束对话" title="结束对话" autofocus>×</button></header>
  <section id="guide-imagery" class="guide-imagery" aria-label="生态变化示意对照" hidden>
   <img id="guide-image-single" class="guide-image-single" alt="">
   <div class="guide-image-pair">
    <figure class="guide-image-card"><img id="guide-image-before" alt=""><figcaption>治理前</figcaption></figure>
    <figure class="guide-image-card"><img id="guide-image-after" alt=""><figcaption>治理后</figcaption></figure>
   </div>
  </section>
  <p id="guide-line"></p>
  <div class="guide-years" role="group" aria-label="当前观测年份">
   <strong id="guide-year"></strong><small id="guide-reading-year"></small>
  </div>
  <span id="guide-announcement" aria-live="polite" aria-atomic="true"></span>
  <footer><span id="guide-page"></span><button id="guide-next" aria-label="下一段" title="继续讲解"><span aria-hidden="true">▾</span></button></footer>
 </dialog>
 <details id="quest-tracker" class="quest-tracker floating">
  <summary><span>小狐狸的探索任务</span><strong><span id="quest-count" aria-live="polite">0</span> / 10</strong></summary>
  <div class="quest-progress-track" role="progressbar" aria-label="区域探访进度" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0"><span id="quest-progress-fill"></span></div>
  <p id="quest-hint">走近地图上的每个区域，点亮 10 枚小脚印。</p>
  <ol id="quest-areas"></ol>
  <button id="quest-conclusion" class="text-button" hidden>听听小狐狸的结论</button>
 </details>
 <div class="navigation-pad" id="guide-pad" role="group" aria-label="移动小狐狸" hidden>
  <button type="button" data-step="w" aria-label="向前移动" title="向前移动">↑</button><button type="button" data-step="a" aria-label="向左移动" title="向左移动">←</button><button type="button" data-step="s" aria-label="向后移动" title="向后移动">↓</button><button type="button" data-step="d" aria-label="向右移动" title="向右移动">→</button>
 </div>
 <div class="navigation-pad" id="view-pad" role="group" aria-label="转动视角" hidden>
  <button type="button" data-turn="0,-44" aria-label="向上转动视角" title="向上转动视角">↑</button><button type="button" data-turn="54,0" aria-label="向左转动视角" title="向左转动视角">←</button><button type="button" data-turn="0,44" aria-label="向下转动视角" title="向下转动视角">↓</button><button type="button" data-turn="-54,0" aria-label="向右转动视角" title="向右转动视角">→</button>
 </div>
 <header class="masthead"><div class="brand-mark">${icon('island')}</div><div><h1>一座岛的环境年鉴</h1><p>长江 · 延安 · 庄浪 · 青岛</p></div></header>
 <div class="top-actions"><button class="text-button" id="sources" aria-label="资料与来源">${icon('info')}<span>资料与来源</span></button><button class="icon-button mobile-layers" id="layers-toggle" aria-label="展开图层" aria-expanded="false">${icon('layers')}</button></div>
 <details class="weather-panel floating" id="weather-panel"><summary>天气演示</summary><div class="weather-options" role="group" aria-label="手动选择演示天气">${WEATHER_OPTIONS.map(({id,label})=>`<button type="button" data-weather="${id}" aria-pressed="${id==='clear'}">${label}</button>`).join('')}</div></details>
 <aside id="layer-panel" class="layer-panel floating" aria-label="环境图层"><div class="panel-heading"><h2>环境图层</h2><button class="icon-button" id="collapse-layers" aria-label="收起图层">${icon('minus')}</button></div><p class="panel-intro">开关控制场景显示</p><div id="layers"></div><div class="layer-footer">概念场景 · 地区不代表真实邻接</div></aside>
 <button id="reopen-layers" class="floating icon-button" aria-label="展开环境图层" hidden>${icon('layers')}</button>
 <section id="waiting" class="waiting" aria-live="polite"><div class="waiting-symbol">${icon('island')}</div><h2>等待模型</h2><p id="asset-message">正在检查岛屿资产</p><button class="text-button" id="retry-assets">${icon('refresh')}重新检查</button></section>
 <div class="scene-control-stack">
 <nav class="scene-tools floating" aria-label="场景工具"><button class="icon-button" id="zoom-in" aria-label="拉近视角" title="拉近视角">${icon('plus')}</button><button class="icon-button" id="zoom-out" aria-label="拉远视角" title="拉远视角">${icon('minus')}</button><button class="icon-button" id="reset-camera" aria-label="恢复初始视角" title="初始视角">${icon('home')}</button></nav>
 <nav class="camera-tools floating" aria-label="相机模式"><button class="tool active" id="mode-orbit" data-mode="orbit" title="轨道模式（默认）"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 6v6M1 12h6m6 0h6"/></svg><span>轨道</span></button><button class="tool" id="mode-fps" data-mode="explore" title="小狐狸探索"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg><span>探索</span></button><button class="tool" id="mode-tour" data-mode="autoTour" title="自动导览">${icon('play')}<span>导览</span></button><div class="tool-divider"></div><button class="icon-button" id="bird-eye" title="鸟瞰视角"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg></button></nav>
 </div>
 <div class="orientation" aria-hidden="true"><span>北</span>${icon('compass')}</div>
 <div class="scene-caption"><span>环境观察台</span><p>拖动旋转 · 滚轮缩放 · 右键平移</p></div>
 <section class="timeline floating" aria-label="年份控制"><div class="time-heading"><div class="selected-date"><strong id="year-label">2000</strong><span>年</span></div><div class="time-actions"><button class="icon-button" id="previous-year" aria-label="上一年">${icon('prev')}</button><button class="play-button" id="play" aria-label="播放年份">${icon('play')}<span>播放</span></button><button class="icon-button" id="next-year" aria-label="下一年">${icon('next')}</button></div><span class="timeline-note" id="play-state">逐年观察 · 已暂停</span></div><input id="year" type="range" min="2000" max="2025" step="1" value="2000" aria-label="选择年份"><div class="time-ticks">${[2000,2005,2010,2015,2020,2025].map(y=>`<button data-year="${y}" aria-label="跳转到 ${y} 年">${y}</button>`).join('')}</div></section>
 <div id="data-summary" class="data-summary" aria-live="polite">正在核对资料</div>
 <div class="tour-panel floating" id="tour-panel" hidden><div class="tour-info"><strong id="tour-stop-name">正在导览...</strong><p id="tour-stop-desc"></p></div><div class="tour-progress"><span id="tour-progress-text">1 / 6</span><div class="tour-progress-bar"><div class="tour-progress-fill" id="tour-progress-fill"></div></div></div><div class="tour-controls"><button class="icon-button" id="tour-prev" title="上一站">${icon('prev')}</button><button class="icon-button" id="tour-pause" title="暂停">${icon('pause')}</button><button class="icon-button" id="tour-next" title="下一站">${icon('next')}</button><button class="icon-button" id="tour-stop" title="停止导览">${icon('close')}</button></div></div>
 <aside id="chart-drawer" class="chart-drawer floating" aria-label="数据图表" hidden><div class="drawer-heading"><span>环境年鉴 / 数据记录</span><button class="icon-button" id="close-chart" aria-label="关闭图表">${icon('close')}</button></div><div id="series-picker" hidden><label class="field-label" for="chart-series">资料序列</label><select id="chart-series"><option value="main">网格主序列 · 驱动场景</option><option value="comparison">公报对照 · 仅用于图表</option></select></div><h2 id="chart-title"></h2><p id="chart-scope" class="chart-scope"></p><div class="chart-reading"><div><span>当前选年</span><strong id="chart-selected">2000</strong></div><div><span>实际资料年</span><strong id="chart-source">—</strong></div><div><span id="chart-unit">原始值</span><strong id="chart-value">—</strong></div></div><div id="chart" role="img" aria-label="年度资料折线图"></div><p id="chart-empty" class="empty-chart" hidden></p><p class="chart-note">仅标真实记录；点击有记录的圆点跳转年份。</p><div id="comparison" class="comparison"></div><div class="chart-method"><h3>口径与来源</h3><p id="method"></p><p id="source-list"></p><ul id="chart-gaps"></ul></div><div class="export-actions"><button class="text-button" id="export-csv">${icon('download')}原序列 CSV</button><button class="text-button" id="export-png">${icon('download')}图表 PNG</button></div></aside>
 <dialog id="source-dialog"><div class="dialog-top"><h2>资料与接入状态</h2><button id="close-sources" class="icon-button" aria-label="关闭资料说明">${icon('close')}</button></div><p>动画是数值映射示意，概念岛上的地区并不真实相邻。资料缺失时保留基础场景，不补造年份。</p><div id="source-content"></div><h3>模型接口</h3><p>岛体、建筑、植被和海浪由浏览器程序生成。林地与梯田按 12×12 固定网格展示年度数据。</p><p id="asset-detail"></p><h3>年份规则</h3><p>当年有效值优先，否则使用最近较早年份；全部资料晚于选年时，使用最近较晚年份。真实零有效，缺失值不表示零。</p></dialog>
 <div id="toast" role="status" hidden></div>
`;

const store=new IslandStore();let selectedLayer:LayerId='fish.bay', useComparison=false,chart:echarts.EChartsType|null=null,drawerOpen=false,loadingAssets=false,chartReturnFocus:HTMLElement|null=null;
const observationPanel=observations(()=>store.year,y=>store.setYear(y),()=>store.data.get('air.qingdao'));
const observationPoints=new Map(EXTENSIONS.map(({id,file})=>[id,file]));
const explorationAreas=[...LAYERS.map(layer=>({id:layer.id,label:layer.name})),...EXTENSIONS.map(point=>({id:point.id,label:point.label}))];
const explorationIds=new Set(explorationAreas.map(area=>area.id));
const visitedAreas=(()=>{
 try{
  const saved=JSON.parse(localStorage.getItem('environment-island-visited-areas')??'[]');
  return new Set<string>(Array.isArray(saved)?saved.filter((id):id is string=>typeof id==='string'&&explorationIds.has(id)):[]);
 }catch{return new Set<string>()}
})();
let conclusionShown=false;
function renderQuest(){
 $('#quest-count').textContent=String(visitedAreas.size);
 $('.quest-progress-track').setAttribute('aria-valuenow',String(visitedAreas.size));
 $('#quest-progress-fill').style.width=`${visitedAreas.size/explorationAreas.length*100}%`;
 const complete=visitedAreas.size===explorationAreas.length;
 $('#quest-hint').textContent=complete?'所有区域都留下了小脚印！':'走近地图上的每个区域，点亮 10 枚小脚印。';
 $('#quest-conclusion').hidden=!complete;
 $('#quest-areas').replaceChildren(...explorationAreas.map(area=>{
  const item=document.createElement('li');item.classList.toggle('is-visited',visitedAreas.has(area.id));
  const name=document.createElement('span');name.textContent=area.label;
  const state=document.createElement('small');state.textContent=visitedAreas.has(area.id)?'已探访':'待探访';
  item.append(name,state);return item;
 }));
}
const imageryManifest=fetch(import.meta.env.BASE_URL+'images/governance/manifest.json').then(response=>{
 if(!response.ok)throw new Error('区域影像暂不可用');
 return response.json() as Promise<{items:Record<string,{
  mode:'pair'|'single'|'none';
  single?:{file:string;title:string};
  before?:{file:string;title:string};
  after?:{file:string;title:string}
 }>}>;
}).catch(()=>null);
const launch=(file:string)=>{store.pause();if(drawerOpen)closeChart();observationPanel.open(file)};
const scene=new IslandScene($('#scene'),id=>{
 const file=observationPoints.get(id);
 if(id==='air.qingdao')launch('air_qingdao_grid');else if(file)launch(file);else if(LAYERS.some(c=>c.id===id))openChart(id);else toast('这个点位的数据尚未接入');
});
const weatherButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-weather]')];
for(const button of weatherButtons)button.onclick=()=>{
 const option=WEATHER_OPTIONS.find(({id})=>id===button.dataset.weather);
 if(!option)return;
 scene.setWeather(option.id);
 for(const control of weatherButtons)control.setAttribute('aria-pressed',String(control===button));
};
let annualSeries:ObservationSeries|null=null;
const annualReady=fetch(import.meta.env.BASE_URL+'observations/island-annual.json').then(response=>{
 if(!response.ok)throw new Error('年度模型数据读取失败');
 return response.json();
}).then(series=>{annualSeries=series;scene.setObservationSeries(series)}).catch(error=>console.warn(error));
let toastTimer:ReturnType<typeof setTimeout>;
function toast(text:string){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3500)}
function format(value:number|null|undefined,unit:string){if(value===null||value===undefined)return '—';return unit==='ratio'?`${(value*100).toFixed(2)}%`:Number.isInteger(value)?String(value):value.toFixed(1)}
function effectiveLayer():LayerData|undefined {const main=store.data.get(selectedLayer);return useComparison&&main?.comparison?main.comparison:main}
function renderLayers(){
 $('#layers').innerHTML=LAYERS.map(config=>{
  const layer=store.data.get(config.id),r=resolveYear(layer?.records??[],store.year),visible=store.visible.get(config.id),state=store.visualStates().find(v=>v.id===config.id)!;
  const value=layer?format(r.record?.value,layer.unit):'—';
  const status=r.record?`${store.year} 年${r.fallback?` · 使用 ${r.sourceYear} 年数据`:' · 当年资料'}`:layer?.comparison?.records.length?'网格待接入 · 可看公报对照':'资料待接入';
  return `<div class="layer-row ${visible?'':'is-off'}"><div class="layer-line"><div class="layer-name">${icon(config.icon)}<span>${config.name}</span></div><button class="switch" role="switch" aria-checked="${visible}" aria-label="${config.name}图层" data-switch="${config.id}"><span></span></button></div><div class="layer-detail"><span>${esc(layer?.region??config.region)}</span><span>${value}${r.record&&layer?.unit!=='ratio'?` <small>${esc(layer?.unit??'')}</small>`:''}</span></div><p class="layer-status">${status}${state.fishCount!==undefined&&visible?` · ${state.fishCount} 条示意鱼`:''}</p></div>`;
 }).join('');
 $('#layers').querySelectorAll<HTMLButtonElement>('[data-switch]').forEach(el=>el.onclick=()=>store.setLayerVisible(el.dataset.switch!,!store.visible.get(el.dataset.switch!)));
}
function renderChart(){
 if(!drawerOpen)return;const layer=effectiveLayer();if(!layer)return;
 const related=selectedLayer==='agri.terrace'?'agri_zhuanglang_terrace_2km':selectedLayer==='air.qingdao'?'air_qingdao_grid':'';
 let more=document.querySelector<HTMLButtonElement>('#related-observations');
 if(!more){more=document.createElement('button');more.id='related-observations';more.className='text-button';$('#chart-scope').after(more)}
 more.hidden=!related;more.textContent=selectedLayer==='agri.terrace'?'查看梯田网格':'查看空气质量与全国对照';more.onclick=()=>launch(related);
 const main=store.data.get(selectedLayer)!;$('#series-picker').hidden=!main.comparison;$('#chart-series').value=useComparison?'comparison':'main';
 const r=resolveYear(layer.records,store.year),valid=layer.records.filter(r=>r.value!==null);
 $('#chart-title').textContent=layer.title;$('#chart-scope').textContent=`${layer.region}${useComparison?' · 公报对照，不驱动场景':''}`;
 $('#chart-selected').textContent=String(store.year);$('#chart-source').textContent=r.sourceYear===null?'—':String(r.sourceYear);$('#chart-unit').textContent=layer.unit==='ratio'?'有效面积加权占比':layer.unit;$('#chart-value').textContent=format(r.record?.value,layer.unit);
 const plotted=layer.unit==='ratio'?{...layer,unit:'%',records:layer.records.map(r=>({...r,value:r.value===null?null:r.value*100,unit:'%'}))}:layer;
 chart??=echarts.init($('#chart'));chart.setOption(buildChartOption(plotted,store.year),true);chart.resize();
 $('#chart').hidden=!valid.length;$('#chart-empty').hidden=!!valid.length;$('#chart-empty').textContent='尚无已核定记录，接入后显示原始资料。';
 $('#comparison').innerHTML=valid.length?`<div><span>最早记录 · ${valid[0].year}</span><strong>${format(valid[0].value,layer.unit)} <small>${layer.unit==='ratio'?'':esc(layer.unit)}</small></strong></div><span class="comparison-separator">至</span><div><span>最新记录 · ${valid.at(-1)!.year}</span><strong>${format(valid.at(-1)!.value,layer.unit)} <small>${layer.unit==='ratio'?'':esc(layer.unit)}</small></strong></div>`:'';
 $('#method').textContent=layer.description+(r.record?.method?` 当前资料：${r.record.method}`:'');
 const sources=[...new Set(layer.records.map(r=>r.source))];$('#source-list').innerHTML=sources.map(s=>`<span>${esc(s)}</span>`).join('')+(layer.sourceUrl?`<a href="${esc(layer.sourceUrl)}" target="_blank" rel="noopener noreferrer">查看原始来源</a>`:'');
 $('#chart-gaps').innerHTML=layer.gaps.map(g=>`<li>${esc(g)}</li>`).join('');
 $('#export-csv').toggleAttribute('disabled',!valid.length);$('#export-png').toggleAttribute('disabled',!valid.length);
 chart.off('click');chart.on('click',(params:unknown)=>{const p=params as {data?:unknown};if(Array.isArray(p.data)&&typeof p.data[0]==='number'&&p.data[1]!==null&&p.data[0]>=YEAR_MIN&&p.data[0]<=YEAR_MAX){store.pause(false);store.setYear(p.data[0])}});
}
function openChart(id:LayerId){observationPanel.close();selectedLayer=id;chartReturnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;const data=store.data.get(id);useComparison=!data?.records.length&&!!data?.comparison;drawerOpen=true;$('#chart-drawer').hidden=false;document.body.classList.add('chart-open');renderChart();$('#close-chart').focus()}
function closeChart(){drawerOpen=false;$('#chart-drawer').hidden=true;document.body.classList.remove('chart-open');chartReturnFocus?.focus();chartReturnFocus=null}
store.subscribe(()=>{
 $('#year-label').textContent=String(store.year);$('#year').value=String(store.year);$('#year').setAttribute('aria-valuetext',`${store.year} 年`);
 $('#play').innerHTML=`${icon(store.playing?'pause':'play')}<span>${store.playing?'暂停':'播放'}</span>`;$('#play').setAttribute('aria-label',store.playing?'暂停年份':'播放年份');$('#play-state').textContent=store.playing?'逐年观察 · 播放中':'逐年观察 · 已暂停';
 $('#previous-year').toggleAttribute('disabled',store.year===YEAR_MIN);$('#next-year').toggleAttribute('disabled',store.year===YEAR_MAX);
 $('#year').style.setProperty('--progress',`${(store.year-YEAR_MIN)/(YEAR_MAX-YEAR_MIN)*100}%`);
 scene.applyVisualState(store.visualStates());renderLayers();renderChart();
});
async function checkAssets(){if(loadingAssets)return;loadingAssets=true;$('#retry-assets').toggleAttribute('disabled',true);try{const result=await scene.loadIslandAssets();$('#waiting').hidden=result.ready;$('#asset-message').textContent=result.message;$('#asset-detail').textContent=[result.message,...result.warnings].join('；');if(result.warnings.length)toast('模型已载入，部分资产存在问题，请查看资料说明')}finally{loadingAssets=false;$('#retry-assets').toggleAttribute('disabled',false)}}
function renderSources(){
 $('#source-content').innerHTML=[...store.data.values()].map(d=>`<section><h3>${esc(d.title)}</h3><p>${esc(d.region)} · ${d.records.length?`${d.records[0].year}–${d.records.at(-1)!.year}，${d.records.length} 条已核定记录`:'主序列待接入'}</p><p>${esc(d.description)}</p>${d.sourceUrl?`<a href="${esc(d.sourceUrl)}" target="_blank" rel="noopener noreferrer">原始来源</a>`:''}<ul>${d.gaps.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>${d.comparison?`<p>独立对照：${esc(d.comparison.title)} · ${d.comparison.records.length} 条，${esc(d.comparison.unit)}。不代替网格主序列。</p>`:''}</section>`).join('');
 const primary=LAYERS.filter(c=>c.defaultVisible),ready=primary.filter(c=>store.data.get(c.id)?.records.length).length;
 $('#data-summary').textContent=`主图层资料 ${ready} / 4${store.data.get('air.qingdao')?.comparison?.records.length?' · 青岛公报对照可查':''}`;
}
$('#year').addEventListener('input',()=>{store.pause(false);store.setYear(Number($('#year').value))});
document.querySelectorAll<HTMLButtonElement>('[data-year]').forEach(b=>b.onclick=()=>{store.pause(false);store.setYear(Number(b.dataset.year))});
$('#previous-year').onclick=()=>{store.pause(false);store.setYear(Math.max(YEAR_MIN,store.year-1))};$('#next-year').onclick=()=>{store.pause(false);store.setYear(Math.min(YEAR_MAX,store.year+1))};$('#play').onclick=()=>store.playing?store.pause():store.play();
$('#close-chart').onclick=closeChart;
$('#chart-series').addEventListener('change',()=>{useComparison=$('#chart-series').value==='comparison';renderChart()});
$('#export-csv').onclick=()=>{const data=effectiveLayer();if(data)exportLayerCsv(data)};$('#export-png').onclick=()=>{const data=effectiveLayer();if(data&&chart)exportChartPng(chart,data,store.year)};
$('#reset-camera').onclick=()=>scene.manifest?scene.resetCamera():toast('模型接入后可恢复初始视角');$('#zoom-in').onclick=()=>scene.zoom(.85);$('#zoom-out').onclick=()=>scene.zoom(1.18);$('#retry-assets').onclick=checkAssets;
// ========== 新增：交互增强事件绑定 ==========
// 相机模式切换
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(btn=>{
 btn.addEventListener('click',()=>{
  const mode=btn.getAttribute('data-mode') as CameraMode;
  finishIntro();scene.setCameraMode(mode);
 });
});
// 鸟瞰模式
$('#bird-eye').onclick=()=>{finishIntro();if(store.playing)store.pause();scene.setCameraMode(CameraMode.ORBIT);scene.birdEyeView();toast('切换到鸟瞰视角');};
// 导览控制
const tourManager=scene.getTourManager();
if(tourManager){
 tourManager.onStop((stop,index,total)=>{
  $('#tour-stop-name').textContent=stop.name;
  $('#tour-stop-desc').textContent=stop.description;
  $('#tour-progress-text').textContent=`${index+1} / ${total}`;
  const fill=$('#tour-progress-fill') as HTMLElement;
  if(fill)fill.style.width=`${((index+1)/total)*100}%`;
 });
 tourManager.onEnd(()=>{
  scene.setCameraMode(CameraMode.ORBIT);
  toast('导览结束');
 });
 $('#tour-prev').onclick=()=>tourManager.previous();
 $('#tour-pause').onclick=()=>{
  if(tourManager.playing){
   tourManager.pause();
   $('#tour-pause').innerHTML=icon('play');
   $('#tour-pause').title='继续';
  }else{
   tourManager.resume();
   $('#tour-pause').innerHTML=icon('pause');
   $('#tour-pause').title='暂停';
  }
 };
 $('#tour-next').onclick=()=>tourManager.next();
 $('#tour-stop').onclick=()=>tourManager.stop();
}
function setLayers(open:boolean){$('#layer-panel').classList.toggle('collapsed',!open);$('#reopen-layers').hidden=open;$('#layers-toggle').setAttribute('aria-expanded',String(open))}
const questTracker=$<HTMLDetailsElement>('#quest-tracker');
questTracker.addEventListener('toggle',()=>{if(questTracker.open)setLayers(false)});
$('#collapse-layers').onclick=()=>setLayers(false);$('#reopen-layers').onclick=()=>setLayers(true);$('#layers-toggle').onclick=()=>setLayers($('#layer-panel').classList.contains('collapsed'));
if(window.innerWidth<=700)setLayers(false);
$('#sources').onclick=()=>$<HTMLDialogElement>('#source-dialog').showModal();$('#close-sources').onclick=()=>$<HTMLDialogElement>('#source-dialog').close();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawerOpen)closeChart()});
new ResizeObserver(()=>chart?.resize()).observe($('#chart'));
const talk=$<HTMLButtonElement>('#guide-talk'),skip=$('#skip-intro'),arrival=$('#arrival');
const guideDialog=$<HTMLDialogElement>('#guide-dialog');
let showing:{id:string;layerWasOff:boolean}|null=null;
function renderGuideYear(id:string){
 const layer=store.data.get(id);
 const observed=layer?resolveYear(layer.records,store.year).sourceYear:observationReading(annualSeries,id,store.year).sourceYear;
 $('#guide-year').textContent=store.year+' 年';
 $('#guide-reading-year').textContent=observed==null?'暂无观测':observed!==store.year?'画面采用 '+observed+' 年观测':'';
}
function finishGuide(){
 if(!showing)return;
 const previous=showing;showing=null;
 if(previous.layerWasOff)store.setLayerVisible(previous.id,false);
 scene.endObservationView();
}
const dialogue=bindGuideDialogue(guideDialog,talking=>{
 scene.guide.setTalking(talking);
 if(!talking)finishGuide();
});
const conclusionText='哇，我们真的把整座小岛都逛遍啦！长江里给鱼儿留出成长的时间，黄土坡上种草造林、修起梯田；农田里更细心地用水用肥、收好农膜，河湖也得到生态补水，还有越来越清亮的天空。每个地方的办法不一样，却都在认真照顾土地、水和小生命。把这些年一点一点的努力连起来看，就是我国生态保护和绿色发展的成果呀！谢谢你陪我走完这十站。等过些日子，我们再回来看看这些地方又有了什么新变化吧！';
function speakConclusion(){
 if(!guideDialog.open)dialogue.conclusion(conclusionText);
}
$('#quest-conclusion').onclick=speakConclusion;
renderQuest();
function finishIntro(){
 if(arrival.hidden)return;
 scene.getCameraAnimator()?.stop();
 arrival.hidden=true;document.body.classList.remove('arriving');
 scene.guide.setActive(true);
 if(scene.controls)scene.controls.enabled=true;
}
function enterExplore(){document.querySelector<HTMLButtonElement>('[data-mode="explore"]')?.click()}
skip.onclick=()=>{finishIntro();enterExplore()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!arrival.hidden)skip.click()});
scene.onModeChange=mode=>{
 if(store.playing)store.pause();
 const exploring=mode===CameraMode.EXPLORE;
 $('#view-pad').hidden=!exploring;document.body.classList.toggle('exploring',exploring);
 $('#tour-panel').hidden=mode!==CameraMode.AUTO_TOUR;
 document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(btn=>btn.classList.toggle('active',btn.dataset.mode===mode));
 if(exploring)setLayers(false);
 else{talk.hidden=true;dialogue.close()}
};
scene.onNearby=id=>{
 talk.hidden=!id;
 talk.title=scene.manifest?.hotspots.concat(EXTENSIONS).find(h=>h.id===id)?.label??'';
 talk.setAttribute('aria-label',talk.title?'听小狐狸讲解'+talk.title:'听小狐狸讲解');
 if(!id||!explorationIds.has(id)||visitedAreas.has(id))return;
 const wasComplete=visitedAreas.size===explorationAreas.length;
 visitedAreas.add(id);
 try{localStorage.setItem('environment-island-visited-areas',JSON.stringify([...visitedAreas]))}catch{/* Progress still works for this visit if storage is unavailable. */}
 renderQuest();
 if(!wasComplete&&visitedAreas.size===explorationAreas.length&&!conclusionShown){
  conclusionShown=true;
  window.setTimeout(()=>{
   if(!guideDialog.open&&scene.getCameraMode()===CameraMode.EXPLORE)speakConclusion();
  },450);
 }
};
talk.onclick=()=>{
 const id=scene.nearby;if(!id||guideDialog.open)return;
 showing={id,layerWasOff:store.visible.get(id)===false};
 if(store.playing)store.pause();
 scene.guide.clear();
 if(showing.layerWasOff)store.setLayerVisible(id,true);
 renderGuideYear(id);
 void imageryManifest.then(manifest=>dialogue.open(id,talk.title,store.year,manifest?.items[id]));
 scene.beginObservationView(id);
};
const guidePad=$('#guide-pad');
const timeline=$('.timeline');
const setNavigationHeight=()=>document.body.style.setProperty('--navigation-floor',timeline.offsetHeight+parseFloat(getComputedStyle(timeline).bottom)+'px');
const navigationResize=new ResizeObserver(setNavigationHeight);
navigationResize.observe(timeline);
navigationResize.observe(document.body);
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-turn]')){
 const [dx,dy]=button.dataset.turn!.split(',').map(Number);
 button.onclick=()=>scene.rotateView(dx,dy);
}
for(const button of guidePad.querySelectorAll<HTMLButtonElement>('[data-step]')){
 const key=button.dataset.step!;
 let pointerStart=0,releaseTimer:number|undefined;
 function begin(){
  window.clearTimeout(releaseTimer);
  scene.guide.press(key,true);
 }
 function end(minimum=0){
  window.clearTimeout(releaseTimer);
  if(minimum>0)releaseTimer=window.setTimeout(()=>scene.guide.press(key,false),minimum);
  else scene.guide.press(key,false);
 }
 button.onpointerdown=e=>{
  if(e.button!==0)return;
  pointerStart=performance.now();
  button.setPointerCapture(e.pointerId);
  begin();
 };
 button.onlostpointercapture=()=>end(120-(performance.now()-pointerStart));
 button.onpointercancel=()=>{pointerStart=0;end()};
 // Keyboard and assistive technology can nudge the fox with a button activation.
 button.onclick=e=>{if(e.detail===0){begin();end(120)}};
}
store.notify();
await Promise.all([Promise.all(LAYERS.map(async c=>store.data.set(c.id,await loadLayerData(c)))).then(()=>{store.notify();renderSources()}),checkAssets(),annualReady]);
guidePad.hidden=!scene.manifest;
setNavigationHeight();
if(scene.manifest){
 if(scene.controls&&scene.getCameraMode()===CameraMode.ORBIT&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  skip.hidden=false;skip.focus({preventScroll:true});
  scene.playArrival(()=>{
   arrival.classList.add('at-shore');
   $('#arrival h2').textContent='江湾见！';
   $('#arrival p').textContent='嘘，水边有动静。跟着我的爪印走呀！';
  },()=>{finishIntro();enterExplore()},revealIsland);
 }else{
  finishIntro();if(scene.getCameraMode()===CameraMode.ORBIT)enterExplore();
  requestAnimationFrame(()=>requestAnimationFrame(revealIsland));
 }
}else{finishIntro();revealIsland()}
function revealIsland(){document.documentElement.classList.remove('island-booting')}
// Small, documented integration surface; useful for the model author and browser acceptance.
Object.assign(window,{environmentIsland:{store,scene,openChart,checkAssets,getChart:()=>chart}});
if(import.meta.hot)import.meta.hot.dispose(()=>{navigationResize.disconnect();dialogue.close();store.dispose();scene.dispose();chart?.dispose()});


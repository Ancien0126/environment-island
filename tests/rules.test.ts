import {describe,it,expect,vi,afterEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolveYear,normalizeValue,mapToVisual,airStrength,validateLayerData,loadLayerData} from '../src/data';
import {LAYERS} from '../src/config';
import {IslandStore} from '../src/store';
import {validateManifest} from '../src/manifest';
import {layerCsv,buildChartOption} from '../src/charts';
import {guideReading} from '../src/guide-reading';
import type {RecordValue,LayerData} from '../src/types';
const record=(year:number,value:number|null):RecordValue=>({year,value,unit:'kg',region:'测试专用演示数据',source:'test-only'});
const load=(id:string)=>JSON.parse(readFileSync(`public/data/${id}.json`,'utf8')) as LayerData;
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()});
describe('逐层年份解析',()=>{
 it('优先当年有效值，包括真实零',()=>{const r=resolveYear([record(2020,3),record(2024,0),record(2025,5)],2024);expect(r.sourceYear).toBe(2024);expect(r.record?.value).toBe(0);expect(r.fallback).toBe(false)});
 it('2024 快照优先 2020，不能选择更近的 2025',()=>expect(resolveYear([record(2020,1),record(2025,2)],2024).sourceYear).toBe(2020));
 it('2000 鱼群回退到最早较晚资料 2020',()=>expect(resolveYear(load('fish.bay').records,2000)).toMatchObject({sourceYear:2020,selectedYear:2000,fallback:true}));
 it('2025 梯田解析至 2023（测试专用演示记录）',()=>expect(resolveYear([record(2000,.1),record(2023,.6)],2025).sourceYear).toBe(2023));
 it('过滤 null 和非有限值，全缺失不制造零',()=>{expect(resolveYear([record(2020,null),record(2024,NaN)],2025).record).toBeNull();expect(resolveYear([],2000).sourceYear).toBeNull()});
 it('不修改输入数组顺序',()=>{const rows=[record(2025,2),record(2020,1)];resolveYear(rows,2024);expect(rows[0].year).toBe(2025)});
});
describe('狐狸按实际观测年份讲解',()=>{
 it('随长江鱼类年度记录给出不同的逐年变化',()=>{
  const data=load('fish.bay');
  const line2020=guideReading('fish.bay',2020,data)?.detail;
  const line2021=guideReading('fish.bay',2021,data)?.detail;
  const line2022=guideReading('fish.bay',2022,data)?.detail;
  expect(line2020).toContain('2020年');
  expect(line2020).toContain('江豚回来啦');
  expect(line2020).toContain('没有更早的年份可以比一比');
  expect(line2021).toContain('比2020年的记录高了一些');
  expect(line2022).toContain('比2021年的记录高了一些');
  expect(new Set([line2020,line2021,line2022]).size).toBe(3);
 });
 it('生态补水讲解包含用户指定的生态作用原句',()=>{
  const line=guideReading('agri.replenishment',2022,JSON.parse(readFileSync('public/observations/island-annual.json','utf8')))?.detail;
  expect(line).toContain('生态补水，不仅可以增加水体自净能力、缓解水体污染，还具有恢复水生态系统、维护生物多样性和调节局部气候、减轻城市热岛效应等重要作用。');
 });
 it('没有选定年份记录时，只讲实际采用的观测年份',()=>{
  const reading=guideReading('fish.bay',2000,load('fish.bay'));
  expect(reading?.detail).toContain('2020年');
  expect(reading?.detail).not.toContain('2000年');
 });
});
describe('固定映射',()=>{
 it.each([[1.2,24],[2.4,48],[0,0],[3,60],[8,60],[-1,0]])('%s kg → %s 条示意鱼',(raw,count)=>expect(mapToVisual(LAYERS[0],resolveYear([record(2020,raw)],2020),true).fishCount).toBe(count));
 it('截断只影响渲染，原值不改',()=>{const r=record(2020,9);expect(normalizeValue(r.value,0,3)).toBe(1);expect(r.value).toBe(9)});
 it('非法量程拒绝，缺失保持缺失',()=>{expect(()=>normalizeValue(2,2,2)).toThrow();expect(normalizeValue(null,0,1)).toBeNull()});
 it('相同值不受其他数据包极值影响',()=>{expect(mapToVisual(LAYERS[0],resolveYear([record(2020,1.2),record(2025,100)],2020),true).fishCount).toBe(24)});
 it('树与梯田按格映射，有效 0 与 NoData 分开',()=>{
  const r={...record(2023,.5),cells:[{cellId:'r00c00',value:0,validAreaM2:900},{cellId:'r00c01',value:.5,validAreaM2:900},{cellId:'r00c02',value:1,validAreaM2:900},{cellId:'r00c03',value:null,validAreaM2:0}]};
  expect(mapToVisual(LAYERS[1],resolveYear([r],2023),true).treeCounts).toEqual({r00c00:0,r00c01:4,r00c02:8,r00c03:null});
  expect(mapToVisual(LAYERS[2],resolveYear([r],2023),true).terraceCounts?.r00c01).toBe(2);
 });
 it('空气控制点和线性插值保留原浓度',()=>{expect(airStrength(25)).toBe(.1);expect(airStrength(30)).toBeCloseTo(.175);expect(airStrength(1000)).toBe(.65)});
 it('关闭图层时不输出动态参数',()=>expect(mapToVisual(LAYERS[0],resolveYear([record(2020,2.4)],2020),false).fishCount).toBeUndefined());
});
describe('状态、播放与独立开关',()=>{
 it('初始 2000、暂停，四个主开关开启',()=>{const s=new IslandStore();expect(s.year).toBe(2000);expect(s.playing).toBe(false);expect([...s.visible.values()]).toEqual([true,true,true,true]);s.dispose()});
 it('播放在 2025 停止，后续时间不越界',()=>{vi.useFakeTimers();const s=new IslandStore();s.play();vi.advanceTimersByTime(850*25);expect(s.year).toBe(2025);expect(s.playing).toBe(false);vi.advanceTimersByTime(850*5);expect(s.year).toBe(2025);s.dispose()});
 it('关一层其他状态和资料仍然保留',()=>{const s=new IslandStore();s.data.set('fish.bay',load('fish.bay'));s.setYear(2025);s.setLayerVisible('air.qingdao',false);expect(s.visualStates()[0].fishCount).toBe(48);expect(s.visible.get('forest.slope')).toBe(true);s.dispose()});
 it('拒绝非法年份和未知图层',()=>{const s=new IslandStore();expect(()=>s.setYear(2026)).toThrow();expect(()=>s.setYear(NaN)).toThrow();expect(()=>s.setLayerVisible('unknown',true)).toThrow();s.dispose()});
});
describe('生产数据、导出和模型清单',()=>{
 it('治理图片按用户指定映射，非指定场景不显示图片',()=>{
  const images=JSON.parse(readFileSync('public/images/governance/manifest.json','utf8')).items;
  expect(images['agri.replenishment']).toMatchObject({mode:'single',single:{file:'ecological-replenishment.jpg'}});
  expect(images['fish.bay']).toMatchObject({mode:'single',single:{file:'yangtze-porpoise.jpg'}});
  expect(images['forest.slope']).toMatchObject({mode:'pair',before:{file:'yanan-before.jpg'},after:{file:'yanan-after.jpg'}});
  expect(images['agri.erosion']).toMatchObject({mode:'pair',before:{file:'erosion-before.jpg'},after:{file:'erosion-after.jpg'}});
  expect(images['agri.terrace']).toMatchObject({mode:'pair',before:{file:'terrace-before.jpg'},after:{file:'terrace-after.jpg'}});
  expect(images['air.qingdao'].mode).toBe('pair');
  for(const id of ['agri.well','agri.cereal','agri.film','agri.fertilizer'])expect(images[id].mode).toBe('none');
 });
 it.each(LAYERS.map(c=>[c.id]))('%s 生产数据包通过结构验证',id=>expect(validateLayerData(load(id),id).id).toBe(id));
 it('拒绝重复年份、空字符串、不同单位',()=>{for(const r of [{...record(2020,1),value:''},{...record(2020,1),unit:'g'}])expect(()=>validateLayerData({...load('fish.bay'),records:[r]})).toThrow();expect(()=>validateLayerData({...load('fish.bay'),records:[record(2020,1),record(2020,2)]})).toThrow()});
 it('面积加权汇总与缺失格校验',()=>{const cells=Array.from({length:144},(_,i)=>({cellId:`r${String(Math.floor(i/12)).padStart(2,'0')}c${String(i%12).padStart(2,'0')}`,value:i<2?i:null,validAreaM2:i===0?100:i===1?300:0}));const d={...load('forest.slope'),boundary:{source:'test',version:'test',sha256:'test',crs:'EPSG:6933'},records:[{year:2020,value:.75,unit:'ratio',region:'陕西省延安市',source:'测试专用演示数据',cells}]};expect(validateLayerData(d).records[0].value).toBe(.75);expect(()=>validateLayerData({...d,records:[{...d.records[0],value:.5}]})).toThrow()});
 it('网络失败返回明确缺口，演示包不进正式入口',async()=>{vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));expect((await loadLayerData(LAYERS[0])).status).toBe('missing');vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({...load('fish.bay'),status:'demo'})}));expect((await loadLayerData(LAYERS[0])).gaps[0]).toContain('演示')});
 it('公报空气图表依然使用 μg/m³ 和真实原值',()=>{vi.stubGlobal('window',{matchMedia:()=>({matches:true})});const air=load('air.qingdao').comparison!;const o=buildChartOption(air,2023) as any;expect(o.yAxis.name).toBe('μg/m³');expect(o.series[0].data).toContainEqual([2023,29]);expect(air.records[2].value).toBe(29)});
 it('CSV 包含来源年、换算依据和原值，无年份填补',()=>{const csv=layerCsv(load('fish.bay'));expect(csv.split('\r\n')).toHaveLength(7);expect(csv).toContain('换算');expect(csv).toContain('"1.2"');expect(csv).not.toContain('"2000"')});
 it('CSV 转义逗号引号，阻止公式注入',()=>{const d={...load('fish.bay'),records:[{...load('fish.bay').records[0],source:'=1+1',method:'a,"b"'}]};expect(layerCsv(d)).toContain('"\'=1+1"');expect(layerCsv(d)).toContain('"a,""b"""')});
 it('CSV 数值字段保留原始负数，不添加文本前缀',()=>{const d={...load('fish.bay'),records:[{...load('fish.bay').records[0],value:-1}]};expect(layerCsv(d)).toContain('"-1"');expect(layerCsv(d)).not.toContain('"\'-1"')});
 it('模型交接清单包含两套 144 格，缺模型仍可验证',()=>{const m=JSON.parse(readFileSync('public/assets/island/manifest.example.json','utf8'));expect(validateManifest(m).grids.forest).toHaveLength(144);expect(m.status).toBe('waiting');m.grids.forest[1].cellId='r00c00';expect(()=>validateManifest(m)).toThrow()});
 it('拒绝出目录路径与水面以上鱼群',()=>{const m=JSON.parse(readFileSync('public/assets/island/manifest.json','utf8'));m.assets.fish='../secret.glb';expect(()=>validateManifest(m)).toThrow();m.assets.fish='fish.glb';m.fish.max[1]=4;expect(()=>validateManifest(m)).toThrow()});
});

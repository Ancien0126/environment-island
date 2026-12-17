import type { LayerConfig } from './types';
export const ISLAND_SCALE = 1.5;
export const ISLAND_WIDTH = 76;
export const ISLAND_LENGTH = 58;
export const GUIDE_SPAWN: [number, number] = [-31,14];
export const COTTAGES=[
 [-6,14,-.32,1.12],[5,13,-.18,.91],[-5,30,.4,.84],[5,32,-.1,.9],
 [-38,14,-.13,.68],[-49,-26,.38,.76],[32,-14,.26,.85]
];
export const GROUNDWATER_CUTAWAY={left:-27,right:-15,back:46,lip:51,front:66};
export const GUIDE_STOPS: Record<string,[number,number]> = {
 'fish.bay':[-31,8], 'forest.slope':[-21,-15], 'agri.terrace':[35,-1],
 'air.qingdao':[41,-29], 'agri.erosion':[-47,-32], 'agri.cereal':[18,29],
 'agri.fertilizer':[44,24], 'agri.well':[-21,47], 'agri.film':[31,33], 'agri.replenishment':[-43,27],
};
export const YEAR_MIN = 2000, YEAR_MAX = 2025;
export const PLAY_INTERVAL_MS = 850;
export const RANDOM_SEED = 20261207;
export const ASSET_BASE = '/assets/island/';
// Stable ranges: never rescale to the loaded series' extrema.
export const LIMITS = { fish: 60, treePerCell: 8, terracePerCell: 4 };
// PM2.5 μg/m³ -> rendering strength, art-control points only, not a scientific visibility model.
export const AIR_POINTS: [number, number][] = [[0,0],[15,.03],[25,.10],[35,.25],[50,.45],[75,.65]];
export const LAYERS: LayerConfig[] = [
 {id:'fish.bay',name:'江湾鱼群',region:'长江干流',icon:'fish',kind:'fish',file:'fish.bay.json',defaultVisible:true,range:[0,3]},
 {id:'forest.slope',name:'山坡林地',region:'陕西 · 延安',icon:'tree',kind:'forest',file:'forest.slope.json',defaultVisible:true,range:[0,1]},
 {id:'agri.terrace',name:'坡地梯田',region:'甘肃 · 庄浪',icon:'terrace',kind:'terrace',file:'agri.terrace.json',defaultVisible:true,range:[0,1]},
 {id:'air.qingdao',name:'空气灰霾',region:'山东 · 青岛',icon:'air',kind:'air',file:'air.qingdao.json',defaultVisible:true},
];
export const EXTENSIONS: (import('./types').IslandManifest['hotspots'][number] & {file:string})[] = [
 {id:'agri.erosion',label:'水土保持',position:[-50,11,-35],file:'agri_china_soil_erosion_annual'},
 {id:'agri.cereal',label:'谷物产量',position:[19,10,23],file:'agri_cereal'},
 {id:'agri.fertilizer',label:'化肥用量',position:[39,8,23],file:'agri_fertilizer'},
 {id:'agri.well',label:'华北地下水变化',position:[-21,4,49],file:'agri_north_china_groundwater_monthly'},
 {id:'agri.film',label:'农膜残留',position:[31,7,23],file:'agri_china_mulch_residue_samples'},
 {id:'agri.replenishment',label:'生态补水',position:[-47,3,28],file:'agri_shijiazhuang_replenishment_monthly'},
];

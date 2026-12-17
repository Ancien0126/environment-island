import { YEAR_MIN,YEAR_MAX,PLAY_INTERVAL_MS,LAYERS } from './config';
import { resolveYear,mapToVisual } from './data';
import type { LayerId,LayerData,VisualState } from './types';
export class IslandStore {
 year=YEAR_MIN; playing=false;
 visible=new Map<LayerId,boolean>(LAYERS.map(c=>[c.id,c.defaultVisible]));
 data=new Map<LayerId,LayerData>();
 private listeners=new Set<()=>void>(); private timer: ReturnType<typeof setInterval>|null=null;
 subscribe(fn:()=>void){this.listeners.add(fn);return ()=>this.listeners.delete(fn)}
 notify(){this.listeners.forEach(fn=>fn())}
 setYear(year:number):void {
  if(!Number.isInteger(year)||year<YEAR_MIN||year>YEAR_MAX) throw new Error('年份必须位于 2000–2025');
  this.year=year;
  if(year===YEAR_MAX)this.pause(false);
  this.notify();
 }
 setLayerVisible(id:LayerId,visible:boolean):void {
  if(!this.visible.has(id)) throw new Error(`未知图层 ${id}`);
  this.visible.set(id,visible);this.notify();
 }
 play(intervalMs=PLAY_INTERVAL_MS):void {
  if(this.playing)return;
  if(this.year===YEAR_MAX)this.year=YEAR_MIN;
  this.playing=true;
  this.timer=setInterval(()=>this.setYear(Math.min(YEAR_MAX,this.year+1)),intervalMs);this.notify();
 }
 pause(notify=true):void {if(this.timer)clearInterval(this.timer);this.timer=null;this.playing=false;if(notify)this.notify()}
 visualStates():VisualState[]{return LAYERS.map(c=>mapToVisual(c,resolveYear(this.data.get(c.id)?.records??[],this.year),this.visible.get(c.id)??false))}
 dispose(){this.pause(false);this.listeners.clear()}
}

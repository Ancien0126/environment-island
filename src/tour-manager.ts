import {ISLAND_SCALE} from './config';
import * as THREE from 'three';
import type { CameraAnimator } from './camera-animator';
import type { Vec3, LayerId } from './types';

/**
 * 导览站点
 */
export interface TourStop {
  id: LayerId | string;
  name: string;
  description: string;
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  duration: number; // 停留时长（毫秒）
}

/**
 * 自动导览管理器
 */
export class TourManager {
  private stops: TourStop[] = [];
  private currentIndex = 0;
  private isPlaying = false;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private onStopChange?: (stop: TourStop, index: number, total: number) => void;
  private onTourEnd?: () => void;

  private foxPoint = new THREE.Vector3();
  private stationPoint = new THREE.Vector3();
  private engaged = false;

  constructor(private animator: CameraAnimator, private foxWorldPosition?: (target: THREE.Vector3) => THREE.Vector3 | null) {
    this.initializeDefaultTour();
  }

  /**
   * 初始化默认导览路线
   */
  private initializeDefaultTour(): void {
    this.stops = [
      {
        id: 'overview',
        name: '全景鸟瞰',
        description: '从空中俯瞰整座环境监测岛，这里集成了多个生态观测区域',
        cameraPosition: [0, 195, 150],
        cameraTarget: [0, 0, 0],
        duration: 4000,
      },
      {
        id: 'fish.bay',
        name: '江湾鱼群',
        description: '长江干流监测点位，观察水生态变化',
        cameraPosition: [-56, 28, 30],
        cameraTarget: [-47, 1, 4],
        duration: 5000,
      },
      {
        id: 'forest.slope',
        name: '延安林地',
        description: '陕西延安的林地覆盖情况，见证绿色发展',
        cameraPosition: [4, 52, 12],
        cameraTarget: [-18, 15, -25],
        duration: 5000,
      },
      {
        id: 'agri.terrace',
        name: '庄浪梯田',
        description: '甘肃庄浪的梯田农业，水土保持的典范',
        cameraPosition: [36, 43, 37],
        cameraTarget: [48, 6, 1],
        duration: 5000,
      },
      {
        id: 'air.qingdao',
        name: '空气质量',
        description: '青岛地区的大气环境监测',
        cameraPosition: [35, 58, 6],
        cameraTarget: [45, 17, -31],
        duration: 4000,
      },
      {
        id: 'finale',
        name: '时空回顾',
        description: '回到起点，继续探索更多环境数据',
        cameraPosition: [-50, 89, 174],
        cameraTarget: [0, 3, 0],
        duration: 3000,
      },
    ];
  }

  /**
   * 开始导览
   */
  start(): void {
    if (this.isPlaying) {
      return;
    }

    this.isPlaying = true;
    this.currentIndex = 0;
    this.playCurrentStop();
  }

  /**
   * 暂停导览
   */
  pause(): void {
    this.isPlaying = false;
    this.engaged = false;
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    this.animator.stop();
  }

  /**
   * 继续导览
   */
  resume(): void {
    if (!this.isPlaying && this.currentIndex < this.stops.length) {
      this.isPlaying = true;
      this.playCurrentStop();
    }
  }

  /**
   * 停止导览
   */
  stop(): void {
    this.pause();
    this.currentIndex = 0;
    this.onTourEnd?.();
  }

  /**
   * 跳到指定站点
   */
  goToStop(index: number): void {
    if (index >= 0 && index < this.stops.length) {
      this.currentIndex = index;
      this.playCurrentStop();
    }
  }

  /**
   * 下一站
   */
  next(): void {
    if (this.currentIndex < this.stops.length - 1) {
      this.currentIndex++;
      this.playCurrentStop();
    } else {
      this.stop();
    }
  }

  /**
   * 上一站
   */
  previous(): void {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.playCurrentStop();
    }
  }

  /**
   * 播放当前站点
   */
  private playCurrentStop(): void {
    if (this.currentIndex >= this.stops.length) {
      this.stop();
      return;
    }

    const stop = this.stops[this.currentIndex];
    this.engaged = true;
    if(this.stopTimer !== null){
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    // 通知站点变化
    this.onStopChange?.(stop, this.currentIndex, this.stops.length);

    // 相机飞向目标位置
    this.flyToStop(stop, 1500, () => {
      // 到达后停留指定时长
      if (this.isPlaying) {
        this.stopTimer = setTimeout(() => {
          this.stopTimer = null;
          if (this.isPlaying) {
            this.next();
          }
        }, stop.duration);
      }
    });
  }

  private flyToStop(stop: TourStop, duration: number, onComplete?: () => void): void {
    const position = new THREE.Vector3(...stop.cameraPosition).multiplyScalar(ISLAND_SCALE);
    const target = this.stationPoint.fromArray(stop.cameraTarget).multiplyScalar(ISLAND_SCALE).clone();
    const fox = this.foxWorldPosition?.(this.foxPoint);
    if (fox) this.animator.framePoints(position, target, [fox, this.stationPoint]);
    this.animator.flyTo(position, target, duration, onComplete);
  }

  update(): void {
    if (!this.engaged || this.animator.animating) return;
    const fox = this.foxWorldPosition?.(this.foxPoint);
    if (fox && (!this.animator.containsPoint(fox) || !this.animator.containsPoint(this.stationPoint))) {
      this.flyToStop(this.stops[this.currentIndex], 450);
    }
  }

  /**
   * 设置站点变化回调
   */
  onStop(callback: (stop: TourStop, index: number, total: number) => void): void {
    this.onStopChange = callback;
  }

  /**
   * 设置导览结束回调
   */
  onEnd(callback: () => void): void {
    this.onTourEnd = callback;
  }

  /**
   * 获取当前站点
   */
  getCurrentStop(): TourStop | null {
    return this.stops[this.currentIndex] ?? null;
  }

  /**
   * 获取所有站点
   */
  getStops(): TourStop[] {
    return [...this.stops];
  }

  /**
   * 是否正在播放
   */
  get playing(): boolean {
    return this.isPlaying;
  }

  /**
   * 当前进度
   */
  get progress(): { current: number; total: number } {
    return {
      current: this.currentIndex + 1,
      total: this.stops.length,
    };
  }

  /**
   * 清理资源
   */
  dispose(): void {
    this.stop();
  }
}

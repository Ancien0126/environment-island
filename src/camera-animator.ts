import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * 相机动画管理器
 * 负责平滑的相机过渡动画
 */
export class CameraAnimator {
  private isAnimating = false;
  private animationId: number | null = null;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private controls: OrbitControls | null
  ) {}

  framePoints(position: THREE.Vector3, target: THREE.Vector3, points: THREE.Vector3[]): void {
    const backwards = position.clone().sub(target).normalize();
    const distance = position.distanceTo(target);
    target.add(points[0]).multiplyScalar(.5);
    const right = new THREE.Vector3().crossVectors(this.camera.up, backwards).normalize();
    const up = new THREE.Vector3().crossVectors(backwards, right);
    const tanY = Math.tan(THREE.MathUtils.degToRad(this.camera.getEffectiveFOV() / 2));
    const bounds = new THREE.Vector3();
    let required = distance;
    for (const point of points) {
      bounds.subVectors(point, target);
      const x = (Math.abs(bounds.dot(right)) + 9) / (tanY * this.camera.aspect * .78);
      const y = (Math.abs(bounds.dot(up)) + 9) / (tanY * .72);
      required = Math.max(required, bounds.dot(backwards) + Math.max(x, y));
    }
    position.copy(target).addScaledVector(backwards, required);
  }

  containsPoint(point: THREE.Vector3): boolean {
    this.camera.updateMatrixWorld();
    const projected = point.clone().project(this.camera);
    return Math.abs(projected.x) < .82 && Math.abs(projected.y) < .77 && Math.abs(projected.z) < 1;
  }

  /**
   * 飞向目标位置（平滑动画）
   */
  flyTo(
    targetPosition: THREE.Vector3,
    targetLookAt: THREE.Vector3,
    duration: number = 1500,
    onComplete?: () => void
  ): void {
    // 如果正在动画，先停止
    if (this.isAnimating) {
      this.stop();
    }

    this.isAnimating = true;

    // 记录起始状态
    const startPosition = this.camera.position.clone();
    const startTarget = this.controls?.target.clone() ?? new THREE.Vector3();

    const startTime = performance.now();

    const animate = (currentTime: number) => {
      if (!this.isAnimating) {
        return;
      }

      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // 使用 ease-in-out 缓动函数
      const eased = this.easeInOutCubic(progress);

      // 插值位置
      this.camera.position.lerpVectors(startPosition, targetPosition, eased);

      // 插值目标点
      if (this.controls) {
        this.controls.target.lerpVectors(startTarget, targetLookAt, eased);
        this.controls.update();
      }

      if (progress < 1) {
        this.animationId = requestAnimationFrame(animate);
      } else {
        this.isAnimating = false;
        this.animationId = null;
        onComplete?.();
      }
    };

    this.animationId = requestAnimationFrame(animate);
  }

  /**
   * 聚焦到某个热点
   */
  focusOnHotspot(
    hotspotPosition: THREE.Vector3,
    distance: number = 30,
    elevation: number = 20,
    duration: number = 1500,
    onComplete?: () => void
  ): void {
    // 计算相机位置（在热点周围）
    const direction = new THREE.Vector3(1, 0.5, 1).normalize();
    const cameraPosition = hotspotPosition.clone().add(
      direction.multiplyScalar(distance)
    );
    cameraPosition.y += elevation;

    this.flyTo(cameraPosition, hotspotPosition, duration, onComplete);
  }

  /**
   * 鸟瞰视角
   */
  birdEyeView(
    center: THREE.Vector3 = new THREE.Vector3(0, 0, 0),
    height: number = 100,
    duration: number = 1500,
    onComplete?: () => void
  ): void {
    const cameraPosition = center.clone();
    cameraPosition.y += height;

    this.flyTo(cameraPosition, center, duration, onComplete);
  }

  /**
   * 环绕动画
   */
  orbit(
    center: THREE.Vector3,
    radius: number = 50,
    duration: number = 10000,
    onUpdate?: () => void
  ): void {
    if (this.isAnimating) {
      this.stop();
    }

    this.isAnimating = true;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      if (!this.isAnimating) {
        return;
      }

      const elapsed = currentTime - startTime;
      const angle = (elapsed / duration) * Math.PI * 2;

      const x = center.x + Math.cos(angle) * radius;
      const z = center.z + Math.sin(angle) * radius;
      const y = center.y + 30;

      this.camera.position.set(x, y, z);

      if (this.controls) {
        this.controls.target.copy(center);
        this.controls.update();
      }

      onUpdate?.();

      if (elapsed < duration) {
        this.animationId = requestAnimationFrame(animate);
      } else {
        this.isAnimating = false;
        this.animationId = null;
      }
    };

    this.animationId = requestAnimationFrame(animate);
  }

  /**
   * 停止当前动画
   */
  stop(): void {
    this.isAnimating = false;
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * 是否正在动画
   */
  get animating(): boolean {
    return this.isAnimating;
  }

  /**
   * Ease-in-out cubic 缓动函数
   */
  private easeInOutCubic(t: number): number {
    return t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  /**
   * 清理资源
   */
  dispose(): void {
    this.stop();
  }
}

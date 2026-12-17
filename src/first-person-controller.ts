import * as THREE from 'three';

/**
 * 第一人称控制器
 * 提供 WASD 移动和鼠标拖动视角控制
 */
export class FirstPersonController {
  private velocity = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private moveForward = false;
  private moveBackward = false;
  private moveLeft = false;
  private moveRight = false;
  private canJump = false;
  private prevTime = performance.now();
  private isActive = false;

  // 视角控制
  private readonly domElement: HTMLElement;
  private isDragging = false;
  private previousMousePosition = { x: 0, y: 0 };
  private rotation = { yaw: 0, pitch: 0 }; // 水平和垂直旋转角度

  // 地形检测
  private raycaster = new THREE.Raycaster();
  private scene: THREE.Scene | null = null;
  private readonly eyeHeight = 1.6; // 相机高度（眼睛到脚的距离）

  // 移动参数
  private readonly moveSpeed = 15.0;
  private readonly jumpHeight = 10.0;
  private readonly gravity = 30.0;
  private readonly groundLevel = 5.0; // 默认地面高度（无地形检测时）
  private readonly mouseSensitivity = 0.002; // 鼠标灵敏度

  // 边界限制
  private bounds = {
    minX: -50,
    maxX: 50,
    minZ: -50,
    maxZ: 50,
  };

  constructor(
    private camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    scene?: THREE.Scene
  ) {
    this.domElement = domElement;
    this.scene = scene || null;

    // 监听键盘事件
    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);

    // 监听鼠标事件（拖动视角）
    this.domElement.addEventListener('mousedown', this.onMouseDown);
    this.domElement.addEventListener('mousemove', this.onMouseMove);
    this.domElement.addEventListener('mouseup', this.onMouseUp);
    this.domElement.addEventListener('mouseleave', this.onMouseUp);
  }

  /**
   * 启用第一人称模式
   */
  enable(): void {
    this.isActive = true;
    this.domElement.style.cursor = 'grab';
    // 保存当前相机的旋转角度
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.rotation.yaw = euler.y;
    this.rotation.pitch = euler.x;
  }

  /**
   * 禁用第一人称模式
   */
  disable(): void {
    this.isActive = false;
    this.isDragging = false;
    this.domElement.style.cursor = '';
  }

  /**
   * 设置场景（用于地形检测）
   */
  setScene(scene: THREE.Scene): void {
    this.scene = scene;
  }

  /**
   * 设置边界
   */
  setBounds(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  /**
   * 检测当前位置的地面高度
   */
  private getGroundHeight(): number {
    if (!this.scene) {
      return this.groundLevel;
    }

    // 从相机位置向下发射射线
    const origin = this.camera.position.clone();
    origin.y = 100; // 从足够高的位置开始
    const direction = new THREE.Vector3(0, -1, 0);

    this.raycaster.set(origin, direction);
    this.raycaster.far = 200;

    // 获取所有可碰撞的物体
    const intersects = this.raycaster.intersectObjects(this.scene.children, true);

    if (intersects.length > 0) {
      // 找到最近的地面
      for (const intersect of intersects) {
        const obj = intersect.object;
        // 过滤掉不应该作为地面的物体（如透明物体、粒子等）
        if (obj.visible && obj instanceof THREE.Mesh) {
          return intersect.point.y + this.eyeHeight;
        }
      }
    }

    return this.groundLevel;
  }

  /**
   * 更新（每帧调用）
   */
  update(): void {
    if (!this.isActive) {
      return;
    }

    const time = performance.now();
    const delta = (time - this.prevTime) / 1000;

    // 应用重力
    this.velocity.y -= this.gravity * delta;

    // 计算移动方向（基于相机的朝向）
    this.direction.set(0, 0, 0);

    const forward = new THREE.Vector3(0, 0, -1);
    const right = new THREE.Vector3(1, 0, 0);

    // 应用yaw旋转（只在水平面上旋转，不考虑pitch）
    forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.rotation.yaw);
    right.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.rotation.yaw);

    // 计算移动向量
    if (this.moveForward) {
      this.direction.add(forward);
    }
    if (this.moveBackward) {
      this.direction.sub(forward);
    }
    if (this.moveRight) {
      this.direction.add(right);
    }
    if (this.moveLeft) {
      this.direction.sub(right);
    }

    if (this.direction.lengthSq() > 0) {
      this.direction.normalize();
      this.velocity.x = this.direction.x * this.moveSpeed;
      this.velocity.z = this.direction.z * this.moveSpeed;
    } else {
      // 阻尼
      this.velocity.x *= 0.9;
      this.velocity.z *= 0.9;
    }

    // 应用水平移动
    this.camera.position.x += this.velocity.x * delta;
    this.camera.position.z += this.velocity.z * delta;

    // 应用垂直移动（跳跃/下落）
    this.camera.position.y += this.velocity.y * delta;

    // 获取当前位置的地面高度
    const groundHeight = this.getGroundHeight();

    // 地面碰撞检测 - 贴合地形
    if (this.camera.position.y <= groundHeight) {
      this.velocity.y = 0;
      this.camera.position.y = groundHeight;
      this.canJump = true;
    } else {
      // 在空中不能跳跃
      this.canJump = false;
    }

    // 边界限制
    this.camera.position.x = Math.max(
      this.bounds.minX,
      Math.min(this.bounds.maxX, this.camera.position.x)
    );
    this.camera.position.z = Math.max(
      this.bounds.minZ,
      Math.min(this.bounds.maxZ, this.camera.position.z)
    );

    // 更新相机旋转
    this.updateCameraRotation();

    this.prevTime = time;
  }

  /**
   * 更新相机旋转
   */
  private updateCameraRotation(): void {
    // 限制pitch角度（避免翻转）
    this.rotation.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.rotation.pitch));

    // 应用旋转
    const euler = new THREE.Euler(this.rotation.pitch, this.rotation.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  /**
   * 是否处于激活状态
   */
  get active(): boolean {
    return this.isActive;
  }

  /**
   * 鼠标按下事件
   */
  private onMouseDown = (event: MouseEvent): void => {
    if (!this.isActive || event.button !== 0) return; // 只响应左键
    this.isDragging = true;
    this.previousMousePosition = { x: event.clientX, y: event.clientY };
    this.domElement.style.cursor = 'grabbing';
  };

  /**
   * 鼠标移动事件
   */
  private onMouseMove = (event: MouseEvent): void => {
    if (!this.isDragging) return;

    const deltaX = event.clientX - this.previousMousePosition.x;
    const deltaY = event.clientY - this.previousMousePosition.y;

    this.rotation.yaw -= deltaX * this.mouseSensitivity;
    this.rotation.pitch -= deltaY * this.mouseSensitivity;

    this.previousMousePosition = { x: event.clientX, y: event.clientY };
  };

  /**
   * 鼠标抬起事件
   */
  private onMouseUp = (): void => {
    this.isDragging = false;
    if (this.isActive) {
      this.domElement.style.cursor = 'grab';
    } else {
      this.domElement.style.cursor = '';
    }
  };

  /**
   * 键盘按下事件
   */
  private onKeyDown = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.moveForward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.moveBackward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.moveLeft = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.moveRight = true;
        break;
      case 'Space':
        if (this.canJump) {
          this.velocity.y = this.jumpHeight;
          this.canJump = false;
        }
        break;
    }
  };

  /**
   * 键盘抬起事件
   */
  private onKeyUp = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.moveForward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.moveBackward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.moveLeft = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.moveRight = false;
        break;
    }
  };

  /**
   * 清理资源
   */
  dispose(): void {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.domElement.removeEventListener('mousemove', this.onMouseMove);
    this.domElement.removeEventListener('mouseup', this.onMouseUp);
    this.domElement.removeEventListener('mouseleave', this.onMouseUp);
  }
}

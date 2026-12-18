import * as THREE from 'three';

export class BaseScene {
  constructor(context = {}) {
    this.context = context;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 220);
    this._disposed = false;
    this._timers = new Set();
  }

  _schedule(fn, delayMs) {
    const id = window.setTimeout(() => {
      this._timers.delete(id);
      if (!this._disposed) fn();
    }, delayMs);
    this._timers.add(id);
    return id;
  }

  async init() {}

  async enter() {}

  update() {}

  resize(width, height) {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    // Mở rộng FOV nhẹ trên màn hình portrait hẹp để ôm trọn quả cầu tuyết
    this.camera.fov = aspect < 0.72 ? 50 : 44;
    this.camera.updateProjectionMatrix();
  }

  onQualityChange() {}

  async exit() {}

  dispose() {
    this._disposed = true;
    this._timers.forEach((id) => window.clearTimeout(id));
    this._timers.clear();
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}

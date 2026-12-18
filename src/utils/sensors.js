import { clamp, damp } from './math.js';

/**
 * Quản lý cảm biến: Gyroscope (parallax), Accelerometer (lắc bão tuyết),
 * Microphone (nhịp thở thổi sáng cực quang) & fallback cảm ứng/chuột.
 */
export class SensorManager {
  constructor() {
    this.motionEnabled = false;
    this.micEnabled = false;

    this.baseBeta = null;
    this.baseGamma = null;

    this.targetGyroX = 0;
    this.targetGyroY = 0;
    this.targetPointerX = 0;
    this.targetPointerY = 0;

    this.parallaxX = 0;
    this.parallaxY = 0;

    // Shake detection
    this.lastAccel = null;
    this.lastShakeTime = 0;
    this.shakeListeners = new Set();

    // Drag tracking (để phân biệt tap đèn lồng vs vuốt xoay)
    this.pointerTarget = null;
    this.isPointerDown = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerDragDistance = 0;

    // Microphone breath analyser
    this.micStream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.freqData = null;
    this.breathLevel = 0;

    this._onOrientation = this._onOrientation.bind(this);
    this._onDeviceMotion = this._onDeviceMotion.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  onShake(callback) {
    this.shakeListeners.add(callback);
    return () => this.shakeListeners.delete(callback);
  }

  async requestMotionPermissions() {
    let orientationOk = false;
    let motionOk = false;

    try {
      if (
        typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function'
      ) {
        const res = await DeviceOrientationEvent.requestPermission();
        orientationOk = res === 'granted';
      } else if (typeof DeviceOrientationEvent !== 'undefined') {
        orientationOk = true;
      }
    } catch {
      orientationOk = false;
    }

    try {
      if (
        typeof DeviceMotionEvent !== 'undefined' &&
        typeof DeviceMotionEvent.requestPermission === 'function'
      ) {
        const res = await DeviceMotionEvent.requestPermission();
        motionOk = res === 'granted';
      } else if (typeof DeviceMotionEvent !== 'undefined') {
        motionOk = true;
      }
    } catch {
      motionOk = false;
    }

    if (orientationOk) {
      window.addEventListener('deviceorientation', this._onOrientation, { passive: true });
    }
    if (motionOk) {
      window.addEventListener('devicemotion', this._onDeviceMotion, { passive: true });
    }

    this.motionEnabled = orientationOk || motionOk;
    return { orientationOk, motionOk };
  }

  async requestMicPermission() {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.micEnabled = false;
      return false;
    }

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) {
        this.micEnabled = false;
        return false;
      }

      this.audioCtx = new AudioContextCtor();
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaStreamSource(this.micStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      source.connect(this.analyser);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.micEnabled = true;
      return true;
    } catch {
      this.micEnabled = false;
      return false;
    }
  }

  attachPointerTarget(element) {
    this.detachPointerTarget();
    this.pointerTarget = element;
    if (!element) return;
    element.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerup', this._onPointerUp, { passive: true });
    window.addEventListener('pointercancel', this._onPointerUp, { passive: true });
  }

  detachPointerTarget() {
    if (this.pointerTarget) {
      this.pointerTarget.removeEventListener('pointerdown', this._onPointerDown);
    }
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.pointerTarget = null;
  }

  _onPointerDown(e) {
    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.pointerDragDistance = 0;
  }

  _onPointerMove(e) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    if (this.isPointerDown) {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      this.pointerDragDistance = Math.max(this.pointerDragDistance, Math.hypot(dx, dy));
      this.targetPointerX = clamp(this.targetPointerX + (e.movementX || dx * 0.04) * 0.0055, -1, 1);
      this.targetPointerY = clamp(this.targetPointerY + (e.movementY || dy * 0.04) * 0.0045, -1, 1);
    } else if (e.pointerType === 'mouse') {
      const nx = (e.clientX / w) * 2 - 1;
      const ny = (e.clientY / h) * 2 - 1;
      this.targetPointerX = clamp(nx * 0.65, -1, 1);
      this.targetPointerY = clamp(ny * 0.45, -1, 1);
    }
  }

  _onPointerUp() {
    this.isPointerDown = false;
  }

  wasDragGesture() {
    return this.pointerDragDistance > 14;
  }

  _onOrientation(event) {
    if (event.beta == null || event.gamma == null) return;

    if (this.baseBeta === null || this.baseGamma === null) {
      this.baseBeta = event.beta;
      this.baseGamma = event.gamma;
    }

    const dGamma = clamp((event.gamma - this.baseGamma) / 28, -1, 1);
    const dBeta = clamp((event.beta - this.baseBeta) / 24, -1, 1);

    this.targetGyroX = dGamma;
    this.targetGyroY = dBeta;
  }

  _onDeviceMotion(event) {
    const acc = event.acceleration || event.accelerationIncludingGravity;
    if (!acc) return;

    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;

    if (this.lastAccel) {
      const dx = x - this.lastAccel.x;
      const dy = y - this.lastAccel.y;
      const dz = z - this.lastAccel.z;
      const delta = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const now = performance.now();

      // Ngưỡng lắc tay tự nhiên, cooldown 1.8 giây
      if (delta > 18.5 && now - this.lastShakeTime > 1800) {
        this.lastShakeTime = now;
        this.shakeListeners.forEach((cb) => {
          try {
            cb(delta);
          } catch {
            // Bỏ qua lỗi callback bên ngoài
          }
        });
      }
    }

    this.lastAccel = { x, y, z };
  }

  update(dt) {
    const combinedX = clamp(this.targetGyroX * 0.85 + this.targetPointerX * 0.75, -1, 1);
    const combinedY = clamp(this.targetGyroY * 0.8 + this.targetPointerY * 0.65, -1, 1);

    this.parallaxX = damp(this.parallaxX, combinedX, 5.2, dt);
    this.parallaxY = damp(this.parallaxY, combinedY, 5.2, dt);

    if (!this.isPointerDown) {
      this.targetPointerX = damp(this.targetPointerX, 0, 1.4, dt);
      this.targetPointerY = damp(this.targetPointerY, 0, 1.4, dt);
    }

    if (this.micEnabled && this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      const bins = Math.min(28, this.freqData.length);
      for (let i = 1; i < bins; i += 1) {
        sum += this.freqData[i];
      }
      const avg = sum / Math.max(1, bins - 1) / 255;
      const gated = clamp((avg - 0.06) * 2.4, 0, 1);
      this.breathLevel = damp(this.breathLevel, gated, 6.0, dt);
    } else {
      this.breathLevel = damp(this.breathLevel, 0, 4.0, dt);
    }
  }

  getParallax() {
    return {
      x: this.parallaxX,
      y: this.parallaxY
    };
  }

  getBreathLevel() {
    return this.breathLevel;
  }

  dispose() {
    window.removeEventListener('deviceorientation', this._onOrientation);
    window.removeEventListener('devicemotion', this._onDeviceMotion);
    this.detachPointerTarget();
    this.shakeListeners.clear();

    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}

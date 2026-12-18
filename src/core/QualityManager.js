const QUALITY_PRESETS = {
  high: {
    tier: 'high',
    label: 'Rất nét',
    maxPixelRatio: 2.0,
    bloomEnabled: true,
    bloomStrength: 0.42,
    bloomRadius: 0.48,
    bloomThreshold: 0.72,
    dofStrength: 0.65,
    sharpness: 0.30,
    grainAmount: 0.02,
    snowInteriorCount: 650,
    snowMidCount: 450,
    snowForegroundCount: 110,
    fogLayers: 5,
    auroraQuality: 1.0
  },
  medium: {
    tier: 'medium',
    label: 'Cân bằng',
    maxPixelRatio: 1.5,
    bloomEnabled: true,
    bloomStrength: 0.34,
    bloomRadius: 0.4,
    bloomThreshold: 0.76,
    dofStrength: 0.32,
    sharpness: 0.16,
    grainAmount: 0.014,
    snowInteriorCount: 420,
    snowMidCount: 280,
    snowForegroundCount: 65,
    fogLayers: 3,
    auroraQuality: 0.65
  },
  low: {
    tier: 'low',
    label: 'Mượt pin',
    maxPixelRatio: 1.15,
    bloomEnabled: false,
    bloomStrength: 0.0,
    bloomRadius: 0.0,
    bloomThreshold: 1.0,
    dofStrength: 0.0,
    sharpness: 0.0,
    grainAmount: 0.008,
    snowInteriorCount: 240,
    snowMidCount: 150,
    snowForegroundCount: 30,
    fogLayers: 2,
    auroraQuality: 0.3
  }
};

/**
 * Tự động điều chỉnh chất lượng đồ họa theo FPS thực tế (mục tiêu 60fps, pixelRatio <= 2)
 */
export class QualityManager {
  constructor() {
    this.tierOrder = ['low', 'medium', 'high'];
    this.reducedEffects =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.currentTier = this.reducedEffects ? 'low' : this._detectInitialTier();
    this.listeners = new Set();

    this.emaFps = 60;
    this.bucketTime = 0;
    this.bucketFrames = 0;
    this.lowStreak = 0;
    this.highStreak = 0;
    this.lastChangeAt = 0;
  }

  setReducedEffects(enabled) {
    this.reducedEffects = Boolean(enabled);
    if (this.reducedEffects) {
      this._setTier('low');
    } else {
      this._setTier(this._detectInitialTier());
    }
  }

  isReducedEffects() {
    return this.reducedEffects;
  }

  _detectInitialTier() {
    const mem = typeof navigator !== 'undefined' ? navigator.deviceMemory || 4 : 4;
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    if (mem <= 2 || cores <= 2) return 'medium';
    return 'high';
  }

  getTier() {
    return this.currentTier;
  }

  getSettings() {
    return QUALITY_PRESETS[this.currentTier];
  }

  getFps() {
    return Math.round(this.emaFps);
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  _setTier(nextTier) {
    if (nextTier === this.currentTier || !QUALITY_PRESETS[nextTier]) return;
    this.currentTier = nextTier;
    this.lowStreak = 0;
    this.highStreak = 0;
    this.lastChangeAt = performance.now();
    const settings = this.getSettings();
    this.listeners.forEach((fn) => {
      try {
        fn(settings, nextTier);
      } catch {
        // Bỏ qua lỗi listener
      }
    });
  }

  tick(dt) {
    if (this.reducedEffects) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (dt <= 0 || dt > 0.14) return;

    this.bucketTime += dt;
    this.bucketFrames += 1;

    if (this.bucketTime < 1.25) return;

    const bucketFps = this.bucketFrames / this.bucketTime;
    this.emaFps = this.emaFps * 0.6 + bucketFps * 0.4;
    this.bucketTime = 0;
    this.bucketFrames = 0;

    const now = performance.now();
    if (now - this.lastChangeAt < 6500) return;

    const idx = this.tierOrder.indexOf(this.currentTier);
    if (this.emaFps < 46) {
      this.lowStreak += 1;
      this.highStreak = 0;
      if (this.lowStreak >= 2 && idx > 0) {
        this._setTier(this.tierOrder[idx - 1]);
      }
    } else if (this.emaFps > 56.5) {
      this.highStreak += 1;
      this.lowStreak = 0;
      if (this.highStreak >= 5 && idx < this.tierOrder.length - 1) {
        this._setTier(this.tierOrder[idx + 1]);
      }
    } else {
      this.lowStreak = 0;
      this.highStreak = 0;
    }
  }
}

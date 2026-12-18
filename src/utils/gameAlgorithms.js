import { clamp } from './math.js';

/**
 * 1. Trường gió xoáy 2D (Curl Noise Field) không phân kỳ:
 * Tạo xoáy gió mượt và biến thiên phi tuyến cả trục X lẫn trục Y.
 */
export class CurlWindField {
  constructor(seed = 1.7) {
    this.seed = seed;
  }

  _potential(x, y, t) {
    const s = this.seed;
    return (
      Math.sin(x * 3.1 + t * 1.2 + s) * Math.cos(y * 2.7 - t * 0.85) * 0.6 +
      Math.sin((x + y) * 5.2 - t * 1.7) * 0.4
    );
  }

  sample(x, y, t) {
    const eps = 0.04;
    const dPsiDy = (this._potential(x, y + eps, t) - this._potential(x, y - eps, t)) / (2 * eps);
    const dPsiDx = (this._potential(x + eps, y, t) - this._potential(x - eps, y, t)) / (2 * eps);
    return {
      vx: clamp(dPsiDy * 0.28, -1.35, 1.35),
      vy: clamp(-dPsiDx * 0.22, -1.1, 1.1)
    };
  }
}

/**
 * 2. Bộ sinh đường đua Ski đảm bảo 100% có lối qua (Reachability-Verified Corridor)
 * đồng thời tạo các đoạn slalom gắt & khe hẹp ở mức khó cao.
 */
export class SolvableTrackGenerator {
  constructor(laneCount = 5) {
    this.laneCount = laneCount;
    this.safeLane = Math.floor(laneCount / 2);
    this.rowIndex = 0;
  }

  nextRow({ bossActive = false, difficulty = 1 } = {}) {
    this.rowIndex += 1;
    // Bảo đảm làn an toàn chỉ dịch chuyển tối đa +-1 làn mỗi nhịp
    const delta = Math.random() < 0.35 ? 0 : Math.random() < 0.5 ? -1 : 1;
    this.safeLane = clamp(this.safeLane + delta, 0, this.laneCount - 1);

    const obstacleLanes = [];
    const maxObstacles = bossActive ? 3 : difficulty >= 2 ? 2 : 1;

    for (let l = 0; l < this.laneCount; l += 1) {
      if (l === this.safeLane) continue;
      if (obstacleLanes.length >= maxObstacles) break;
      // Đặt chướng ngại vật dày hơn quanh làn an toàn để tạo cảm giác lạng lách gắt
      const nearSafe = Math.abs(l - this.safeLane) === 1;
      const prob = bossActive ? (nearSafe ? 0.8 : 0.55) : nearSafe ? 0.55 : 0.38;
      if (Math.random() < prob) {
        obstacleLanes.push(l);
      }
    }

    // Luôn đặt ít nhất 1 vật cản để không có hàng trống hoàn toàn
    if (obstacleLanes.length === 0) {
      const alt = (this.safeLane + 2) % this.laneCount;
      obstacleLanes.push(alt);
    }

    return {
      safeLane: this.safeLane,
      obstacleLanes,
      giftLane: this.safeLane,
      isWaveAccent: this.rowIndex % 4 === 0
    };
  }
}

/**
 * 3. Bộ điều phối độ khó thích ứng & Aurora Fever (DifficultyDirector)
 */
export class DifficultyDirector {
  constructor() {
    this.streak = 0;
    this.mistakes = 0;
  }

  recordSuccess() {
    this.streak += 1;
  }

  recordMistake() {
    this.streak = 0;
    this.mistakes += 1;
  }

  getMultiplier() {
    if (this.streak >= 12) return 3;
    if (this.streak >= 6) return 2;
    return 1;
  }

  isFever() {
    return this.streak >= 6;
  }

  getSpeedScale() {
    return 1.0 + Math.min(0.24, this.streak * 0.015);
  }
}

/**
 * 4. Thư viện mẫu đạn toán học Danmaku cho Boss cuối (bông tuyết fractal, xoắn Fibonacci, hoa Lissajous)
 */
export const DanmakuPatterns = {
  emitSnowflakeFractal(cx, cy, baseAngle, speed, emitFn) {
    // 6 cánh tuyết chính + 6 nhánh tinh thể phụ
    for (let arm = 0; arm < 6; arm += 1) {
      const a = baseAngle + (arm * Math.PI * 2) / 6;
      emitFn(cx, cy, Math.cos(a) * speed, Math.sin(a) * speed, '#eef9ff', 1.08);
      for (const offset of [-0.16, 0.16]) {
        const subA = a + offset;
        emitFn(cx, cy, Math.cos(subA) * speed * 0.84, Math.sin(subA) * speed * 0.84, '#8ce0ff', 0.88);
      }
    }
  },

  emitFibonacciSpiral(cx, cy, baseAngle, speed, stepCount, emitFn) {
    const goldenAngle = 2.399963229728653;
    for (let i = 0; i < stepCount; i += 1) {
      const a = baseAngle + i * goldenAngle;
      const spd = speed * (0.78 + (i / stepCount) * 0.36);
      const col = i % 2 === 0 ? '#d8b4ff' : '#ffe6f8';
      emitFn(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd, col, 0.96);
    }
  },

  emitLissajousFlower(cx, cy, baseAngle, speed, emitFn) {
    const count = 20;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + baseAngle;
      const petal = 0.72 + 0.34 * Math.sin(5 * a - baseAngle * 2.0);
      const col = i % 2 === 0 ? '#7df2cc' : '#ffe29c';
      emitFn(cx, cy, Math.cos(a) * speed * petal, Math.sin(a) * speed * petal, col, 1.0);
    }
  },

  emitAimedCorridor(cx, cy, targetX, targetY, speed, emitFn) {
    // Bắn vòng cung hướng về người chơi nhưng chừa rãnh né rõ ràng ở chính giữa hoặc 2 bên
    const aimAngle = Math.atan2(targetY - cy, targetX - cx);
    for (let k = -4; k <= 4; k += 1) {
      if (k === 0) continue; // Chừa rãnh giữa để khích lệ phản xạ đứng tâm hoặc lách
      const a = aimAngle + k * 0.17;
      emitFn(cx, cy, Math.cos(a) * speed * 1.12, Math.sin(a) * speed * 1.12, '#ffe08e', 0.95);
    }
  }
};

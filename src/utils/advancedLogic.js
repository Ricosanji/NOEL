import { clamp } from './math.js';

/**
 * 1. Lưới sương giá không gian (Cellular Automata + Khuếch tán nhiệt 2D):
 * Sương đóng băng nhanh hơn từ rìa cửa sổ & các túi băng lạnh, đồng thời sinh ra
 * vết nứt băng di động ở Mức II–III và thưởng thời gian khi nối sao liên hoàn.
 */
export class SpatialFrostGrid {
  constructor(texW, texH, level = 1) {
    this.texW = texW;
    this.texH = texH;
    this.level = level;

    this.size = texW * texH;
    this.tempField = new Float32Array(this.size);
    this.edgeWeight = new Float32Array(this.size);

    for (let y = 0; y < texH; y += 1) {
      const ny = y / Math.max(1, texH - 1);
      const topChill = Math.pow(ny, 2.2) * 0.65;
      const borderY = 1.0 - Math.sin(ny * Math.PI);
      for (let x = 0; x < texW; x += 1) {
        const nx = x / Math.max(1, texW - 1);
        const borderX = 1.0 - Math.sin(nx * Math.PI);
        const pocket =
          0.5 + 0.5 * Math.sin(nx * 14.0 + Math.cos(ny * 11.0)) * Math.cos(ny * 12.0);
        const edge = Math.max(borderX, borderY);
        this.edgeWeight[y * texW + x] = clamp(0.75 + edge * 0.9 + topChill + pocket * 0.25, 0.7, 2.25);
      }
    }

    // Vết nứt sương chuyển động (Mức II có 1 vết, Mức III có 2 vết)
    const crackCount = level >= 3 ? 2 : level === 2 ? 1 : 0;
    this.cracks = [];
    for (let i = 0; i < crackCount; i += 1) {
      this.cracks.push({
        id: i,
        u: i === 0 ? 0.28 : 0.72,
        v: i === 0 ? 0.62 : 0.36,
        du: i === 0 ? 0.14 : -0.15,
        dv: i === 0 ? -0.1 : 0.12,
        angle: i === 0 ? 0.48 : -0.62,
        lengthUv: 0.18,
        cooldown: 0,
        warmedTimer: 0
      });
    }

    this.lastConnectSec = -999;
    this.combo = 0;
  }

  /**
   * Cập nhật đóng băng bất đẳng hướng (cellular automata + khuếch tán nhiệt 4 láng giềng).
   */
  stepRegrowth(maskData, baseRate, dt, elapsed) {
    const w = this.texW;
    const h = this.texH;
    const ratePx = baseRate * 255 * dt;
    const diffAlpha = clamp(dt * 1.45, 0.0, 0.18);
    let dirty = false;

    for (let i = 0; i < this.size; i += 1) {
      this.tempField[i] = maskData[i * 4];
    }

    const pulse = 0.92 + Math.sin(elapsed * 1.3) * 0.08;
    for (let y = 0; y < h; y += 1) {
      const yUp = Math.max(0, y - 1) * w;
      const yDn = Math.min(h - 1, y + 1) * w;
      const row = y * w;
      for (let x = 0; x < w; x += 1) {
        const idx = row + x;
        const pIdx = idx * 4;
        const curFrost = this.tempField[idx];
        const avgNeighbors =
          (this.tempField[row + Math.max(0, x - 1)] +
            this.tempField[row + Math.min(w - 1, x + 1)] +
            this.tempField[yUp + x] +
            this.tempField[yDn + x]) *
          0.25;

        const diffused = curFrost + (avgNeighbors - curFrost) * diffAlpha;
        const warmGlow = maskData[pIdx + 2] / 255;
        const grow = ratePx * this.edgeWeight[idx] * pulse * (1.0 - warmGlow * 0.65);
        const nextVal = Math.min(248, diffused + grow);

        if (Math.abs(nextVal - maskData[pIdx]) > 0.25) {
          maskData[pIdx] = nextVal;
          dirty = true;
        }
        if (maskData[pIdx + 2] > 0) {
          maskData[pIdx + 2] = Math.max(0, maskData[pIdx + 2] - 250 * dt);
          dirty = true;
        }
      }
    }

    return dirty;
  }

  updateCracks(dt, elapsed) {
    for (let i = 0; i < this.cracks.length; i += 1) {
      const c = this.cracks[i];
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
      if (c.warmedTimer > 0) c.warmedTimer = Math.max(0, c.warmedTimer - dt);

      c.u += c.du * dt;
      c.v += c.dv * dt;
      c.angle += Math.sin(elapsed * 1.1 + i * 2.1) * 0.25 * dt;

      if (c.u < 0.16 || c.u > 0.84) {
        c.du *= -1;
        c.u = clamp(c.u, 0.16, 0.84);
      }
      if (c.v < 0.18 || c.v > 0.82) {
        c.dv *= -1;
        c.v = clamp(c.v, 0.18, 0.82);
      }
    }
  }

  checkCrackCollision(u, v) {
    for (let i = 0; i < this.cracks.length; i += 1) {
      const c = this.cracks[i];
      if (c.cooldown > 0 || c.warmedTimer > 0) continue;

      const half = c.lengthUv * 0.5;
      const cos = Math.cos(c.angle);
      const sin = Math.sin(c.angle);
      const ax = c.u - cos * half;
      const ay = c.v - sin * half;
      const bx = c.u + cos * half;
      const by = c.v + sin * half;

      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = Math.max(1e-6, abx * abx + aby * aby);
      const t = clamp(((u - ax) * abx + (v - ay) * aby) / lenSq, 0, 1);
      const px = ax + abx * t;
      const py = ay + aby * t;
      const dist = Math.hypot(u - px, v - py);

      if (dist < 0.036) {
        c.cooldown = 1.65;
        c.warmedTimer = 1.65;
        this.combo = 0;
        return { hit: true, crack: c };
      }
    }
    return { hit: false, crack: null };
  }

  registerStarConnect(nowSec) {
    if (nowSec - this.lastConnectSec <= 3.2) {
      this.combo += 1;
    } else {
      this.combo = 1;
    }
    this.lastConnectSec = nowSec;
    const timeBonus = this.combo >= 2 ? clamp(1.2 + this.combo * 0.3, 1.5, 2.5) : 0;
    return { combo: this.combo, timeBonus };
  }
}

/**
 * 2. Bộ lọc Kalman 1D + Median 5 mẫu + Chống nhảy quãng & Trễ chuyển làn:
 * Giúp giọng ngân nga qua Mic ổn định tuyệt đối giữa 4 làn pha lê.
 */
export class KalmanPitchTracker {
  constructor() {
    this.history = [];
    this.x = 0; // Trạng thái tần số ước lượng (Hz)
    this.p = 40; // Phương sai sai số
    this.q = 14; // Nhiễu quá trình
    this.rBase = 28; // Nhiễu đo lường cơ sở
    this.initialized = false;
    this.currentLane = -1;
  }

  _median(arr) {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  update(rawHz, confidence, dt) {
    if (!rawHz || rawHz <= 80 || rawHz >= 950 || confidence < 0.58) {
      this.history.length = 0;
      if (this.initialized) {
        this.p = Math.min(120, this.p + dt * 45);
      }
      return 0;
    }

    // Từ chối nhảy quãng tám đột ngột (octave jump) nếu đã khóa tần số ổn định
    let candidate = rawHz;
    if (this.initialized && this.x > 85) {
      const ratio = rawHz / this.x;
      if (Math.abs(ratio - 2.0) < 0.14) candidate = rawHz * 0.5;
      else if (Math.abs(ratio - 0.5) < 0.08) candidate = rawHz * 2.0;
    }

    this.history.push(candidate);
    if (this.history.length > 5) this.history.shift();
    const medHz = this._median(this.history);

    if (!this.initialized) {
      this.x = medHz;
      this.p = 20;
      this.initialized = true;
      return this.x;
    }

    // Bước dự đoán + cập nhật Kalman
    const pPred = this.p + this.q * Math.max(0.008, dt) * 60;
    const r = this.rBase / Math.max(0.25, confidence);
    const k = pPred / (pPred + r);
    this.x = this.x + k * (medHz - this.x);
    this.p = (1 - k) * pPred;
    return this.x;
  }

  getStableLane(minMidi, maxMidi) {
    if (!this.initialized || this.x <= 80) {
      this.currentLane = -1;
      return -1;
    }
    const midi = 69 + 12 * Math.log2(this.x / 440);
    const span = Math.max(8, maxMidi - minMidi);
    const norm = clamp((midi - minMidi) / span, 0, 0.9999);
    const continuous = norm * 4.0;

    if (this.currentLane < 0) {
      this.currentLane = clamp(Math.floor(continuous), 0, 3);
      return this.currentLane;
    }

    // Hysteresis biên 0.16 làn để không bị nháy qua lại giữa 2 làn kề nhau
    const margin = 0.16;
    if (continuous > this.currentLane + 1 + margin) {
      this.currentLane = clamp(Math.floor(continuous), 0, 3);
    } else if (continuous < this.currentLane - margin) {
      this.currentLane = clamp(Math.floor(continuous), 0, 3);
    }
    return this.currentLane;
  }

  reset() {
    this.history.length = 0;
    this.initialized = false;
    this.currentLane = -1;
    this.x = 0;
    this.p = 40;
  }
}

/**
 * 3. AI Chiến thuật Boss Cuối:
 * - Giải bài toán đón đầu vận tốc người chơi (Predictive Intercept Aim).
 * - Máy trạng thái tia Laser Cực Quang có cảnh báo (idle -> telegraph -> firing -> cooldown).
 * - Thanh năng lượng Graze & Phản Công Tinh Tú (Starlight Nova).
 */
export class BossTacticalAI {
  constructor() {
    this.laserState = 'idle'; // idle | telegraph | firing | cooldown
    this.laserTimer = 4.2;
    this.laserOriginX = 0;
    this.laserOriginY = 2.65;
    this.laserAngle = -Math.PI * 0.5;
    this.laserTargetAngle = -Math.PI * 0.5;
    this.laserHitCooldown = false;

    this.grazeCharge = 0; // 0..100
    this.grazeCount = 0;
  }

  solveInterceptAngle(bx, by, px, py, pvx, pvy, bulletSpeed) {
    const dx = px - bx;
    const dy = py - by;
    const dist = Math.max(0.2, Math.hypot(dx, dy));
    const tFlight = clamp(dist / Math.max(1.0, bulletSpeed), 0, 1.15);

    const leadX = clamp(px + pvx * tFlight * 0.65, -2.5, 2.5);
    const leadY = clamp(py + pvy * tFlight * 0.55, -3.2, 1.4);
    const baseAngle = Math.atan2(py - by, px - bx);
    const leadAngle = Math.atan2(leadY - by, leadX - bx);

    let diff = leadAngle - baseAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return baseAngle + clamp(diff, -0.45, 0.45);
  }

  updateLaser(dt, bossStage, bx, by, px, py) {
    this.laserOriginX = bx;
    this.laserOriginY = by;
    this.laserTimer -= dt;

    if (this.laserState === 'idle') {
      if (bossStage >= 1 && this.laserTimer <= 0) {
        this.laserState = 'telegraph';
        this.laserTimer = 1.05;
        this.laserHitCooldown = false;
        this.laserAngle = Math.atan2(py - by, px - bx);
        const sweepDir = px >= bx ? -1 : 1;
        this.laserTargetAngle = this.laserAngle + sweepDir * (bossStage >= 2 ? 0.52 : 0.34);
      }
      return {
        state: this.laserState,
        originX: this.laserOriginX,
        originY: this.laserOriginY,
        angle: this.laserAngle,
        progress: 0
      };
    }

    if (this.laserState === 'telegraph') {
      const progress = clamp(1 - this.laserTimer / 1.05, 0, 1);
      if (this.laserTimer <= 0) {
        this.laserState = 'firing';
        this.laserTimer = 0.72;
      }
      return {
        state: this.laserState,
        originX: this.laserOriginX,
        originY: this.laserOriginY,
        angle: this.laserAngle,
        progress
      };
    }

    if (this.laserState === 'firing') {
      const progress = clamp(1 - this.laserTimer / 0.72, 0, 1);
      const sweepAngle = this.laserAngle + (this.laserTargetAngle - this.laserAngle) * progress;
      this.currentSweepAngle = sweepAngle;
      if (this.laserTimer <= 0) {
        this.laserState = 'cooldown';
        this.laserTimer = bossStage >= 2 ? 4.4 : 6.0;
      }
      return {
        state: this.laserState,
        originX: this.laserOriginX,
        originY: this.laserOriginY,
        angle: sweepAngle,
        progress
      };
    }

    // cooldown
    if (this.laserTimer <= 0) {
      this.laserState = 'idle';
      this.laserTimer = 1.6;
    }
    return {
      state: this.laserState,
      originX: this.laserOriginX,
      originY: this.laserOriginY,
      angle: this.laserAngle,
      progress: 0
    };
  }

  checkLaserHit(px, py, radius = 0.24) {
    if (this.laserState !== 'firing' || this.laserHitCooldown) return false;
    const ang = this.currentSweepAngle ?? this.laserAngle;
    const dirX = Math.cos(ang);
    const dirY = Math.sin(ang);
    const vx = px - this.laserOriginX;
    const vy = py - this.laserOriginY;
    const proj = vx * dirX + vy * dirY;
    if (proj < 0.3 || proj > 11.0) return false;

    const perpDist = Math.abs(vx * -dirY + vy * dirX);
    if (perpDist < radius) {
      this.laserHitCooldown = true;
      return true;
    }
    return false;
  }

  addGraze(amount = 7) {
    this.grazeCount += 1;
    this.grazeCharge = clamp(this.grazeCharge + amount, 0, 100);
    return this.grazeCharge;
  }

  canTriggerNova() {
    return this.grazeCharge >= 100;
  }

  consumeNova() {
    if (this.grazeCharge < 100) return false;
    this.grazeCharge = 0;
    return true;
  }
}

/**
 * 4. Bộ điều phối nhịp đa tiết tấu & đo độ lệch có dấu (ms) cho Chạm Cùng Lúc:
 * Ở Mức II và III, chèn thêm nhịp kép (ba-dum!) và nhịp lơi để thử thách phản xạ.
 */
export class SyncHeartbeatSequencer {
  constructor(level = 1, baseInterval = 1.5) {
    this.level = level;
    this.baseInterval = baseInterval;
    this.inDoubleFollowUp = false;
  }

  nextStep(stepIndex) {
    if (this.level <= 1 || stepIndex === 0) {
      return {
        period: stepIndex === 0 ? 1.55 : this.baseInterval,
        patternType: 'single',
        label: 'Nhịp Đơn'
      };
    }

    if (this.inDoubleFollowUp) {
      this.inDoubleFollowUp = false;
      return {
        period: clamp(this.baseInterval * 0.62, 0.72, 1.05),
        patternType: 'double',
        label: 'Nhịp Kép!'
      };
    }

    if (stepIndex % 3 === 2) {
      this.inDoubleFollowUp = true;
      return {
        period: this.baseInterval,
        patternType: 'single',
        label: 'Chuẩn bị Kép'
      };
    }

    if (this.level >= 3 && stepIndex % 4 === 0) {
      return {
        period: this.baseInterval * 1.24,
        patternType: 'breath',
        label: 'Nhịp Ngân'
      };
    }

    return {
      period: this.baseInterval,
      patternType: 'single',
      label: 'Nhịp Đơn'
    };
  }

  evaluateSignedOffset(playerMs, targetMs) {
    const signedMs = Math.round(playerMs - targetMs);
    const absMs = Math.abs(signedMs);
    const normalizedPos = clamp(signedMs / 180, -1, 1);
    const grade = absMs <= 65 ? 'HOÀN HẢO' : absMs <= 150 ? 'CHUẨN NHỊP' : 'KHỚP NHẸ';
    return { absMs, signedMs, normalizedPos, grade };
  }
}

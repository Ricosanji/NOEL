import * as THREE from 'three';
import { clamp, createPRNG } from './math.js';

function catmullRom1D(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleScalarSpline(arr, u) {
  if (!arr || arr.length === 0) return 0;
  if (arr.length === 1) return arr[0];
  const clamped = clamp(u, 0, 1);
  const segCount = arr.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const p0 = arr[Math.max(0, idx - 1)];
  const p1 = arr[idx];
  const p2 = arr[Math.min(segCount, idx + 1)];
  const p3 = arr[Math.min(segCount, idx + 2)];
  return catmullRom1D(p0, p1, p2, p3, localT);
}

/**
 * 1. Hệ thống quỹ đạo Camera 3D dùng đường cong Centripetal Catmull-Rom Spline:
 * Cho phép di chuyển camera theo đường cong điện ảnh mượt mà qua nhiều điểm mốc
 * kèm nội suy góc nhìn (FOV) và độ nghiêng máy quay (camera bank roll).
 */
export class CatmullRomCameraRig {
  constructor({ positions, targets, fovs = [46], rolls = [0] }) {
    this.posCurve = new THREE.CatmullRomCurve3(positions, false, 'centripetal', 0.5);
    this.targetCurve = new THREE.CatmullRomCurve3(targets, false, 'centripetal', 0.5);
    this.fovs = fovs;
    this.rolls = rolls;
    this._posTmp = new THREE.Vector3();
    this._tgtTmp = new THREE.Vector3();
  }

  sample(t) {
    const u = clamp(t, 0, 1);
    this.posCurve.getPoint(u, this._posTmp);
    this.targetCurve.getPoint(u, this._tgtTmp);
    return {
      position: this._posTmp,
      target: this._tgtTmp,
      fov: sampleScalarSpline(this.fovs, u),
      roll: sampleScalarSpline(this.rolls, u)
    };
  }

  applyToCamera(camera, t) {
    if (!camera) return;
    const { position, target, fov, roll } = this.sample(t);
    camera.position.copy(position);
    camera.lookAt(target);
    if (Math.abs(roll) > 0.0001) {
      camera.rotateZ(roll);
    }
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}

/**
 * 2. Đường hầm xoắn ốc Logarit (Logarithmic Golden-Spiral Warp Tunnel):
 * Sinh và tính toán tọa độ vệt sáng pha lê bay xoáy 3D khi camera lao xuyên cổng cầu tuyết.
 */
export class LogarithmicSpiralWarp {
  static generateStreamers(count = 360, seedKey = 'aurora_warp_tunnel_v1') {
    const prng = createPRNG(seedKey);
    const goldenAngle = 2.399963229728653;
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const frac = i / count;
      const angle = i * goldenAngle + (prng() - 0.5) * 0.25;
      const radiusBase = 1.65 + Math.pow(frac, 0.72) * 5.8 + prng() * 1.4;
      const zNorm = prng();
      items.push({
        angle,
        radiusBase,
        zNorm,
        speedMul: 0.75 + prng() * 0.65,
        twistRate: 0.35 + prng() * 0.45,
        thickness: 0.025 + prng() * 0.038,
        lengthBase: 0.45 + prng() * 1.15,
        paletteIdx: i % 4
      });
    }
    return items;
  }

  static evaluateStreamer(item, flowAccum, warpFactor, outPos, outScale) {
    const depth = 36.0;
    const zFlow = (item.zNorm + flowAccum * item.speedMul * 0.08) % 1.0;
    const z = -26.0 + zFlow * depth;

    // Thu hẹp nhẹ bán kính khi xoắn sâu về phía sau & mở rộng nhẹ khi vút qua camera
    const spiralTighten = 1.0 - warpFactor * 0.22;
    const r = item.radiusBase * spiralTighten * (0.72 + zFlow * 0.48);
    const theta = item.angle + flowAccum * item.twistRate * 0.35 + z * 0.09;

    outPos.set(Math.cos(theta) * r, Math.sin(theta) * r + 0.65, z);
    const stretch = item.lengthBase * (1.0 + warpFactor * 5.2);
    outScale.set(item.thickness, item.thickness, stretch);
  }
}

/**
 * 3. Bộ giải quỹ đạo Quaternion cho Vòng Hỗn Thiên Nghi (Celestial Astrolabe):
 * Xoay đa trục không bị khóa khớp (gimbal-lock free) và hội tụ Slerp mượt mà
 * khi người chơi kích hoạt cổng không gian bước vào quả cầu tuyết.
 */
export class QuaternionOrbitSolver {
  static createRingState(axisVec, speed, alignedEuler = new THREE.Euler(0, 0, 0)) {
    const axis = axisVec.clone().normalize();
    const alignedQuat = new THREE.Quaternion().setFromEuler(alignedEuler);
    return {
      axis,
      speed,
      spinAngle: 0,
      alignedQuat,
      spinQuat: new THREE.Quaternion(),
      currentQuat: new THREE.Quaternion()
    };
  }

  static updateRing(state, dt, alignFactor = 0, gateOpenProgress = 0) {
    const t = clamp(alignFactor, 0, 1);
    state.spinAngle += state.speed * dt * (1.0 - t * 0.88);
    state.spinQuat.setFromAxisAngle(state.axis, state.spinAngle);

    // Khi hội tụ gần 1.0, các vòng xoay mượt vào mặt phẳng cổng đón camera
    state.currentQuat.copy(state.spinQuat).slerp(state.alignedQuat, t * 0.92);

    // Mở rộng cánh cổng khi lao xuyên qua
    const scale = 1.0 + gateOpenProgress * 1.45;
    return { quaternion: state.currentQuat, scale };
  }
}

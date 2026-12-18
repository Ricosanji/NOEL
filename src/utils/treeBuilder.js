import * as THREE from 'three';
import { createPRNG } from './math.js';

function createStarGlowTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 246, 208, 1)');
  g.addColorStop(0.35, 'rgba(255, 212, 118, 0.55)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tạo hình học cây thông phủ tuyết nhiều tầng lá rủ tự nhiên (dùng cho rừng thông 42 cây).
 */
export function createSculptedPineGeometries() {
  const trunkGeo = new THREE.CylinderGeometry(0.036, 0.068, 0.28, 7);
  trunkGeo.translate(0, 0.14, 0);

  // Thân lá 3 tầng liên tục mượt mà có khía lá & độ rủ tự nhiên (tránh nhảy bậc gây gãy normal)
  const foliageGeo = new THREE.CylinderGeometry(0.012, 0.31, 0.88, 18, 16, false);
  foliageGeo.translate(0, 0.64, 0);
  const fPos = foliageGeo.attributes.position;
  for (let i = 0; i < fPos.count; i += 1) {
    const x = fPos.getX(i);
    const y = fPos.getY(i);
    const z = fPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.002) continue;

    const hNorm = Math.max(0, Math.min(1, (y - 0.2) / 0.88));
    const theta = Math.atan2(z, x);
    // Sóng 3 tầng liên tục (không bị gián đoạn %) + khía lá
    const tierWave = 0.78 + 0.32 * Math.pow(Math.abs(Math.sin(hNorm * Math.PI * 3.0)), 0.75);
    const flute = 0.84 + 0.16 * Math.sin(theta * 9.0 + hNorm * 3.5) + 0.07 * Math.cos(theta * 5.0);
    const droop = r * 0.12 * (1.0 - hNorm * 0.35);

    const scale = tierWave * flute;
    fPos.setXYZ(i, x * scale, y - droop, z * scale);
  }
  foliageGeo.computeVertexNormals();

  // Lớp tuyết đọng hơi phình nhẹ & cao hơn tán lá xanh để không bị Z-fighting
  const snowCapGeo = new THREE.CylinderGeometry(0.01, 0.24, 0.64, 18, 12, false);
  snowCapGeo.translate(0, 0.79, 0);
  const sPos = snowCapGeo.attributes.position;
  for (let i = 0; i < sPos.count; i += 1) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.002) continue;

    const hNorm = Math.max(0, Math.min(1, (y - 0.47) / 0.64));
    const theta = Math.atan2(z, x);
    const tierWave = 0.82 + 0.28 * Math.pow(Math.abs(Math.sin(hNorm * Math.PI * 2.5)), 0.8);
    const flute = 0.86 + 0.14 * Math.sin(theta * 9.0 + hNorm * 3.5);
    const sc = tierWave * flute * 1.04;
    sPos.setXYZ(i, x * sc, y + 0.025 - r * 0.07, z * sc);
  }
  snowCapGeo.computeVertexNormals();

  return { trunkGeo, foliageGeo, snowCapGeo };
}

function createSculptedFrondGeometry(isSnow = false) {
  const geo = new THREE.ConeGeometry(isSnow ? 0.27 : 0.33, isSnow ? 0.76 : 0.94, 9, 5);
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, isSnow ? 0.065 : 0, isSnow ? 0.42 : 0.44);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const zNorm = Math.max(0, Math.min(1, z / 0.94));
    const ang = Math.atan2(y, x);
    const needleRuffle = 0.85 + 0.16 * Math.sin(ang * 5.0 + zNorm * 8.0);
    const droop = zNorm * zNorm * 0.16;

    if (isSnow) {
      // Giữ tuyết chỉ phủ ở mặt trên của cành, không xuyên xuống mặt dưới tán lá
      y = Math.max(0.032, y * needleRuffle);
      pos.setXYZ(i, x * needleRuffle * 0.92, y - droop, z);
    } else {
      pos.setXYZ(i, x * needleRuffle, y * needleRuffle - droop, z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createBethlehemStarGeometry() {
  const shape = new THREE.Shape();
  const points = 5;
  const outerR = 0.32;
  const innerR = 0.13;
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points + Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 2
  });
  geo.center();
  return geo;
}

/**
 * Tạo Cây Thông Giáng Sinh 3D chân thực nhiều tầng cành lá rủ, dải ruy-băng xoắn,
 * đèn nháy nhiều màu, quả châu thủy tinh, hộp quà dưới gốc & ngôi sao Bethlehem 5 cánh.
 */
export function buildRealisticHeroTree({ scale = 1, withGifts = true, withBase = true } = {}) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const prng = createPRNG('realistic_hero_tree_v2');

  const materialsToDispose = [];
  const geometriesToDispose = [];
  const glowTex = createStarGlowTexture();

  // 1. Đế tuyết gợn sóng quanh gốc
  if (withBase) {
    const baseGeo = new THREE.CylinderGeometry(3.2, 3.65, 0.36, 40, 6);
    const bPos = baseGeo.attributes.position;
    for (let i = 0; i < bPos.count; i += 1) {
      const x = bPos.getX(i);
      const y = bPos.getY(i);
      const z = bPos.getZ(i);
      if (y > 0) {
        bPos.setY(i, y + Math.sin(x * 1.5) * Math.cos(z * 1.5) * 0.08);
      }
    }
    baseGeo.computeVertexNormals();
    const baseMat = new THREE.MeshStandardMaterial({ color: '#dce8f8', roughness: 0.85 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.16;
    group.add(baseMesh);
    geometriesToDispose.push(baseGeo);
    materialsToDispose.push(baseMat);
  }

  // 2. Thân cây & rễ bạnh tự nhiên
  const barkMat = new THREE.MeshStandardMaterial({ color: '#3b261b', roughness: 0.92 });
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.32, 4.15, 10);
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.position.y = 2.08;
  group.add(trunk);
  geometriesToDispose.push(trunkGeo);
  materialsToDispose.push(barkMat);

  // 3. 7 tầng cành lá rủ chân thực (InstancedMesh) + lớp tuyết phủ ngọn cành
  const frondGeo = createSculptedFrondGeometry(false);
  const frondSnowGeo = createSculptedFrondGeometry(true);
  const frondMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.78,
    metalness: 0.04
  });
  const frondSnowMat = new THREE.MeshStandardMaterial({
    color: '#eef6ff',
    roughness: 0.74
  });
  geometriesToDispose.push(frondGeo, frondSnowGeo);
  materialsToDispose.push(frondMat, frondSnowMat);

  const whorlDefs = [
    { y: 0.85, count: 16, rScale: 1.72, yScale: 1.12, tilt: 0.34 },
    { y: 1.38, count: 15, rScale: 1.48, yScale: 1.05, tilt: 0.32 },
    { y: 1.92, count: 14, rScale: 1.24, yScale: 0.96, tilt: 0.3 },
    { y: 2.46, count: 12, rScale: 1.02, yScale: 0.88, tilt: 0.28 },
    { y: 2.98, count: 11, rScale: 0.82, yScale: 0.78, tilt: 0.26 },
    { y: 3.46, count: 9, rScale: 0.6, yScale: 0.66, tilt: 0.24 },
    { y: 3.9, count: 7, rScale: 0.42, yScale: 0.54, tilt: 0.2 }
  ];

  const totalFronds = whorlDefs.reduce((s, w) => s + w.count, 0);
  const frondsInst = new THREE.InstancedMesh(frondGeo, frondMat, totalFronds);
  const snowInst = new THREE.InstancedMesh(frondSnowGeo, frondSnowMat, totalFronds);
  frondsInst.frustumCulled = false;
  snowInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const spruceShades = ['#0d332a', '#134034', '#164a3b', '#0f3a31'];
  let fIdx = 0;

  whorlDefs.forEach((w, wi) => {
    for (let k = 0; k < w.count; k += 1) {
      const ang = (k / w.count) * Math.PI * 2 + wi * 0.42 + (prng() - 0.5) * 0.14;
      // Hệ YXZ xoay +Z quanh +Y theo (sin(ang), cos(ang)), khớp chính xác hướng mọc tỏa tâm
      dummy.position.set(Math.sin(ang) * 0.07, w.y + (prng() - 0.5) * 0.06, Math.cos(ang) * 0.07);
      dummy.rotation.set(w.tilt + (prng() - 0.5) * 0.07, ang, (prng() - 0.5) * 0.07, 'YXZ');
      const rVar = w.rScale * (0.92 + prng() * 0.16);
      dummy.scale.set(rVar * 0.92, w.yScale, rVar * 1.12);
      dummy.updateMatrix();
      frondsInst.setMatrixAt(fIdx, dummy.matrix);
      snowInst.setMatrixAt(fIdx, dummy.matrix);
      frondsInst.setColorAt(fIdx, cTmp.set(spruceShades[(fIdx + wi) % spruceShades.length]));
      fIdx += 1;
    }
  });
  frondsInst.instanceMatrix.needsUpdate = true;
  snowInst.instanceMatrix.needsUpdate = true;
  if (frondsInst.instanceColor) frondsInst.instanceColor.needsUpdate = true;
  group.add(frondsInst, snowInst);

  // Chóp thông nhỏ trên đỉnh đỡ ngôi sao
  const crownGeo = new THREE.ConeGeometry(0.32, 0.72, 10);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#144437', roughness: 0.78 });
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.y = 4.25;
  group.add(crown);
  geometriesToDispose.push(crownGeo);
  materialsToDispose.push(crownMat);

  // 4. Dải ruy-băng vàng xoắn 3D ôm sát tán lá
  const ribbonPts = [];
  const ribbonSteps = 64;
  for (let i = 0; i <= ribbonSteps; i += 1) {
    const t = i / ribbonSteps;
    const y = 0.78 + t * 3.45;
    const r = 1.56 * (1.0 - t * 0.8) + 0.16;
    const a = t * Math.PI * 8.5;
    ribbonPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPts);
  const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 72, 0.026, 6, false);
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#f5d282',
    emissive: '#8f651a',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.88
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, goldMat);
  group.add(ribbonMesh);
  geometriesToDispose.push(ribbonGeo);
  materialsToDispose.push(goldMat);

  // 5. 110 Bóng đèn cổ tích nhấp nháy & hiệu ứng gợn sóng vàng
  const bulbCount = 110;
  const bulbGeo = new THREE.SphereGeometry(0.036, 6, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const bulbsInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  bulbsInst.frustumCulled = false;
  geometriesToDispose.push(bulbGeo);
  materialsToDispose.push(bulbMat);

  const bulbPalette = ['#ffe49b', '#ffba52', '#7ef5d4', '#ffa4c8'];
  const bulbStates = [];
  for (let i = 0; i < bulbCount; i += 1) {
    const t = i / (bulbCount - 1);
    const y = 0.74 + t * 3.5 + (prng() - 0.5) * 0.06;
    const r = 1.6 * (1.0 - t * 0.8) + 0.17;
    const ang = t * Math.PI * 14.5 + prng() * 0.45;
    const bx = Math.cos(ang) * r;
    const bz = Math.sin(ang) * r;

    bulbStates.push({ x: bx, y, z: bz, t, phase: prng() * Math.PI * 2, speed: 2.2 + prng() * 2.5 });
    dummy.position.set(bx, y, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbsInst.setMatrixAt(i, dummy.matrix);
    bulbsInst.setColorAt(i, cTmp.set(bulbPalette[i % bulbPalette.length]));
  }
  bulbsInst.instanceMatrix.needsUpdate = true;
  if (bulbsInst.instanceColor) bulbsInst.instanceColor.needsUpdate = true;
  group.add(bulbsInst);

  // 6. 28 Quả châu trang trí nhỏ xen kẽ các cành
  const decoCount = 28;
  const decoGeo = new THREE.SphereGeometry(0.072, 10, 10);
  const decoMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.2,
    metalness: 0.72
  });
  const decosInst = new THREE.InstancedMesh(decoGeo, decoMat, decoCount);
  decosInst.frustumCulled = false;
  geometriesToDispose.push(decoGeo);
  materialsToDispose.push(decoMat);

  const decoPalette = ['#d12e48', '#f5cd78', '#8ad6ff', '#f7ece0'];
  for (let i = 0; i < decoCount; i += 1) {
    const t = (i + 0.5) / decoCount;
    const y = 0.85 + t * 3.1;
    const r = 1.54 * (1.0 - t * 0.78) + 0.16;
    const ang = i * 2.39996;
    dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.16);
    dummy.updateMatrix();
    decosInst.setMatrixAt(i, dummy.matrix);
    decosInst.setColorAt(i, cTmp.set(decoPalette[i % decoPalette.length]));
  }
  decosInst.instanceMatrix.needsUpdate = true;
  if (decosInst.instanceColor) decosInst.instanceColor.needsUpdate = true;
  group.add(decosInst);

  // 7. Ngôi sao Bethlehem 5 cánh phát sáng trên đỉnh
  const starGeo = createBethlehemStarGeometry();
  const starMat = new THREE.MeshStandardMaterial({
    color: '#fff4c4',
    emissive: '#ffbe4d',
    emissiveIntensity: 2.6,
    roughness: 0.18,
    metalness: 0.85
  });
  const topStar = new THREE.Mesh(starGeo, starMat);
  topStar.position.y = 4.78;
  group.add(topStar);
  geometriesToDispose.push(starGeo);
  materialsToDispose.push(starMat);

  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: '#ffe094',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const starHalo = new THREE.Sprite(haloMat);
  starHalo.scale.set(1.35, 1.35, 1);
  topStar.add(starHalo);
  materialsToDispose.push(haloMat);

  const hitGeo = new THREE.SphereGeometry(0.58, 8, 8);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const starHitMesh = new THREE.Mesh(hitGeo, hitMat);
  starHitMesh.position.copy(topStar.position);
  starHitMesh.userData = { isTreeStar: true };
  group.add(starHitMesh);
  geometriesToDispose.push(hitGeo);
  materialsToDispose.push(hitMat);

  // 8. Hộp quà gói ruy-băng vàng đặt quanh gốc cây
  if (withGifts) {
    const giftColors = ['#a82238', '#225878', '#266852', '#7c3468', '#c48628'];
    const giftBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    geometriesToDispose.push(giftBoxGeo);

    for (let g = 0; g < 7; g += 1) {
      const ang = (g / 7) * Math.PI * 2 + 0.35;
      const dist = 1.05 + (g % 3) * 0.36;
      const gw = 0.34 + (g % 3) * 0.1;
      const gh = 0.26 + ((g + 1) % 3) * 0.08;
      const gd = 0.32 + ((g + 2) % 3) * 0.09;

      const wrapMat = new THREE.MeshStandardMaterial({
        color: giftColors[g % giftColors.length],
        roughness: 0.48,
        metalness: 0.15
      });
      materialsToDispose.push(wrapMat);

      const gift = new THREE.Group();
      gift.position.set(Math.cos(ang) * dist, gh * 0.5 + 0.02, Math.sin(ang) * dist);
      gift.rotation.y = ang + 0.4;

      const box = new THREE.Mesh(giftBoxGeo, wrapMat);
      box.scale.set(gw, gh, gd);
      const rib1 = new THREE.Mesh(giftBoxGeo, goldMat);
      rib1.scale.set(gw * 1.03, gh * 1.03, 0.045);
      const rib2 = new THREE.Mesh(giftBoxGeo, goldMat);
      rib2.scale.set(0.045, gh * 1.03, gd * 1.03);
      gift.add(box, rib1, rib2);
      group.add(gift);
    }
  }

  let waveT = -1;

  return {
    group,
    starHitMesh,
    pulseWave() {
      waveT = 0;
    },
    update(dt, elapsed) {
      topStar.rotation.y = elapsed * 1.05;
      starHalo.scale.setScalar(1.25 + Math.sin(elapsed * 3.0) * 0.15 + (waveT >= 0 ? 0.5 : 0));

      if (waveT >= 0) {
        waveT += dt * 1.15;
        if (waveT > 1.35) waveT = -1;
      }

      for (let i = 0; i < bulbStates.length; i += 1) {
        const b = bulbStates[i];
        let s = 0.72 + 0.42 * Math.sin(elapsed * b.speed + b.phase);
        if (waveT >= 0) {
          const distWave = Math.abs(b.t - waveT);
          if (distWave < 0.22) {
            s += (1.0 - distWave / 0.22) * 1.25;
          }
        }
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.25, s));
        dummy.updateMatrix();
        bulbsInst.setMatrixAt(i, dummy.matrix);
      }
      bulbsInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      glowTex.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    }
  };
}

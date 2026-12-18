import * as THREE from 'three';
import { horizontalToCartesian } from './astronomy.js';
import { createPRNG } from './math.js';

/**
 * Bảng nét chòm sao nghệ thuật cho A-Z, 0-9 và biểu tượng trái tim ♥
 * Tọa độ cục bộ trong khoảng x: [0, 1], y: [0, 1]
 */
const GLYPH_MAP = {
  A: {
    nodes: [[0, 0], [0.25, 0.52], [0.5, 1], [0.75, 0.52], [1, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 3]]
  },
  B: {
    nodes: [[0, 0], [0, 0.5], [0, 1], [0.68, 0.94], [0.85, 0.72], [0.62, 0.5], [0.88, 0.25], [0.68, 0.04]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 5], [5, 6], [6, 7], [7, 0]]
  },
  C: {
    nodes: [[0.86, 0.84], [0.46, 1], [0.06, 0.72], [0.04, 0.28], [0.46, 0], [0.88, 0.16]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]
  },
  D: {
    nodes: [[0, 0], [0, 0.5], [0, 1], [0.62, 0.92], [0.92, 0.5], [0.62, 0.08]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
  },
  E: {
    nodes: [[0.85, 1], [0, 1], [0, 0.5], [0.65, 0.5], [0, 0], [0.85, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]]
  },
  F: {
    nodes: [[0.85, 1], [0, 1], [0, 0.5], [0.65, 0.5], [0, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [2, 4]]
  },
  G: {
    nodes: [[0.84, 0.84], [0.44, 1], [0.05, 0.68], [0.08, 0.24], [0.48, 0], [0.9, 0.22], [0.9, 0.5], [0.54, 0.5]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]]
  },
  H: {
    nodes: [[0, 0], [0, 0.5], [0, 1], [0.88, 0], [0.88, 0.5], [0.88, 1]],
    edges: [[0, 1], [1, 2], [3, 4], [4, 5], [1, 4]]
  },
  I: {
    nodes: [[0.2, 1], [0.5, 1], [0.8, 1], [0.5, 0.5], [0.2, 0], [0.5, 0], [0.8, 0]],
    edges: [[0, 1], [1, 2], [1, 3], [3, 5], [4, 5], [5, 6]]
  },
  J: {
    nodes: [[0.78, 1], [0.78, 0.3], [0.52, 0.02], [0.18, 0.08], [0.04, 0.32]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  K: {
    nodes: [[0, 0], [0, 0.5], [0, 1], [0.84, 1], [0.86, 0]],
    edges: [[0, 1], [1, 2], [1, 3], [1, 4]]
  },
  L: {
    nodes: [[0.06, 1], [0.06, 0.45], [0.06, 0], [0.82, 0]],
    edges: [[0, 1], [1, 2], [2, 3]]
  },
  M: {
    nodes: [[0, 0], [0, 1], [0.5, 0.42], [1, 1], [1, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  N: {
    nodes: [[0, 0], [0, 1], [0.88, 0], [0.88, 1]],
    edges: [[0, 1], [1, 2], [2, 3]]
  },
  O: {
    nodes: [[0.48, 1], [0.88, 0.72], [0.88, 0.28], [0.48, 0], [0.08, 0.28], [0.08, 0.72]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
  },
  P: {
    nodes: [[0, 0], [0, 0.52], [0, 1], [0.68, 0.96], [0.86, 0.74], [0.66, 0.52]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1]]
  },
  Q: {
    nodes: [[0.48, 1], [0.86, 0.72], [0.86, 0.28], [0.48, 0], [0.08, 0.28], [0.08, 0.72], [0.6, 0.24], [0.96, -0.06]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 7]]
  },
  R: {
    nodes: [[0, 0], [0, 0.52], [0, 1], [0.68, 0.96], [0.84, 0.74], [0.62, 0.52], [0.88, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [5, 6]]
  },
  S: {
    nodes: [[0.84, 0.88], [0.44, 1], [0.08, 0.78], [0.46, 0.52], [0.86, 0.26], [0.46, 0], [0.06, 0.14]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]
  },
  T: {
    nodes: [[0, 1], [0.48, 1], [0.96, 1], [0.48, 0.48], [0.48, 0]],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4]]
  },
  U: {
    nodes: [[0.06, 1], [0.06, 0.3], [0.46, 0], [0.86, 0.3], [0.86, 1]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  V: {
    nodes: [[0, 1], [0.24, 0.48], [0.48, 0], [0.72, 0.48], [0.96, 1]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  W: {
    nodes: [[0, 1], [0.24, 0], [0.5, 0.56], [0.76, 0], [1, 1]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  X: {
    nodes: [[0, 1], [0.46, 0.5], [0.92, 1], [0, 0], [0.92, 0]],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4]]
  },
  Y: {
    nodes: [[0, 1], [0.48, 0.52], [0.96, 1], [0.48, 0]],
    edges: [[0, 1], [2, 1], [1, 3]]
  },
  Z: {
    nodes: [[0, 1], [0.9, 1], [0.45, 0.5], [0, 0], [0.9, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  '0': {
    nodes: [[0.48, 1], [0.86, 0.68], [0.86, 0.32], [0.48, 0], [0.1, 0.32], [0.1, 0.68]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]]
  },
  '1': {
    nodes: [[0.24, 0.8], [0.52, 1], [0.52, 0.48], [0.52, 0], [0.22, 0], [0.82, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [4, 3], [3, 5]]
  },
  '2': {
    nodes: [[0.08, 0.78], [0.48, 1], [0.86, 0.78], [0.46, 0.42], [0.06, 0], [0.88, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]
  },
  '3': {
    nodes: [[0.1, 0.88], [0.56, 1], [0.84, 0.74], [0.44, 0.52], [0.86, 0.26], [0.52, 0], [0.08, 0.12]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]
  },
  '4': {
    nodes: [[0.72, 0], [0.72, 1], [0.06, 0.36], [0.92, 0.36]],
    edges: [[0, 1], [1, 2], [2, 3]]
  },
  '5': {
    nodes: [[0.84, 1], [0.14, 1], [0.14, 0.58], [0.64, 0.56], [0.86, 0.26], [0.48, 0], [0.08, 0.12]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]
  },
  '6': {
    nodes: [[0.74, 0.92], [0.34, 1], [0.08, 0.55], [0.14, 0.14], [0.54, 0], [0.86, 0.26], [0.52, 0.5], [0.08, 0.46]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]]
  },
  '7': {
    nodes: [[0.06, 1], [0.9, 1], [0.5, 0.5], [0.24, 0]],
    edges: [[0, 1], [1, 2], [2, 3]]
  },
  '8': {
    nodes: [[0.48, 1], [0.82, 0.78], [0.48, 0.52], [0.14, 0.78], [0.86, 0.24], [0.48, 0], [0.1, 0.24]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 6], [6, 2]]
  },
  '9': {
    nodes: [[0.84, 0.56], [0.46, 0.5], [0.12, 0.74], [0.48, 1], [0.84, 0.78], [0.76, 0.28], [0.36, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6]]
  },
  HEART: {
    nodes: [[0.5, 0.06], [0.06, 0.58], [0.26, 0.92], [0.5, 0.72], [0.74, 0.92], [0.94, 0.58]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
  }
};

export function normalizeNameForStars(name) {
  if (!name || typeof name !== 'string') return 'EM';
  const normalized = name
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return (normalized || 'LOVE').slice(0, 14);
}

/**
 * Tạo chòm sao riêng từ tên người thương trên vòm trời phía trên cực quang
 */
export function buildNameConstellation(rawName, radius = 85) {
  const cleanName = normalizeNameForStars(rawName);
  const chars = [...cleanName];
  const prng = createPRNG(`constellation_${cleanName}`);

  // Kích thước góc tự điều chỉnh theo độ dài tên để vừa khung dọc mobile
  const count = chars.length;
  const letterWidthDeg = count <= 5 ? 6.2 : count <= 9 ? 5.0 : 4.0;
  const letterHeightDeg = letterWidthDeg * 1.48;
  const gapDeg = letterWidthDeg * 0.42;
  const spaceGapDeg = letterWidthDeg * 0.72;

  let totalSpanDeg = 0;
  for (let i = 0; i < chars.length; i += 1) {
    totalSpanDeg += chars[i] === ' ' ? spaceGapDeg : letterWidthDeg;
    if (i < chars.length - 1) totalSpanDeg += gapDeg;
  }

  const centerAltDeg = 37.5;
  const centerAzDeg = 0.0;
  let cursorAz = centerAzDeg - totalSpanDeg * 0.5;

  const starPositions = [];
  const starSizes = [];
  const starColors = [];
  const starPhases = [];
  const starHeroes = [];
  const linePositions = [];

  const pushStar = (altDeg, azDeg, isHeroNode) => {
    const p = horizontalToCartesian(altDeg, azDeg, radius);
    starPositions.push(p.x, p.y, p.z);
    starSizes.push(isHeroNode ? 5.4 + prng() * 2.2 : 3.2 + prng() * 1.4);
    // Ánh vàng champagne + trắng ngọc trai đặc trưng cho chòm sao riêng
    starColors.push(1.0, 0.92 - prng() * 0.08, 0.72 + prng() * 0.14);
    starPhases.push(prng() * Math.PI * 2);
    starHeroes.push(isHeroNode ? 1.0 : 0.45);
    return p;
  };

  for (let cIdx = 0; cIdx < chars.length; cIdx += 1) {
    const ch = chars[cIdx];
    if (ch === ' ') {
      cursorAz += spaceGapDeg + gapDeg;
      continue;
    }

    const glyph = GLYPH_MAP[ch] || GLYPH_MAP.O;
    // Độ cong cung trời nhẹ tạo cảm giác tự nhiên trên thiên cầu
    const normalizedCenter =
      (cursorAz + letterWidthDeg * 0.5 - centerAzDeg) / Math.max(12, totalSpanDeg);
    const arcLift = (1.0 - normalizedCenter * normalizedCenter) * 2.8;

    const worldNodes = glyph.nodes.map(([nx, ny], idx) => {
      const jitterAlt = (prng() - 0.5) * 0.28;
      const jitterAz = (prng() - 0.5) * 0.28;
      const alt = centerAltDeg - letterHeightDeg * 0.5 + ny * letterHeightDeg + arcLift + jitterAlt;
      const az = cursorAz + nx * letterWidthDeg + jitterAz;
      return pushStar(alt, az, idx % 2 === 0);
    });

    for (let e = 0; e < glyph.edges.length; e += 1) {
      const [a, b] = glyph.edges[e];
      const pA = worldNodes[a];
      const pB = worldNodes[b];
      if (pA && pB) {
        linePositions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
      }
    }

    cursorAz += letterWidthDeg + gapDeg;
  }

  // Thêm chòm sao trái tim nhỏ phía trên chính giữa tên
  const heartW = letterWidthDeg * 0.72;
  const heartH = letterHeightDeg * 0.62;
  const heartBaseAlt = centerAltDeg + letterHeightDeg * 0.78 + 2.8;
  const heartBaseAz = centerAzDeg - heartW * 0.5;
  const heartGlyph = GLYPH_MAP.HEART;
  const heartNodes = heartGlyph.nodes.map(([nx, ny]) =>
    pushStar(heartBaseAlt + ny * heartH, heartBaseAz + nx * heartW, true)
  );
  for (let e = 0; e < heartGlyph.edges.length; e += 1) {
    const [a, b] = heartGlyph.edges[e];
    const pA = heartNodes[a];
    const pB = heartNodes[b];
    if (pA && pB) {
      linePositions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    }
  }

  const centerCart = horizontalToCartesian(centerAltDeg + 2.0, centerAzDeg, radius);

  return {
    displayName: cleanName,
    starPositions: new Float32Array(starPositions),
    starSizes: new Float32Array(starSizes),
    starColors: new Float32Array(starColors),
    starPhases: new Float32Array(starPhases),
    starHeroes: new Float32Array(starHeroes),
    linePositions: new Float32Array(linePositions),
    centerDirection: new THREE.Vector3(centerCart.x, centerCart.y, centerCart.z).normalize()
  };
}

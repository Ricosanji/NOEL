import { clamp, createPRNG, degToRad, hashString, radToDeg } from './math.js';

/**
 * Danh mục ~90 ngôi sao sáng thực tế trên bầu trời (RA giờ, Dec độ, Mag biểu kiến, B-V color index)
 */
export const BRIGHT_STARS = [
  { id: 'sirius', name: 'Sirius', ra: 6.7525, dec: -16.7161, mag: -1.46, bv: 0.0 },
  { id: 'canopus', name: 'Canopus', ra: 6.3992, dec: -52.6957, mag: -0.74, bv: 0.15 },
  { id: 'rigil_kent', name: 'Rigil Kentaurus', ra: 14.6601, dec: -60.834, mag: -0.27, bv: 0.71 },
  { id: 'arcturus', name: 'Arcturus', ra: 14.261, dec: 19.1824, mag: -0.05, bv: 1.23 },
  { id: 'vega', name: 'Vega', ra: 18.6156, dec: 38.7837, mag: 0.03, bv: 0.0 },
  { id: 'capella', name: 'Capella', ra: 5.2782, dec: 45.998, mag: 0.08, bv: 0.8 },
  { id: 'rigel', name: 'Rigel', ra: 5.2423, dec: -8.2016, mag: 0.13, bv: -0.03 },
  { id: 'procyon', name: 'Procyon', ra: 7.655, dec: 5.225, mag: 0.34, bv: 0.42 },
  { id: 'achernar', name: 'Achernar', ra: 1.6286, dec: -57.2368, mag: 0.46, bv: -0.16 },
  { id: 'betelgeuse', name: 'Betelgeuse', ra: 5.9195, dec: 7.4071, mag: 0.5, bv: 1.85 },
  { id: 'hadar', name: 'Hadar', ra: 14.0637, dec: -60.373, mag: 0.61, bv: -0.23 },
  { id: 'altair', name: 'Altair', ra: 19.8464, dec: 8.8683, mag: 0.76, bv: 0.22 },
  { id: 'acrux', name: 'Acrux', ra: 12.4433, dec: -63.099, mag: 0.76, bv: -0.24 },
  { id: 'aldebaran', name: 'Aldebaran', ra: 4.5987, dec: 16.5093, mag: 0.86, bv: 1.54 },
  { id: 'antares', name: 'Antares', ra: 16.4901, dec: -26.432, mag: 0.96, bv: 1.83 },
  { id: 'spica', name: 'Spica', ra: 13.4199, dec: -11.1613, mag: 0.97, bv: -0.23 },
  { id: 'pollux', name: 'Pollux', ra: 7.7553, dec: 28.0262, mag: 1.14, bv: 1.0 },
  { id: 'fomalhaut', name: 'Fomalhaut', ra: 22.9608, dec: -29.6222, mag: 1.16, bv: 0.09 },
  { id: 'deneb', name: 'Deneb', ra: 20.6905, dec: 45.2803, mag: 1.25, bv: 0.09 },
  { id: 'mimosa', name: 'Mimosa', ra: 12.7953, dec: -59.6888, mag: 1.25, bv: -0.23 },
  { id: 'regulus', name: 'Regulus', ra: 10.1395, dec: 11.9672, mag: 1.35, bv: -0.11 },
  { id: 'adhara', name: 'Adhara', ra: 6.9771, dec: -28.9721, mag: 1.5, bv: -0.21 },
  { id: 'castor', name: 'Castor', ra: 7.5767, dec: 31.8883, mag: 1.58, bv: 0.03 },
  { id: 'gacrux', name: 'Gacrux', ra: 12.5194, dec: -57.1132, mag: 1.63, bv: 1.59 },
  { id: 'shaula', name: 'Shaula', ra: 17.5601, dec: -37.1038, mag: 1.63, bv: -0.22 },
  { id: 'bellatrix', name: 'Bellatrix', ra: 5.4189, dec: 6.3497, mag: 1.64, bv: -0.22 },
  { id: 'elnath', name: 'Elnath', ra: 5.4382, dec: 28.6074, mag: 1.65, bv: -0.13 },
  { id: 'miaplacidus', name: 'Miaplacidus', ra: 9.22, dec: -69.7172, mag: 1.68, bv: 0.0 },
  { id: 'alnilam', name: 'Alnilam', ra: 5.6036, dec: -1.2019, mag: 1.69, bv: -0.19 },
  { id: 'alnair', name: 'Alnair', ra: 22.1372, dec: -46.961, mag: 1.74, bv: -0.13 },
  { id: 'alioth', name: 'Alioth', ra: 12.9005, dec: 55.9598, mag: 1.77, bv: -0.02 },
  { id: 'alnitak', name: 'Alnitak', ra: 5.6793, dec: -1.9426, mag: 1.77, bv: -0.21 },
  { id: 'dubhe', name: 'Dubhe', ra: 11.0621, dec: 61.751, mag: 1.79, bv: 1.07 },
  { id: 'mirfak', name: 'Mirfak', ra: 3.4054, dec: 49.8612, mag: 1.79, bv: 0.48 },
  { id: 'wezen', name: 'Wezen', ra: 7.1399, dec: -26.3932, mag: 1.84, bv: 0.68 },
  { id: 'sargas', name: 'Sargas', ra: 17.6219, dec: -42.9978, mag: 1.87, bv: 0.4 },
  { id: 'kaus_aus', name: 'Kaus Australis', ra: 18.4029, dec: -34.3846, mag: 1.85, bv: -0.03 },
  { id: 'avior', name: 'Avior', ra: 8.3752, dec: -59.5095, mag: 1.86, bv: 1.28 },
  { id: 'alkaid', name: 'Alkaid', ra: 13.7923, dec: 49.3133, mag: 1.86, bv: -0.19 },
  { id: 'menkalinan', name: 'Menkalinan', ra: 5.9921, dec: 44.9474, mag: 1.9, bv: 0.03 },
  { id: 'atria', name: 'Atria', ra: 16.8111, dec: -69.0277, mag: 1.92, bv: 1.44 },
  { id: 'alhena', name: 'Alhena', ra: 6.6285, dec: 16.3993, mag: 1.93, bv: 0.0 },
  { id: 'peacock', name: 'Peacock', ra: 20.4275, dec: -56.7351, mag: 1.94, bv: -0.2 },
  { id: 'mirzam', name: 'Mirzam', ra: 6.3783, dec: -17.9559, mag: 1.98, bv: -0.24 },
  { id: 'alphard', name: 'Alphard', ra: 9.4598, dec: -8.6586, mag: 1.98, bv: 1.44 },
  { id: 'polaris', name: 'Polaris', ra: 2.5303, dec: 89.2641, mag: 1.98, bv: 0.6 },
  { id: 'hamal', name: 'Hamal', ra: 2.1195, dec: 23.4624, mag: 2.0, bv: 1.15 },
  { id: 'algieba', name: 'Algieba', ra: 10.3329, dec: 19.8415, mag: 2.01, bv: 1.15 },
  { id: 'diphda', name: 'Diphda', ra: 0.7265, dec: -17.9866, mag: 2.02, bv: 1.02 },
  { id: 'mizar', name: 'Mizar', ra: 13.3987, dec: 54.9254, mag: 2.04, bv: 0.02 },
  { id: 'alpheratz', name: 'Alpheratz', ra: 0.1398, dec: 29.0904, mag: 2.06, bv: -0.11 },
  { id: 'mirach', name: 'Mirach', ra: 1.1622, dec: 35.6206, mag: 2.05, bv: 1.58 },
  { id: 'saiph', name: 'Saiph', ra: 5.7959, dec: -9.6696, mag: 2.09, bv: -0.17 },
  { id: 'kochab', name: 'Kochab', ra: 14.8451, dec: 74.1555, mag: 2.08, bv: 1.47 },
  { id: 'rasalhague', name: 'Rasalhague', ra: 17.5822, dec: 12.56, mag: 2.07, bv: 0.15 },
  { id: 'algol', name: 'Algol', ra: 3.1361, dec: 40.9556, mag: 2.12, bv: -0.05 },
  { id: 'almach', name: 'Almach', ra: 2.065, dec: 42.3297, mag: 2.1, bv: 1.37 },
  { id: 'denebola', name: 'Denebola', ra: 11.8177, dec: 14.5721, mag: 2.14, bv: 0.09 },
  { id: 'gamma_cas', name: 'Gamma Cas', ra: 0.9451, dec: 60.7167, mag: 2.15, bv: -0.15 },
  { id: 'suhail', name: 'Suhail', ra: 9.1333, dec: -43.4326, mag: 2.21, bv: 1.66 },
  { id: 'mintaka', name: 'Mintaka', ra: 5.5334, dec: -0.2991, mag: 2.23, bv: -0.22 },
  { id: 'sadr', name: 'Sadr', ra: 20.3705, dec: 40.2567, mag: 2.23, bv: 0.68 },
  { id: 'schedar', name: 'Schedar', ra: 0.6751, dec: 56.5373, mag: 2.24, bv: 1.17 },
  { id: 'caph', name: 'Caph', ra: 0.1529, dec: 59.1498, mag: 2.28, bv: 0.34 },
  { id: 'eltanin', name: 'Eltanin', ra: 17.9434, dec: 51.4889, mag: 2.23, bv: 1.52 },
  { id: 'merak', name: 'Merak', ra: 11.0307, dec: 56.3824, mag: 2.37, bv: -0.02 },
  { id: 'enif', name: 'Enif', ra: 21.7364, dec: 9.875, mag: 2.39, bv: 1.53 },
  { id: 'scheat', name: 'Scheat', ra: 23.0629, dec: 28.0828, mag: 2.42, bv: 1.67 },
  { id: 'phecda', name: 'Phecda', ra: 11.8972, dec: 53.6948, mag: 2.44, bv: 0.0 },
  { id: 'gienah', name: 'Gienah Cyg', ra: 20.7702, dec: 33.9703, mag: 2.48, bv: 1.03 },
  { id: 'markab', name: 'Markab', ra: 23.0793, dec: 15.2053, mag: 2.49, bv: -0.04 },
  { id: 'menkar', name: 'Menkar', ra: 3.038, dec: 4.0897, mag: 2.53, bv: 1.64 },
  { id: 'sabik', name: 'Sabik', ra: 17.173, dec: -15.7249, mag: 2.43, bv: 0.06 },
  { id: 'aludra', name: 'Aludra', ra: 7.4016, dec: -29.3031, mag: 2.45, bv: -0.08 },
  { id: 'ruchbah', name: 'Ruchbah', ra: 1.4302, dec: 60.2353, mag: 2.68, bv: 0.13 },
  { id: 'alcyone', name: 'Alcyone', ra: 3.7914, dec: 24.1051, mag: 2.87, bv: -0.09 },
  { id: 'albireo', name: 'Albireo', ra: 19.512, dec: 27.9597, mag: 3.05, bv: 1.13 },
  { id: 'pherkad', name: 'Pherkad', ra: 15.3455, dec: 71.834, mag: 3.05, bv: 0.05 },
  { id: 'delta_cyg', name: 'Fawaris', ra: 19.7496, dec: 45.1308, mag: 2.87, bv: -0.03 },
  { id: 'megrez', name: 'Megrez', ra: 12.257, dec: 57.0326, mag: 3.31, bv: 0.08 },
  { id: 'segin', name: 'Segin', ra: 1.9066, dec: 63.6701, mag: 3.37, bv: -0.15 },
  { id: 'algenib', name: 'Algenib', ra: 0.2206, dec: 15.1836, mag: 2.83, bv: -0.23 }
];

/**
 * Các đường nối chòm sao mùa đông thực tế (Orion, Đại Hùng, Thiên Hậu, Thiên Nga)
 */
export const REAL_ASTERISMS = [
  // Orion
  ['betelgeuse', 'bellatrix'],
  ['betelgeuse', 'alnitak'],
  ['bellatrix', 'mintaka'],
  ['mintaka', 'alnilam'],
  ['alnilam', 'alnitak'],
  ['alnitak', 'saiph'],
  ['mintaka', 'rigel'],
  ['saiph', 'rigel'],
  // Big Dipper (Ursa Major)
  ['dubhe', 'merak'],
  ['merak', 'phecda'],
  ['phecda', 'megrez'],
  ['megrez', 'dubhe'],
  ['megrez', 'alioth'],
  ['alioth', 'mizar'],
  ['mizar', 'alkaid'],
  // Cassiopeia
  ['caph', 'schedar'],
  ['schedar', 'gamma_cas'],
  ['gamma_cas', 'ruchbah'],
  ['ruchbah', 'segin'],
  // Cygnus (Northern Cross)
  ['deneb', 'sadr'],
  ['sadr', 'albireo'],
  ['delta_cyg', 'sadr'],
  ['sadr', 'gienah']
];

export function dateToJulianDate(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const ms = Number.isNaN(date.getTime()) ? Date.now() : date.getTime();
  return ms / 86400000 + 2440587.5;
}

export function computeGMST(jd) {
  const d = jd - 2451545.0;
  const gmst = 280.46061837 + 360.98564736629 * d;
  return ((gmst % 360) + 360) % 360;
}

export function computeLST(jd, lonDeg) {
  const lst = computeGMST(jd) + lonDeg;
  return ((lst % 360) + 360) % 360;
}

export function equatorialToHorizontal(raHours, decDeg, lstDeg, latDeg) {
  const raDeg = raHours * 15.0;
  const haRad = degToRad(lstDeg - raDeg);
  const decRad = degToRad(decDeg);
  const latRad = degToRad(latDeg);

  const sinAlt =
    Math.sin(decRad) * Math.sin(latRad) +
    Math.cos(decRad) * Math.cos(latRad) * Math.cos(haRad);
  const altRad = Math.asin(clamp(sinAlt, -1, 1));

  const cosAlt = Math.max(1e-6, Math.cos(altRad));
  const cosAz =
    (Math.sin(decRad) - Math.sin(altRad) * Math.sin(latRad)) /
    (cosAlt * Math.cos(latRad));
  let azRad = Math.acos(clamp(cosAz, -1, 1));
  if (Math.sin(haRad) > 0) {
    azRad = Math.PI * 2 - azRad;
  }

  return {
    altDeg: radToDeg(altRad),
    azDeg: radToDeg(azRad)
  };
}

export function horizontalToCartesian(altDeg, azDeg, radius) {
  const alt = degToRad(altDeg);
  const az = degToRad(azDeg);
  const cosAlt = Math.cos(alt);
  return {
    x: radius * cosAlt * Math.sin(az),
    y: radius * Math.sin(alt),
    z: -radius * cosAlt * Math.cos(az)
  };
}

export function bvToRGB(bv) {
  const t = clamp(bv, -0.4, 2.0);
  let r;
  let g;
  let b;
  if (t < 0.0) {
    const k = (t + 0.4) / 0.4;
    r = 0.64 + 0.24 * k;
    g = 0.78 + 0.16 * k;
    b = 1.0;
  } else if (t < 0.5) {
    const k = t / 0.5;
    r = 0.88 + 0.12 * k;
    g = 0.94 + 0.04 * k;
    b = 1.0 - 0.1 * k;
  } else if (t < 1.2) {
    const k = (t - 0.5) / 0.7;
    r = 1.0;
    g = 0.98 - 0.16 * k;
    b = 0.9 - 0.28 * k;
  } else {
    const k = (t - 1.2) / 0.8;
    r = 1.0;
    g = 0.82 - 0.22 * k;
    b = 0.62 - 0.24 * k;
  }
  return [r, g, b];
}

/**
 * Tạo dữ liệu bầu trời sao thật theo ngày kỷ niệm và tọa độ người quan sát
 */
export function buildAnniversarySkyData(
  dateStr,
  location = { lat: 21.0285, lon: 105.8542 },
  radius = 92,
  extraStarCount = 1300
) {
  const jd = dateToJulianDate(dateStr);
  const lstDeg = computeLST(jd, location.lon ?? 105.8542);
  const latDeg = location.lat ?? 21.0285;

  const brightPosById = new Map();
  const visibleStars = [];

  for (let i = 0; i < BRIGHT_STARS.length; i += 1) {
    const star = BRIGHT_STARS[i];
    const { altDeg, azDeg } = equatorialToHorizontal(
      star.ra,
      star.dec,
      lstDeg,
      latDeg
    );

    if (altDeg < -6) continue;

    const pos = horizontalToCartesian(altDeg, azDeg, radius);
    const magFactor = clamp((3.6 - star.mag) / 4.8, 0.22, 1.15);
    const size = 2.6 + magFactor * 4.4;
    const rgb = bvToRGB(star.bv);

    visibleStars.push({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      size,
      r: rgb[0],
      g: rgb[1],
      b: rgb[2],
      phase: (i * 1.37) % (Math.PI * 2),
      hero: star.mag < 0.9 ? 0.55 : 0.15
    });

    brightPosById.set(star.id, pos);
  }

  // Tạo thêm sao nền thiên hà ổn định theo seed ngày kỷ niệm
  const prng = createPRNG(hashString(`${dateStr}_${latDeg}_${location.lon}`));
  for (let i = 0; i < extraStarCount; i += 1) {
    const u = prng();
    const v = prng();
    const theta = u * Math.PI * 2;
    // Phân bố từ đường chân trời (-8 deg) lên thiên đỉnh
    const altDeg = -8 + Math.asin(clamp(v * 0.985, 0, 1)) * (180 / Math.PI) * 0.98;
    const azDeg = radToDeg(theta);
    const pos = horizontalToCartesian(altDeg, azDeg, radius + (prng() - 0.5) * 3.0);

    // Tập trung nhẹ dải Ngân Hà nghiêng trên nền trời
    const milkyBand = Math.exp(-Math.pow((altDeg - 36 - Math.sin(theta * 2.0) * 18) / 22, 2));
    const size = 0.85 + prng() * (1.45 + milkyBand * 0.95);
    const tintPick = prng();
    const rgb =
      tintPick < 0.28
        ? [0.76, 0.86, 1.0]
        : tintPick < 0.82
          ? [0.98, 0.96, 0.92]
          : [1.0, 0.88, 0.72];

    visibleStars.push({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      size,
      r: rgb[0],
      g: rgb[1],
      b: rgb[2],
      phase: prng() * Math.PI * 2,
      hero: 0.0
    });
  }

  const total = visibleStars.length;
  const positions = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const colors = new Float32Array(total * 3);
  const phases = new Float32Array(total);
  const heroes = new Float32Array(total);

  for (let i = 0; i < total; i += 1) {
    const s = visibleStars[i];
    positions[i * 3] = s.x;
    positions[i * 3 + 1] = s.y;
    positions[i * 3 + 2] = s.z;
    sizes[i] = s.size;
    colors[i * 3] = s.r;
    colors[i * 3 + 1] = s.g;
    colors[i * 3 + 2] = s.b;
    phases[i] = s.phase;
    heroes[i] = s.hero;
  }

  // Nối các đường chòm sao thực tế nếu cả 2 đầu đều ở trên chân trời
  const asterismVerts = [];
  for (let i = 0; i < REAL_ASTERISMS.length; i += 1) {
    const [idA, idB] = REAL_ASTERISMS[i];
    const pA = brightPosById.get(idA);
    const pB = brightPosById.get(idB);
    if (pA && pB) {
      asterismVerts.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    }
  }

  return {
    positions,
    sizes,
    colors,
    phases,
    heroes,
    asterismPositions: new Float32Array(asterismVerts),
    meta: {
      jd,
      lstDeg,
      visibleBrightCount: brightPosById.size,
      totalStars: total
    }
  };
}

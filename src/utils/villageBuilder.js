import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createIceLakeMaterial } from '../shaders/iceLakeShader.js';
import { createSnowGlobeGlassMaterial } from '../shaders/snowGlobeGlassShader.js';
import { normalizeNameForStars } from './constellationBuilder.js';
import { createPRNG, smoothstep } from './math.js';
import { buildRealisticHeroTree, createSculptedPineGeometries } from './treeBuilder.js';

function createNameplateTexture(nameText) {
  const w = 512;
  const h = 96;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#7d5b24');
  grad.addColorStop(0.28, '#e8c474');
  grad.addColorStop(0.5, '#fff0c2');
  grad.addColorStop(0.75, '#cfa04c');
  grad.addColorStop(1, '#6f4e1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(42, 26, 8, 0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#231606';
  ctx.font = '600 17px "Be Vietnam Pro", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BẦU TRỜI CỦA HAI TA', w * 0.5, h * 0.34);

  ctx.font = 'italic 700 26px Georgia, serif';
  ctx.fillText(`✦ ${nameText} ✦`, w * 0.5, h * 0.68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 240, 198, 1)');
  grad.addColorStop(0.28, 'rgba(246, 200, 118, 0.65)');
  grad.addColorStop(0.65, 'rgba(220, 155, 70, 0.16)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tạo quả cầu tuyết pha lê khổng lồ với ngôi làng Bắc Âu low-poly, hồ băng phản chiếu,
 * rừng thông tuyết bằng InstancedMesh và 5 chiếc đèn lồng tương tác.
 */
export function buildSnowGlobeVillage() {
  const root = new THREE.Group();
  const prng = createPRNG('aurora_noel_village_v1');

  const materials = {
    pedestalDark: new THREE.MeshStandardMaterial({
      color: '#121521',
      roughness: 0.36,
      metalness: 0.45
    }),
    pedestalGold: new THREE.MeshStandardMaterial({
      color: '#e6c27a',
      roughness: 0.25,
      metalness: 0.88,
      emissive: '#4d3612',
      emissiveIntensity: 0.32
    }),
    snowGround: new THREE.MeshStandardMaterial({
      color: '#dce8f8',
      roughness: 0.88,
      metalness: 0.04
    }),
    chaletWall: new THREE.MeshStandardMaterial({
      color: '#2d242a',
      roughness: 0.82,
      metalness: 0.08
    }),
    chaletRoofSnow: new THREE.MeshStandardMaterial({
      color: '#eef5ff',
      roughness: 0.78,
      metalness: 0.05
    }),
    stone: new THREE.MeshStandardMaterial({
      color: '#465066',
      roughness: 0.9,
      metalness: 0.06
    }),
    timber: new THREE.MeshStandardMaterial({
      color: '#3f2c22',
      roughness: 0.85,
      metalness: 0.05
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: '#ffd894',
      emissive: '#ffb85c',
      emissiveIntensity: 2.35,
      roughness: 0.3
    }),
    pineTrunk: new THREE.MeshStandardMaterial({
      color: '#3a271d',
      roughness: 0.9
    }),
    pineFoliage: new THREE.MeshStandardMaterial({
      color: '#13312d',
      roughness: 0.82,
      metalness: 0.04
    }),
    pineSnow: new THREE.MeshStandardMaterial({
      color: '#eaf3ff',
      roughness: 0.76
    }),
    crimson: new THREE.MeshStandardMaterial({
      color: '#b8293d',
      roughness: 0.65
    }),
    carrot: new THREE.MeshStandardMaterial({
      color: '#f27c24',
      roughness: 0.6
    }),
    icicle: new THREE.MeshStandardMaterial({
      color: '#c9e8ff',
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78
    })
  };

  // 1. Đế quả cầu tuyết sang trọng (LatheGeometry)
  const lathePoints = [
    new THREE.Vector2(0.0, -1.65),
    new THREE.Vector2(3.62, -1.65),
    new THREE.Vector2(3.74, -1.42),
    new THREE.Vector2(3.48, -1.16),
    new THREE.Vector2(3.26, -0.92),
    new THREE.Vector2(3.38, -0.58),
    new THREE.Vector2(3.98, -0.18),
    new THREE.Vector2(4.06, 0.0),
    new THREE.Vector2(3.92, 0.05),
    new THREE.Vector2(0.0, 0.05)
  ];
  const pedestalGeo = new THREE.LatheGeometry(lathePoints, 48);
  const pedestalMesh = new THREE.Mesh(pedestalGeo, materials.pedestalDark);
  pedestalMesh.receiveShadow = true;
  root.add(pedestalMesh);

  // Vòng viền vàng ánh kim trên đế
  const ringConfigs = [
    { radius: 4.02, tube: 0.065, y: 0.02 },
    { radius: 3.36, tube: 0.042, y: -0.64 },
    { radius: 3.68, tube: 0.05, y: -1.42 }
  ];
  ringConfigs.forEach((rc) => {
    const ringGeo = new THREE.TorusGeometry(rc.radius, rc.tube, 14, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, materials.pedestalGold);
    ring.position.y = rc.y;
    root.add(ring);
  });

  // Bảng đồng ánh kim khắc tên người thương ôm sát mặt trước đế quả cầu
  const plateTex = createNameplateTexture(normalizeNameForStars(CONFIG.NAME));
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.28,
    metalness: 0.78
  });
  const plateMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(3.38, 3.31, 0.34, 32, 1, true, -0.44, 0.88),
    plateMat
  );
  plateMesh.position.y = -0.78;
  root.add(plateMesh);

  // 2. Địa hình tuyết bên trong quả cầu (có hõm hồ băng ở phía trước)
  const terrainRadius = 3.92;
  const terrainGeo = new THREE.CircleGeometry(terrainRadius, 56, 0, Math.PI * 2);
  terrainGeo.rotateX(-Math.PI / 2);

  // Chia lưới thêm bằng Ring/Cylinder top hoặc displace trực tiếp trên CylinderGeometry nhiều vòng
  terrainGeo.dispose();
  const discGeo = new THREE.CylinderGeometry(terrainRadius, terrainRadius, 0.14, 56, 14, false);
  const posAttr = discGeo.attributes.position;

  const getTerrainHeight = (x, z) => {
    const r = Math.sqrt(x * x + z * z);
    const edgeDrop = 1.0 - smoothstep(3.15, terrainRadius, r);

    // Đồi thông phía sau và hai bên
    const backHill = Math.exp(-((x + 0.1) * (x + 0.1) * 0.22 + (z + 1.95) * (z + 1.95) * 0.32)) * 0.92;
    const leftRidge = Math.exp(-((x + 2.15) * (x + 2.15) * 0.42 + (z + 0.45) * (z + 0.45) * 0.35)) * 0.48;
    const rightRidge = Math.exp(-((x - 2.05) * (x - 2.05) * 0.42 + (z + 0.2) * (z + 0.2) * 0.35)) * 0.42;

    // Lòng hồ băng hình oval ở trung tâm-trước (0, 0.55)
    const lx = (x - 0.05) / 1.48;
    const lz = (z - 0.65) / 1.08;
    const lakeDist = Math.sqrt(lx * lx + lz * lz);
    const lakeBasin = (1.0 - smoothstep(0.62, 1.18, lakeDist)) * 0.26;

    const undulation = Math.sin(x * 1.45) * Math.cos(z * 1.35) * 0.05;
    return Math.max(-0.04, (0.14 + backHill + leftRidge + rightRidge + undulation) * edgeDrop - lakeBasin);
  };

  for (let i = 0; i < posAttr.count; i += 1) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    if (vy > 0) {
      posAttr.setY(i, getTerrainHeight(vx, vz));
    } else {
      posAttr.setY(i, -0.02);
    }
  }
  discGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(discGeo, materials.snowGround);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 3. Hồ băng phản chiếu cực quang & ánh đèn làng
  const iceLakeMat = createIceLakeMaterial();
  const lakeGeo = new THREE.CircleGeometry(1.42, 42);
  lakeGeo.rotateX(-Math.PI / 2);
  lakeGeo.scale(1.06, 1.0, 0.78);
  const lakeMesh = new THREE.Mesh(lakeGeo, iceLakeMat);
  lakeMesh.position.set(0.05, 0.055, 0.65);
  root.add(lakeMesh);

  // 4. Làng tuyết Bắc Âu low-poly (nhà gỗ mái tuyết + tháp chuông + cầu đá)
  const villageGroup = new THREE.Group();
  root.add(villageGroup);

  const chimneyTops = [];
  const createChalet = ({ x, z, rotY = 0, w = 0.56, h = 0.42, d = 0.52, hasChimney = true }) => {
    const chalet = new THREE.Group();
    const baseY = getTerrainHeight(x, z) - 0.02;
    chalet.position.set(x, baseY, z);
    chalet.rotation.y = rotY;

    // Nền móng đá cắm sâu xuống sườn đồi để không bị hở chân góc nhà
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.06, 0.24, d * 1.06),
      materials.stone
    );
    plinth.position.y = -0.1;
    chalet.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.chaletWall);
    body.position.y = h * 0.5;
    chalet.add(body);

    const eaveCornice = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.1, 0.036, d * 1.1),
      materials.timber
    );
    eaveCornice.position.y = h;
    chalet.add(eaveCornice);

    const roofHeight = h * 0.78;
    const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.84, roofHeight, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, materials.chaletRoofSnow);
    roof.position.y = h + roofHeight * 0.49;
    chalet.add(roof);

    // Cửa sổ mặt trước tách biệt hoàn toàn với cửa chính, kèm khung chữ thập
    const winGeo = new THREE.PlaneGeometry(w * 0.19, h * 0.26);
    const winPositions = [-w * 0.29, w * 0.29];
    const mullionVGeo = new THREE.BoxGeometry(0.014, h * 0.27, 0.012);
    const mullionHGeo = new THREE.BoxGeometry(w * 0.2, 0.014, 0.012);

    winPositions.forEach((wx) => {
      const win = new THREE.Mesh(winGeo, materials.windowGlow);
      win.position.set(wx, h * 0.62, d * 0.506);
      chalet.add(win);

      const mv = new THREE.Mesh(mullionVGeo, materials.timber);
      mv.position.set(wx, h * 0.62, d * 0.513);
      const mh = new THREE.Mesh(mullionHGeo, materials.timber);
      mh.position.set(wx, h * 0.62, d * 0.513);
      chalet.add(mv, mh);
    });

    // Cửa gỗ chính & tay nắm đồng
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.19, h * 0.42, 0.03),
      materials.timber
    );
    door.position.set(0, h * 0.21, d * 0.506);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 6, 6),
      materials.pedestalGold
    );
    knob.position.set(w * 0.055, h * 0.22, d * 0.525);
    chalet.add(door, knob);

    // Nhũ băng pha lê gắn sát dưới diềm mái trước
    const icicleGeo = new THREE.ConeGeometry(0.016, 0.068, 5);
    icicleGeo.rotateX(Math.PI);
    for (let k = -2; k <= 2; k += 1) {
      const ic = new THREE.Mesh(icicleGeo, materials.icicle);
      ic.position.set(k * w * 0.21, h - 0.042, d * 0.52);
      chalet.add(ic);
    }

    // Cửa sổ hai mặt hông
    const winSideR = new THREE.Mesh(winGeo, materials.windowGlow);
    winSideR.rotation.y = Math.PI / 2;
    winSideR.position.set(w * 0.506, h * 0.56, 0);
    const winSideL = new THREE.Mesh(winGeo, materials.windowGlow);
    winSideL.rotation.y = -Math.PI / 2;
    winSideL.position.set(-w * 0.506, h * 0.56, 0);
    chalet.add(winSideR, winSideL);

    if (hasChimney) {
      const cx = w * 0.22;
      const cz = -d * 0.15;
      const chH = roofHeight * 0.78;
      const chY = h + roofHeight * 0.46;
      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.17, chH, w * 0.17),
        materials.stone
      );
      chimney.position.set(cx, chY, cz);
      const chCap = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.21, 0.03, w * 0.21),
        materials.chaletRoofSnow
      );
      chCap.position.set(cx, chY + chH * 0.5 + 0.01, cz);
      chalet.add(chimney, chCap);

      const sinR = Math.sin(rotY);
      const cosR = Math.cos(rotY);
      chimneyTops.push([
        x + cx * cosR + cz * sinR,
        baseY + chY + chH * 0.5 + 0.04,
        z - cx * sinR + cz * cosR
      ]);
    }

    villageGroup.add(chalet);
  };

  const chalets = [
    { x: -1.18, z: -0.92, rotY: 0.42, w: 0.62, h: 0.44, d: 0.54 },
    { x: -0.45, z: -1.24, rotY: 0.12, w: 0.56, h: 0.4, d: 0.5 },
    { x: 1.02, z: -0.96, rotY: -0.45, w: 0.64, h: 0.46, d: 0.56 },
    { x: 1.72, z: -0.32, rotY: -0.85, w: 0.52, h: 0.38, d: 0.48 },
    { x: -1.96, z: 0.22, rotY: 0.92, w: 0.54, h: 0.39, d: 0.48 },
    { x: 1.85, z: 0.94, rotY: -1.35, w: 0.5, h: 0.36, d: 0.46 },
    { x: -1.78, z: 1.15, rotY: 1.25, w: 0.48, h: 0.36, d: 0.45 }
  ];
  chalets.forEach(createChalet);

  // Tháp chuông Giáng Sinh biểu tượng + nền móng đá
  const chapel = new THREE.Group();
  const chapelY = getTerrainHeight(-0.88, -1.42) - 0.03;
  chapel.position.set(-0.88, chapelY, -1.42);
  chapel.rotation.y = 0.32;

  const chapelPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.56), materials.stone);
  chapelPlinth.position.y = -0.1;
  chapel.add(chapelPlinth);

  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.05, 0.5), materials.chaletWall);
  towerBody.position.y = 0.525;
  chapel.add(towerBody);

  const spireGeo = new THREE.ConeGeometry(0.42, 0.85, 4);
  spireGeo.rotateY(Math.PI / 4);
  const spire = new THREE.Mesh(spireGeo, materials.chaletRoofSnow);
  spire.position.y = 1.44;
  chapel.add(spire);

  const lancetWin = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.42), materials.windowGlow);
  lancetWin.position.set(0, 0.65, 0.255);
  chapel.add(lancetWin);

  const finialStar = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.085, 0),
    materials.pedestalGold
  );
  finialStar.position.y = 1.94;
  chapel.add(finialStar);
  villageGroup.add(chapel);

  // Cối xay gió Giáng Sinh xoay nhẹ trên sườn đồi phía đông + nền móng đá
  const windmill = new THREE.Group();
  const wmX = 1.62;
  const wmZ = -1.28;
  windmill.position.set(wmX, getTerrainHeight(wmX, wmZ) - 0.02, wmZ);
  windmill.rotation.y = -0.48;

  const wmPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.22, 8), materials.stone);
  wmPlinth.position.y = -0.1;
  windmill.add(wmPlinth);

  const wmTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 0.88, 8),
    materials.stone
  );
  wmTower.position.y = 0.44;
  windmill.add(wmTower);

  const wmRoof = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.32, 8),
    materials.chaletRoofSnow
  );
  wmRoof.position.y = 1.02;
  windmill.add(wmRoof);

  const wmWin = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.14), materials.windowGlow);
  wmWin.position.set(0, 0.42, 0.205);
  windmill.add(wmWin);

  const windmillHub = new THREE.Group();
  windmillHub.position.set(0, 0.78, 0.2);
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), materials.pedestalGold);
  windmillHub.add(hubCap);

  const bladeGeo = new THREE.BoxGeometry(0.05, 0.44, 0.015);
  const bladeTrimGeo = new THREE.BoxGeometry(0.08, 0.34, 0.01);
  for (let b = 0; b < 4; b += 1) {
    const arm = new THREE.Group();
    arm.rotation.z = (b * Math.PI) / 2;
    const spar = new THREE.Mesh(bladeGeo, materials.timber);
    spar.position.y = 0.24;
    const sail = new THREE.Mesh(bladeTrimGeo, materials.chaletRoofSnow);
    sail.position.set(0.04, 0.27, 0.008);
    arm.add(spar, sail);
    windmillHub.add(arm);
  }
  windmill.add(windmillHub);
  villageGroup.add(windmill);

  // Hai người tuyết dễ thương bên bờ hồ băng
  const snowmen = [];
  const interactiveTargets = [];
  const toyHitGeo = new THREE.SphereGeometry(0.42, 8, 8);
  const toyHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  const addToyTarget = (parent, toyType, pos = [0, 0.25, 0], scale = 1) => {
    const hm = new THREE.Mesh(toyHitGeo, toyHitMat);
    hm.position.set(...pos);
    hm.scale.setScalar(scale);
    hm.userData = { toyType };
    parent.add(hm);
    interactiveTargets.push(hm);
  };

  addToyTarget(chapel, 'chapel', [0, 0.9, 0], 1.25);
  addToyTarget(windmill, 'windmill', [0, 0.65, 0], 1.15);
  addToyTarget(lakeMesh, 'lake', [0, 0.2, 0], 1.8);

  const createSnowman = (sx, sz, rotY) => {
    const sm = new THREE.Group();
    const baseY = getTerrainHeight(sx, sz) - 0.02;
    sm.position.set(sx, baseY, sz);
    sm.rotation.y = rotY;

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), materials.chaletRoofSnow);
    b1.position.y = 0.09;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), materials.chaletRoofSnow);
    b2.position.y = 0.23;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), materials.chaletRoofSnow);
    b3.position.y = 0.34;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.016, 6, 12), materials.crimson);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.29;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.055, 6), materials.carrot);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.34, 0.072);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 10), materials.pedestalDark);
    hatBrim.position.y = 0.39;
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.07, 10), materials.pedestalDark);
    hatTop.position.y = 0.43;

    sm.add(b1, b2, b3, scarf, nose, hatBrim, hatTop);
    addToyTarget(sm, 'snowman', [0, 0.26, 0], 0.9);
    villageGroup.add(sm);
    snowmen.push({ group: sm, baseY });
  };
  createSnowman(-1.12, 0.92, 0.65);
  createSnowman(0.95, 1.38, -0.55);

  // Cây thông Giáng Sinh chân thực giữa quảng trường làng
  const villageTree = buildRealisticHeroTree({ scale: 0.25, withGifts: true, withBase: false });
  villageTree.group.position.set(0.24, getTerrainHeight(0.24, -0.78) - 0.02, -0.78);
  addToyTarget(villageTree.group, 'village_tree', [0, 2.2, 0], 4.2);
  villageGroup.add(villageTree.group);

  // 6 Đèn đường cổ tích quanh lối đi & đống lửa trại ấm áp bên bờ hồ
  const lampCoords = [
    [-0.95, -0.52],
    [-0.18, -0.95],
    [0.68, -0.58],
    [1.35, 0.16],
    [-1.48, 0.42],
    [-0.45, 1.68]
  ];
  const lampPostGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.26, 6);
  const lampBulbGeo = new THREE.SphereGeometry(0.032, 6, 6);
  lampCoords.forEach(([lx, lz]) => {
    const post = new THREE.Mesh(lampPostGeo, materials.pedestalDark);
    const y = getTerrainHeight(lx, lz);
    post.position.set(lx, y + 0.12, lz);
    const bulb = new THREE.Mesh(lampBulbGeo, materials.windowGlow);
    bulb.position.set(lx, y + 0.26, lz);
    villageGroup.add(post, bulb);
  });

  // Đống lửa trại bập bùng bên bờ hồ băng
  const campfire = new THREE.Group();
  campfire.position.set(-0.88, getTerrainHeight(-0.88, 1.44), 1.44);
  for (let i = 0; i < 4; i += 1) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 5), materials.timber);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i * Math.PI) / 4;
    log.position.y = 0.015;
    campfire.add(log);
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffae42', transparent: true, opacity: 0.92 });
  const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), flameMat);
  flame1.position.y = 0.08;
  const flame2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.028, 0.1, 6),
    new THREE.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: 0.95 })
  );
  flame2.position.y = 0.07;
  campfire.add(flame1, flame2);
  villageGroup.add(campfire);

  // Tàu hỏa hơi nước Bắc Âu chi tiết: Đường ray đôi bằng thép + 56 tà vẹt gỗ
  const trackPts = [];
  const trackSegs = 28;
  for (let i = 0; i < trackSegs; i += 1) {
    const a = (i / trackSegs) * Math.PI * 2;
    const rx = Math.cos(a) * 2.68;
    const rz = Math.sin(a) * 2.58;
    trackPts.push(new THREE.Vector3(rx, getTerrainHeight(rx, rz) + 0.045, rz));
  }
  const trainCurve = new THREE.CatmullRomCurve3(trackPts, true, 'centripetal', 0.5);

  const leftRailPts = [];
  const rightRailPts = [];
  const railSamples = 56;
  const rPtTmp = new THREE.Vector3();
  const rTanTmp = new THREE.Vector3();
  for (let i = 0; i < railSamples; i += 1) {
    const u = i / railSamples;
    trainCurve.getPointAt(u, rPtTmp);
    trainCurve.getTangentAt(u, rTanTmp);
    const lenXZ = Math.max(0.0001, Math.hypot(rTanTmp.x, rTanTmp.z));
    const rightX = -rTanTmp.z / lenXZ;
    const rightZ = rTanTmp.x / lenXZ;
    leftRailPts.push(new THREE.Vector3(rPtTmp.x - rightX * 0.055, rPtTmp.y, rPtTmp.z - rightZ * 0.055));
    rightRailPts.push(new THREE.Vector3(rPtTmp.x + rightX * 0.055, rPtTmp.y, rPtTmp.z + rightZ * 0.055));
  }
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#9db0c8',
    roughness: 0.28,
    metalness: 0.88
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b2030',
    roughness: 0.45,
    metalness: 0.65
  });
  const coalMat = new THREE.MeshStandardMaterial({
    color: '#12151e',
    roughness: 0.72,
    metalness: 0.25
  });
  const tailGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff5270',
    emissive: '#ff2b4e',
    emissiveIntensity: 2.6,
    roughness: 0.2
  });

  const leftRailCurve = new THREE.CatmullRomCurve3(leftRailPts, true, 'centripetal', 0.5);
  const rightRailCurve = new THREE.CatmullRomCurve3(rightRailPts, true, 'centripetal', 0.5);
  villageGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(leftRailCurve, 84, 0.01, 5, true), steelMat),
    new THREE.Mesh(new THREE.TubeGeometry(rightRailCurve, 84, 0.01, 5, true), steelMat)
  );

  const tieCount = 56;
  const tieGeo = new THREE.BoxGeometry(0.18, 0.018, 0.036);
  const tiesInst = new THREE.InstancedMesh(tieGeo, materials.timber, tieCount);
  tiesInst.frustumCulled = false;
  const tieDummy = new THREE.Object3D();
  const tiePos = new THREE.Vector3();
  const tieLook = new THREE.Vector3();
  for (let t = 0; t < tieCount; t += 1) {
    const u = t / tieCount;
    trainCurve.getPointAt(u, tiePos);
    trainCurve.getPointAt((u + 0.01) % 1, tieLook);
    tieDummy.position.set(tiePos.x, tiePos.y - 0.012, tiePos.z);
    tieDummy.lookAt(tieLook.x, tieLook.y - 0.012, tieLook.z);
    tieDummy.updateMatrix();
    tiesInst.setMatrixAt(t, tieDummy.matrix);
  }
  tiesInst.instanceMatrix.needsUpdate = true;
  villageGroup.add(tiesInst);

  // Bánh xe lửa chung (trục X để xoay quanh X khi tàu chạy dọc +Z)
  const wheelGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.018, 6);
  hubGeo.rotateZ(Math.PI / 2);
  const trainWheels = [];

  const attachWheelPair = (parent, zPos, radiusScale = 1.0) => {
    [-0.055, 0.055].forEach((wx) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.032 * radiusScale, zPos);
      wg.scale.setScalar(radiusScale);
      wg.add(new THREE.Mesh(wheelGeo, materials.crimson), new THREE.Mesh(hubGeo, materials.pedestalGold));
      parent.add(wg);
      trainWheels.push(wg);
    });
  };

  // 1. Đầu máy hơi nước cổ điển (Lò hơi đen viền đồng thau + buồng lái đỏ + thanh truyền động)
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.028, 0.36), ironMat);
  chassis.position.set(0, 0.048, 0.01);
  loco.add(chassis);

  // Lưỡi gạt tuyết mũi tàu & 2 bộ giảm chấn đỏ
  const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.085, 4), ironMat);
  cowcatcher.rotation.set(Math.PI * 0.45, Math.PI * 0.25, 0);
  cowcatcher.position.set(0, 0.04, 0.205);
  loco.add(cowcatcher);

  const bufGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.024, 6);
  bufGeo.rotateX(Math.PI / 2);
  [-0.04, 0.04].forEach((bx) => {
    const buf = new THREE.Mesh(bufGeo, materials.crimson);
    buf.position.set(bx, 0.052, 0.195);
    loco.add(buf);
  });

  // Lò hơi & 3 đai đồng thau sáng bóng
  const boilerGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.23, 12);
  boilerGeo.rotateX(Math.PI / 2);
  const locoBoiler = new THREE.Mesh(boilerGeo, ironMat);
  locoBoiler.position.set(0, 0.115, 0.045);
  loco.add(locoBoiler);

  const bandGeo = new THREE.TorusGeometry(0.062, 0.006, 6, 16);
  [-0.025, 0.045, 0.115].forEach((bz) => {
    const band = new THREE.Mesh(bandGeo, materials.pedestalGold);
    band.position.set(0, 0.115, bz);
    loco.add(band);
  });

  // Nắp lò trước + đèn pha vàng + vòm hơi nước + ống khói loe
  const steamDome = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), materials.pedestalGold);
  steamDome.position.set(0, 0.175, 0.015);
  const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), materials.pedestalGold);
  bellDome.position.set(0, 0.172, 0.075);
  const locoFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.016, 0.095, 8), ironMat);
  locoFunnel.position.set(0, 0.205, 0.13);
  const funnelRim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.006, 6, 12), materials.pedestalGold);
  funnelRim.rotation.x = Math.PI / 2;
  funnelRim.position.set(0, 0.25, 0.13);
  const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.036), materials.pedestalGold);
  lampHousing.position.set(0, 0.155, 0.168);
  const locoLamp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), materials.windowGlow);
  locoLamp.position.set(0, 0.155, 0.188);
  loco.add(steamDome, bellDome, locoFunnel, funnelRim, lampHousing, locoLamp);

  // Buồng lái đỏ + 2 cửa sổ hông sáng đèn + mái vòm phủ tuyết
  const locoCab = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.14, 0.125), materials.crimson);
  locoCab.position.set(0, 0.13, -0.115);
  const cabRoofBase = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.024, 0.148), materials.pedestalGold);
  cabRoofBase.position.set(0, 0.208, -0.115);
  const cabRoofSnow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.14), materials.chaletRoofSnow);
  cabRoofSnow.position.set(0, 0.226, -0.115);
  const cabWinGeo = new THREE.PlaneGeometry(0.062, 0.052);
  [-0.072, 0.072].forEach((cx) => {
    const cw = new THREE.Mesh(cabWinGeo, materials.windowGlow);
    cw.rotation.y = cx > 0 ? Math.PI / 2 : -Math.PI / 2;
    cw.position.set(cx, 0.148, -0.115);
    loco.add(cw);
  });
  loco.add(locoCab, cabRoofBase, cabRoofSnow);

  // 3 cặp bánh xe đầu máy + 2 thanh truyền động (side rods)
  attachWheelPair(loco, 0.125, 0.92);
  attachWheelPair(loco, 0.02, 1.08);
  attachWheelPair(loco, -0.09, 1.08);

  const sideRods = [];
  const rodGeo = new THREE.BoxGeometry(0.008, 0.01, 0.19);
  [-0.066, 0.066].forEach((rx) => {
    const rod = new THREE.Mesh(rodGeo, steelMat);
    rod.position.set(rx, 0.035, -0.02);
    loco.add(rod);
    sideRods.push({ mesh: rod, baseX: rx });
  });

  addToyTarget(loco, 'train', [0, 0.14, 0], 0.9);
  villageGroup.add(loco);

  // 2. Toa than đá (Coal Tender) nối ngay sau đầu máy
  const tender = new THREE.Group();
  const tenderChassis = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.024, 0.19), ironMat);
  tenderChassis.position.y = 0.044;
  const tenderBody = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.085, 0.18), materials.crimson);
  tenderBody.position.y = 0.098;
  const tenderTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.19), materials.pedestalGold);
  tenderTrim.position.y = 0.142;
  const coalPile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.056, 1), coalMat);
  coalPile.scale.set(1.0, 0.55, 1.25);
  coalPile.position.y = 0.145;
  tender.add(tenderChassis, tenderBody, tenderTrim, coalPile);
  attachWheelPair(tender, 0.055, 0.85);
  attachWheelPair(tender, -0.055, 0.85);
  villageGroup.add(tender);

  // 3. Hai toa khách cổ điển (cửa sổ chia 3 ô sáng ấm + sọc vàng + mái vòm tuyết + đèn đuôi đỏ)
  const carriages = [];
  const carWinGeo = new THREE.PlaneGeometry(0.054, 0.048);
  for (let c = 0; c < 2; c += 1) {
    const car = new THREE.Group();
    const carChassis = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.024, 0.29), ironMat);
    carChassis.position.y = 0.044;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.138, 0.115, 0.275),
      c === 0 ? materials.pineFoliage : materials.crimson
    );
    body.position.y = 0.112;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.014, 0.28), materials.pedestalGold);
    stripe.position.y = 0.082;
    const roofBase = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.295), materials.pedestalGold);
    roofBase.position.y = 0.178;
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.022, 0.285), materials.chaletRoofSnow);
    roofSnow.position.y = 0.198;

    // 3 ô cửa sổ ấm áp hai bên toa
    [-0.082, 0, 0.082].forEach((wz) => {
      [-0.07, 0.07].forEach((wx) => {
        const w = new THREE.Mesh(carWinGeo, materials.windowGlow);
        w.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
        w.position.set(wx, 0.122, wz);
        car.add(w);
      });
    });

    car.add(carChassis, body, stripe, roofBase, roofSnow);
    attachWheelPair(car, 0.09, 0.85);
    attachWheelPair(car, -0.09, 0.85);

    // Lan can & đèn lồng đỏ ở đuôi toa cuối cùng
    if (c === 1) {
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.042, 0.014), materials.pedestalGold);
      balcony.position.set(0, 0.076, -0.148);
      const tailLamp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), tailGlowMat);
      tailLamp.position.set(0, 0.125, -0.146);
      car.add(balcony, tailLamp);
    }

    villageGroup.add(car);
    carriages.push(car);
  }

  // Khói hơi nước bồng bềnh từ ống khói đầu tàu hỏa (InstancedMesh)
  const steamCount = 16;
  const steamGeo = new THREE.SphereGeometry(0.038, 7, 7);
  const steamMat = new THREE.MeshBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.36, depthWrite: false });
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, steamCount);
  steamInst.frustumCulled = false;
  const steamPuffs = [];
  const trainDummy = new THREE.Object3D();
  for (let i = 0; i < steamCount; i += 1) {
    trainDummy.position.set(0, -10, 0);
    trainDummy.scale.setScalar(0.001);
    trainDummy.updateMatrix();
    steamInst.setMatrixAt(i, trainDummy.matrix);
    steamPuffs.push({ x: 0, y: -10, z: 0, vx: 0, vz: 0, life: (i / steamCount) * 0.95, maxLife: 0.95 });
  }
  steamInst.instanceMatrix.needsUpdate = true;
  villageGroup.add(steamInst);

  // Hai người trượt băng lướt vòng số 8 trên mặt hồ băng
  const skaters = [];
  const skaterDefs = [
    { coatColor: '#365b9c', phase: 0, speed: 0.55 },
    { coatColor: '#a6344c', phase: Math.PI, speed: 0.55 }
  ];
  skaterDefs.forEach((sd) => {
    const sk = new THREE.Group();
    const coat = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: sd.coatColor, roughness: 0.6 })
    );
    coat.position.y = 0.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), materials.chaletRoofSnow);
    head.position.y = 0.21;
    const lanternTiny = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), materials.windowGlow);
    lanternTiny.position.set(0.045, 0.12, 0.045);
    sk.add(coat, head, lanternTiny);
    root.add(sk);
    skaters.push({ group: sk, phase: sd.phase, speed: sd.speed });
  });

  // Cầu đá & gỗ nhỏ bắc qua vịnh hồ băng (có 4 trụ gỗ cắm xuống bờ)
  const bridge = new THREE.Group();
  bridge.position.set(1.12, 0.14, 0.58);
  bridge.rotation.y = -0.35;
  const deckGeo = new THREE.BoxGeometry(0.84, 0.06, 0.3);
  const deck = new THREE.Mesh(deckGeo, materials.timber);
  deck.position.y = 0.06;
  bridge.add(deck);
  const railGeo = new THREE.BoxGeometry(0.84, 0.08, 0.04);
  const rail1 = new THREE.Mesh(railGeo, materials.timber);
  rail1.position.set(0, 0.15, 0.13);
  const rail2 = rail1.clone();
  rail2.position.z = -0.13;
  const postBridgeGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.28, 6);
  [
    [-0.34, -0.05, 0.12],
    [0.34, -0.05, 0.12],
    [-0.34, -0.05, -0.12],
    [0.34, -0.05, -0.12]
  ].forEach(([px, py, pz]) => {
    const leg = new THREE.Mesh(postBridgeGeo, materials.timber);
    leg.position.set(px, py, pz);
    bridge.add(leg);
  });
  bridge.add(rail1, rail2);
  villageGroup.add(bridge);

  // Dây đèn lễ hội nhỏ ấm áp nối quanh quảng trường
  const garlandPoints = [
    new THREE.Vector3(-1.18, getTerrainHeight(-1.18, -0.92) + 0.42, -0.92),
    new THREE.Vector3(-0.45, getTerrainHeight(-0.45, -1.24) + 0.38, -1.24),
    new THREE.Vector3(0.35, getTerrainHeight(0.35, -1.1) + 0.3, -1.1),
    new THREE.Vector3(1.02, getTerrainHeight(1.02, -0.96) + 0.42, -0.96)
  ];
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPoints);
  const bulbGeo = new THREE.SphereGeometry(0.028, 6, 6);
  for (let i = 0; i <= 18; i += 1) {
    const pt = garlandCurve.getPoint(i / 18);
    const bulb = new THREE.Mesh(bulbGeo, materials.windowGlow);
    bulb.position.copy(pt);
    villageGroup.add(bulb);
  }

  // 5. Rừng thông phủ tuyết tỉa tán rủ chân thực bằng InstancedMesh (3 draw calls duy nhất)
  const treeCount = 42;
  const { trunkGeo, foliageGeo: pineLowerGeo, snowCapGeo: pineSnowGeo } =
    createSculptedPineGeometries();

  const trunksInst = new THREE.InstancedMesh(trunkGeo, materials.pineTrunk, treeCount);
  const pinesInst = new THREE.InstancedMesh(pineLowerGeo, materials.pineFoliage, treeCount);
  const snowCapsInst = new THREE.InstancedMesh(pineSnowGeo, materials.pineSnow, treeCount);

  const dummy = new THREE.Object3D();
  let placed = 0;
  let attempts = 0;

  while (placed < treeCount && attempts < 850) {
    attempts += 1;
    const angle = prng() * Math.PI * 2;
    const radius = 1.48 + prng() * 2.05;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;

    // Tránh lòng hồ phía trước
    const lx = (tx - 0.05) / 1.65;
    const lz = (tz - 0.65) / 1.25;
    if (lx * lx + lz * lz < 1.08) continue;

    // Tránh quá sát mặt trước để không che tầm nhìn hồ băng & làng
    if (tz > 1.72 && Math.abs(tx) < 1.25) continue;

    // Tránh hành lang đường ray tàu hỏa (ellipse 2.68 x 2.58)
    const trackNorm = Math.hypot(tx / 2.68, tz / 2.58);
    if (Math.abs(trackNorm - 1.0) < 0.18) continue;

    // Tránh nhà, tháp chuông, cối xay gió, cây thông trung tâm, người tuyết, lửa trại & 5 đèn lồng
    let tooClose = false;
    for (let c = 0; c < chalets.length; c += 1) {
      const ch = chalets[c];
      if (Math.hypot(tx - ch.x, tz - ch.z) < 0.68) {
        tooClose = true;
        break;
      }
    }
    if (Math.hypot(tx + 0.88, tz + 1.42) < 0.78) tooClose = true; // Chapel
    if (Math.hypot(tx - 1.62, tz + 1.28) < 0.62) tooClose = true; // Windmill
    if (Math.hypot(tx - 0.24, tz + 0.78) < 0.72) tooClose = true; // Village tree
    if (Math.hypot(tx - 1.12, tz - 0.58) < 0.72) tooClose = true; // Bridge
    if (Math.hypot(tx + 0.88, tz - 1.44) < 0.5) tooClose = true; // Campfire
    if (Math.hypot(tx + 1.12, tz - 0.92) < 0.5 || Math.hypot(tx - 0.95, tz - 1.38) < 0.5) tooClose = true;
    for (let lIdx = 0; lIdx < CONFIG.LANTERNS.length; lIdx += 1) {
      const [lanX, , lanZ] = CONFIG.LANTERNS[lIdx].position;
      if (Math.hypot(tx - lanX, tz - lanZ) < 0.58) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const ty = getTerrainHeight(tx, tz) - 0.03;
    const scale = 0.72 + prng() * 0.78;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, prng() * Math.PI * 2, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    trunksInst.setMatrixAt(placed, dummy.matrix);
    pinesInst.setMatrixAt(placed, dummy.matrix);
    snowCapsInst.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }

  trunksInst.count = placed;
  pinesInst.count = placed;
  snowCapsInst.count = placed;
  trunksInst.instanceMatrix.needsUpdate = true;
  pinesInst.instanceMatrix.needsUpdate = true;
  snowCapsInst.instanceMatrix.needsUpdate = true;
  root.add(trunksInst, pinesInst, snowCapsInst);

  // 6. 5 chiếc đèn lồng tương tác trong làng
  const glowTex = createSoftGlowTexture();
  const lanterns = [];
  const lanternHitTargets = [];

  const postGeo = new THREE.CylinderGeometry(0.02, 0.026, 0.38, 6);
  const coreGeo = new THREE.OctahedronGeometry(0.095, 1);
  const capGeo = new THREE.ConeGeometry(0.14, 0.09, 6);
  const hitGeo = new THREE.SphereGeometry(0.52, 10, 10);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false
  });

  CONFIG.LANTERNS.forEach((def, idx) => {
    const [lx, lyOffset, lz] = def.position;
    const groundY = getTerrainHeight(lx, lz);

    const group = new THREE.Group();
    group.position.set(lx, groundY, lz);

    const post = new THREE.Mesh(postGeo, materials.pedestalDark);
    post.position.y = 0.19;
    group.add(post);

    const lanternHead = new THREE.Group();
    lanternHead.position.y = 0.36 + lyOffset * 0.25;
    group.add(lanternHead);

    const coreMat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.color,
      emissiveIntensity: 2.6,
      roughness: 0.2
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    lanternHead.add(core);

    const cap = new THREE.Mesh(capGeo, materials.pedestalGold);
    cap.position.y = 0.11;
    lanternHead.add(cap);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.012, 6, 12),
      materials.pedestalGold
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.08;
    lanternHead.add(rim);

    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: def.color,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Sprite(spriteMat);
    halo.scale.set(0.78, 0.78, 1);
    lanternHead.add(halo);

    // Hit sphere vô hình đủ lớn để chạm dễ dàng trên điện thoại
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.copy(lanternHead.position);
    hitMesh.userData = { lanternId: def.id, index: idx };
    group.add(hitMesh);
    lanternHitTargets.push(hitMesh);

    root.add(group);
    lanterns.push({
      id: def.id,
      index: idx,
      def,
      group,
      head: lanternHead,
      baseHeadY: lanternHead.position.y,
      coreMat,
      haloMat: spriteMat,
      halo,
      hitMesh,
      visited: false
    });
  });

  // 7. Vòm pha lê quả cầu tuyết
  const glassMat = createSnowGlobeGlassMaterial();
  const glassGeo = new THREE.SphereGeometry(4.18, 48, 36);
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.y = 1.05;
  glassMesh.renderOrder = 10;
  root.add(glassMesh);

  let trainU = 0.12;
  let crankAngle = 0;
  let trainBoost = 0;
  let windmillBoost = 0;
  let skaterBoost = 0;
  let chapelBoost = 0;
  const trainPosTmp = new THREE.Vector3();
  const trainTanTmp = new THREE.Vector3();
  const funnelLocalOffset = new THREE.Vector3(0, 0.265, 0.13);
  const funnelWorldTmp = new THREE.Vector3();

  // Định hướng toa tàu theo tiếp tuyến không gian cục bộ (tránh lỗi lookAt world-space của root)
  const orientTrainUnit = (unit, uVal) => {
    const u = ((uVal % 1.0) + 1.0) % 1.0;
    trainCurve.getPointAt(u, trainPosTmp);
    trainCurve.getTangentAt(u, trainTanTmp);
    unit.position.set(trainPosTmp.x, trainPosTmp.y + 0.008, trainPosTmp.z);
    const pitch = -Math.asin(Math.max(-0.35, Math.min(0.35, trainTanTmp.y)));
    const yaw = Math.atan2(trainTanTmp.x, trainTanTmp.z);
    unit.rotation.set(pitch, yaw, 0, 'YXZ');
  };

  // Đặt vị trí chuẩn ngay ở frame 0
  orientTrainUnit(loco, trainU);
  orientTrainUnit(tender, trainU - 0.022);
  orientTrainUnit(carriages[0], trainU - 0.047);
  orientTrainUnit(carriages[1], trainU - 0.075);

  return {
    root,
    lanterns,
    lanternHitTargets,
    interactiveTargets,
    chimneyTops,
    iceLakeMat,
    glassMat,
    triggerToyReaction(toyType) {
      if (toyType === 'train') trainBoost = 3.5;
      else if (toyType === 'windmill') windmillBoost = 3.4;
      else if (toyType === 'lake') skaterBoost = 3.4;
      else if (toyType === 'chapel') chapelBoost = 3.0;
      else if (toyType === 'village_tree') villageTree.pulseWave();
      else if (toyType === 'snowman') {
        snowmen.forEach((s, idx) => {
          gsap.killTweensOf(s.group.position);
          gsap.killTweensOf(s.group.rotation);
          gsap.fromTo(
            s.group.position,
            { y: s.baseY },
            { y: s.baseY + 0.18, duration: 0.24, yoyo: true, repeat: 3, delay: idx * 0.08, ease: 'power2.out' }
          );
          gsap.to(s.group.rotation, { y: s.group.rotation.y + Math.PI * 2, duration: 0.85, ease: 'back.out(1.2)' });
        });
      }
    },
    update(dt, elapsed) {
      if (trainBoost > 0) trainBoost = Math.max(0, trainBoost - dt);
      if (windmillBoost > 0) windmillBoost = Math.max(0, windmillBoost - dt);
      if (skaterBoost > 0) skaterBoost = Math.max(0, skaterBoost - dt);
      if (chapelBoost > 0) chapelBoost = Math.max(0, chapelBoost - dt);

      windmillHub.rotation.z += dt * (0.85 + windmillBoost * 1.15);
      finialStar.rotation.y += dt * (0.9 + chapelBoost * 2.2);
      finialStar.scale.setScalar(1.0 + (chapelBoost > 0 ? Math.sin(elapsed * 12) * 0.2 + 0.25 : 0));

      // Cây thông giữa quảng trường & đống lửa trại bập bùng
      villageTree.update(dt, elapsed);
      const flicker = 0.85 + Math.sin(elapsed * 17.0) * 0.18 + Math.cos(elapsed * 23.0) * 0.1;
      flame1.scale.set(1, flicker, 1);
      flame2.scale.set(1, 0.85 + Math.cos(elapsed * 21.0) * 0.22, 1);

      // Tàu hỏa hơi nước + toa than + 2 toa khách + bánh xe & thanh truyền động
      const trainSpeed = 0.044 + (trainBoost > 0 ? 0.062 : 0);
      trainU = (trainU + dt * trainSpeed) % 1.0;
      crankAngle += dt * trainSpeed * 185.0;

      orientTrainUnit(loco, trainU);
      orientTrainUnit(tender, trainU - 0.022);
      const carOffsets = [0.047, 0.075];
      for (let c = 0; c < carriages.length; c += 1) {
        orientTrainUnit(carriages[c], trainU - carOffsets[c]);
      }

      for (let w = 0; w < trainWheels.length; w += 1) {
        trainWheels[w].rotation.x = crankAngle;
      }
      for (let r = 0; r < sideRods.length; r += 1) {
        const sr = sideRods[r];
        sr.mesh.position.set(
          sr.baseX,
          0.035 + Math.sin(crankAngle) * 0.012,
          -0.02 + Math.cos(crankAngle) * 0.012
        );
      }

      // Khói hơi nước bốc lên tản nhẹ tự nhiên từ đỉnh ống khói đầu tàu
      funnelWorldTmp.copy(funnelLocalOffset).applyQuaternion(loco.quaternion).add(loco.position);
      for (let i = 0; i < steamCount; i += 1) {
        const sp = steamPuffs[i];
        sp.life += dt * (trainBoost > 0 ? 1.55 : 1.0);
        if (sp.life >= sp.maxLife) {
          sp.life = 0;
          sp.x = funnelWorldTmp.x + (Math.random() - 0.5) * 0.025;
          sp.y = funnelWorldTmp.y;
          sp.z = funnelWorldTmp.z + (Math.random() - 0.5) * 0.025;
          sp.vx = (Math.random() - 0.5) * 0.16;
          sp.vz = (Math.random() - 0.5) * 0.16;
        } else {
          sp.x += sp.vx * dt;
          sp.y += dt * 0.34;
          sp.z += sp.vz * dt;
        }
        const frac = sp.life / sp.maxLife;
        if (sp.y < -5) {
          trainDummy.position.set(0, -10, 0);
          trainDummy.scale.setScalar(0.001);
        } else {
          trainDummy.position.set(sp.x, sp.y, sp.z);
          trainDummy.scale.setScalar(Math.max(0.05, (0.38 + frac * 0.85) * (1 - frac * 0.72)));
        }
        trainDummy.updateMatrix();
        steamInst.setMatrixAt(i, trainDummy.matrix);
      }
      steamInst.instanceMatrix.needsUpdate = true;

      // Hai người trượt băng lượn vòng số 8 dịu dàng trên mặt hồ (0.05, 0.65)
      const skMul = skaterBoost > 0 ? 1.85 : 1.0;
      for (let i = 0; i < skaters.length; i += 1) {
        const s = skaters[i];
        const a = elapsed * s.speed * skMul + s.phase;
        const x = 0.05 + Math.sin(a) * 0.88;
        const z = 0.65 + Math.sin(a * 2.0) * 0.44;
        const dx = Math.cos(a) * 0.88 * s.speed * skMul;
        const dz = Math.cos(a * 2.0) * 0.88 * s.speed * skMul;
        s.group.position.set(x, 0.06, z);
        s.group.rotation.y = Math.atan2(dx, dz) + (skaterBoost > 0 ? elapsed * 8.0 : 0);
        s.group.rotation.z = Math.sin(a * 2.0) * 0.08;
      }
    },
    dispose() {
      glowTex.dispose();
      plateTex.dispose();
      villageTree.dispose();
      snowmen.forEach((s) => {
        gsap.killTweensOf(s.group.position);
        gsap.killTweensOf(s.group.rotation);
      });
      root.traverse((obj) => {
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
  };
}

import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createHandwritingRevealMaterial } from '../shaders/handwritingRevealShader.js';
import { createSnowParticlesMaterial } from '../shaders/snowParticlesShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { normalizeNameForStars } from '../utils/constellationBuilder.js';
import { damp } from '../utils/math.js';
import { BaseScene } from './BaseScene.js';

function buildSpreadTexts() {
  const name = CONFIG.NAME;
  const cardPhoto1 = CONFIG.CARD_PHOTOS?.[0] || CONFIG.PHOTOS?.[0];
  const cardPhoto2 = CONFIG.CARD_PHOTOS?.[1] || CONFIG.PHOTOS?.[1];
  return [
    {
      pageLabel: 'Trang 1 / 3 · Khởi Đầu',
      greeting: `Gửi ${name},`,
      message: CONFIG.MESSAGE,
      footer: `✦ Đêm Giáng Sinh · ${normalizeNameForStars(name)} ✦`,
      photoCaption: `Chòm sao ${normalizeNameForStars(name)}`,
      photoDate: '24 · 12',
      palette: ['#102348', '#22586c']
    },
    {
      pageLabel: 'Trang 2 / 3 · Ký Ức Ấm',
      greeting: `Nhớ những đêm đông,`,
      message:
        `Dưới bầu trời đầy sao và ánh đèn vàng ấm áp, từng bước chân bên ${name} đều hóa thành một mảnh ký ức lấp lánh không thể nào quên.`,
      footer: '✦ Giữ mãi ánh sáng của hai ta ✦',
      photoCaption: cardPhoto1?.caption || 'Phố Đèn Vàng Đêm Đông',
      photoDate: cardPhoto1?.date || 'Kỷ Niệm',
      photoUrl: cardPhoto1?.url || null,
      photoFocusY: typeof cardPhoto1?.focusY === 'number' ? cardPhoto1.focusY : 0.5,
      palette: ['#241638', '#4c2c5c']
    },
    {
      pageLabel: 'Trang 3 / 3 · Lời Hứa',
      greeting: `Mãi bên ${name},`,
      message:
        `Chúc ${name} một mùa Giáng Sinh bình yên, dịu dàng và thật nhiều nụ cười. Dù bao mùa tuyết nữa qua đi, bầu trời này vẫn luôn dành riêng cho em.`,
      footer: '✦ Yêu Em Hơn Cả Ngàn Ánh Sao ✦',
      photoCaption: cardPhoto2?.caption || 'Dưới Dải Cực Quang',
      photoDate: cardPhoto2?.date || 'Mãi Mãi',
      photoUrl: cardPhoto2?.url || null,
      photoFocusY: typeof cardPhoto2?.focusY === 'number' ? cardPhoto2.focusY : 0.5,
      palette: ['#0c2238', '#1b5064']
    }
  ];
}

function createCalligraphyTexture(spread) {
  const w = 512;
  const h = 768;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#1b0e08';
  ctx.textAlign = 'center';
  ctx.font = 'italic 700 34px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(spread.greeting, w / 2, 118);

  ctx.font = '600 23px "Be Vietnam Pro", Georgia, sans-serif';
  const words = spread.message.split(/\s+/);
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > w - 108) {
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  let y = 194;
  for (let i = 0; i < Math.min(lines.length, 9); i += 1) {
    ctx.fillText(lines[i], w / 2, y);
    y += 46;
  }

  ctx.fillStyle = '#754612';
  ctx.font = '700 21px "Be Vietnam Pro", Georgia, sans-serif';
  ctx.fillText(spread.footer, w / 2, h - 88);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function paintPolaroidArt(ctx, w, h, spread, loadedImg = null) {
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.45, 420);
  bg.addColorStop(0, '#f9f4e8');
  bg.addColorStop(1, '#e8dcc2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(184, 139, 66, 0.58)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.strokeStyle = 'rgba(184, 139, 66, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  // Khung ảnh Polaroid nghệ thuật ở giữa trang trái
  const fx = 68;
  const fy = 128;
  const fw = w - 136;
  const fh = 380;

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(30, 18, 8, 0.2)';
  ctx.shadowBlur = 14;
  ctx.fillRect(fx - 14, fy - 14, fw + 28, fh + 92);
  ctx.shadowBlur = 0;

  if (loadedImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fw, fh);
    ctx.clip();
    const scale = Math.max(fw / loadedImg.width, fh / loadedImg.height);
    const dw = loadedImg.width * scale;
    const dh = loadedImg.height * scale;
    const focusY = typeof spread.photoFocusY === 'number' ? spread.photoFocusY : 0.5;
    ctx.drawImage(loadedImg, fx + (fw - dw) * 0.5, fy + (fh - dh) * focusY, dw, dh);
    ctx.restore();
  } else {
    const [c1, c2] = spread.palette;
    const pGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
    pGrad.addColorStop(0, c1);
    pGrad.addColorStop(1, c2);
    ctx.fillStyle = pGrad;
    ctx.fillRect(fx, fy, fw, fh);

    for (let s = 0; s < 36; s += 1) {
      const sx = fx + 18 + ((s * 97) % (fw - 36));
      const sy = fy + 18 + ((s * 61) % (fh - 110));
      ctx.fillStyle = s % 4 === 0 ? '#ffe59c' : 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(sx, sy, (s % 2) + 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ffe5a3';
    ctx.textAlign = 'center';
    ctx.font = '600 44px Georgia, serif';
    ctx.fillText('✦', w * 0.5, fy + fh * 0.44);
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(spread.photoDate, w * 0.5, fy + fh * 0.62);
  }

  ctx.strokeStyle = 'rgba(184, 139, 66, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(fx, fy, fw, fh);

  ctx.fillStyle = '#3b2416';
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 22px Georgia, serif';
  ctx.fillText(spread.photoCaption.slice(0, 30), w * 0.5, fy + fh + 44);

  ctx.fillStyle = '#8a5d24';
  ctx.font = '600 18px Georgia, serif';
  ctx.fillText('Chạm trang phải để lật trang mới ›', w * 0.5, h - 66);
}

function createLeftSpreadTexture(spread, idx) {
  const w = 512;
  const h = 768;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  ctx.scale(scale, scale);

  if (idx === 0) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.45, 420);
    bg.addColorStop(0, '#f9f4e8');
    bg.addColorStop(1, '#e8dcc2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(184, 139, 66, 0.58)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.strokeStyle = 'rgba(184, 139, 66, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    ctx.strokeStyle = 'rgba(168, 122, 48, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#c89236';
    ctx.font = '600 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', w * 0.5, h * 0.42);

    ctx.fillStyle = '#2f1f14';
    ctx.font = '600 26px "Be Vietnam Pro", Georgia, serif';
    ctx.fillText('BẦU TRỜI CỦA HAI TA', w * 0.5, 132);

    ctx.fillStyle = '#7c531e';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Đêm Giáng Sinh Kỷ Niệm', w * 0.5, 178);

    ctx.fillStyle = '#3a2417';
    ctx.font = 'italic 600 28px Georgia, serif';
    ctx.fillText(`Chòm sao ${normalizeNameForStars(CONFIG.NAME)}`, w * 0.5, h * 0.68);

    ctx.fillStyle = 'rgba(104, 72, 32, 0.85)';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Chạm trang phải để lật mở tiếp ›', w * 0.5, h * 0.78);
  } else {
    paintPolaroidArt(ctx, w, h, spread, null);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  if (spread.photoUrl && idx > 0) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      paintPolaroidArt(ctx, w, h, spread, img);
      tex.needsUpdate = true;
    };
    img.src = spread.photoUrl;
  }

  return tex;
}

export class PopupCardScene extends BaseScene {
  constructor(context) {
    super(context);
    this.hud = context.hud;
    this.audio = context.audio;
    this.scene.background = new THREE.Color('#040815');

    this.spreads = buildSpreadTexts();
    this.currentSpread = 0;
    this.isTurning = false;

    this.cardGroup = new THREE.Group();
    this.leftPageHinge = new THREE.Group();
    this.rightPageHinge = new THREE.Group();
    this.turningLeafHinge = new THREE.Group();
    this.popDioramas = [];

    this.leftTextures = [];
    this.rightTextures = [];
    this.leftFaceMat = null;
    this.turningFrontMat = null;
    this.turningBackMat = null;
    this.handwritingMat = null;
    this.starMat = null;
    this.auroraMat = null;
    this.snowMat = null;

    this.hitTargets = [];
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  async init() {
    if (this.context.engine && this.context.engine.envMap) {
      this.scene.environment = this.context.engine.envMap;
    }
    this._setupLights();
    this._buildSkyAndSnow();
    this._buildPopupBook();
    this._mountHud();

    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.addEventListener('pointerup', this._onPointerUp);
    }

    this.camera.position.set(0, 1.85, 5.4);
    this.camera.lookAt(0, 0.18, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#9cc4ff', '#22263c', 1.15));
    const warm = new THREE.PointLight('#ffd48a', 3.4, 15);
    warm.position.set(0, 2.2, 3.6);
    const frontFill = new THREE.PointLight('#e8f4ff', 2.2, 14);
    frontFill.position.set(-1.5, 1.4, 4.2);
    this.scene.add(warm, frontFill);
  }

  _buildSkyAndSnow() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 78, 650);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.72, phase: 1.8, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(42, 16, 24, 8), this.auroraMat);
    aurora.position.set(0, 8.5, -24);
    this.scene.add(aurora);

    const snowCount = 160;
    const quad = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(snowCount * 4);
    for (let i = 0; i < snowCount; i += 1) {
      seeds[i * 4] = Math.random();
      seeds[i * 4 + 1] = Math.random() * Math.PI * 2;
      seeds[i * 4 + 2] = Math.random();
      seeds[i * 4 + 3] = 0.5 + Math.random() * 0.7;
    }
    quad.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.snowMat = createSnowParticlesMaterial({
      size: 0.08,
      opacity: 0.72,
      areaRadius: 6.5,
      areaHeight: 8.5,
      yOffset: 1.4,
      fallSpeed: 0.55,
      globeClip: 0.0
    });
    const inst = new THREE.InstancedMesh(quad, this.snowMat, snowCount);
    inst.frustumCulled = false;
    const id = new THREE.Matrix4();
    for (let i = 0; i < snowCount; i += 1) inst.setMatrixAt(i, id);
    inst.instanceMatrix.needsUpdate = true;
    this.scene.add(inst);
  }

  _buildDioramas(goldMat) {
    // 1. Mô hình Pop-Up 0: Cây thông 3 tầng có tuyết, đèn vàng & hộp quà sáng rực
    const d0 = new THREE.Group();
    const pineMat = new THREE.MeshStandardMaterial({
      color: '#1b6e56',
      emissive: '#08291e',
      emissiveIntensity: 0.45,
      roughness: 0.6
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f2f7ff', roughness: 0.72 });
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 0.16, 7),
      new THREE.MeshStandardMaterial({ color: '#543422', roughness: 0.85 })
    );
    trunk.position.y = 0.08;
    const tBase = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 8), pineMat);
    tBase.position.y = 0.28;
    const tBaseSnow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.2, 8), snowMat);
    tBaseSnow.position.y = 0.39;
    const tMid = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 8), pineMat);
    tMid.position.y = 0.52;
    const tMidSnow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 8), snowMat);
    tMidSnow.position.y = 0.61;
    const tTop = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 8), pineMat);
    tTop.position.y = 0.72;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldMat);
    star.position.y = 0.94;
    const ornamentMat = new THREE.MeshBasicMaterial({ color: '#ffe59c' });
    const oGeo = new THREE.SphereGeometry(0.026, 6, 6);
    [
      [0.2, 0.26, 0.16],
      [-0.18, 0.3, 0.16],
      [0.14, 0.5, 0.12],
      [-0.12, 0.54, 0.12],
      [0, 0.68, 0.1]
    ].forEach(([ox, oy, oz]) => {
      const orb = new THREE.Mesh(oGeo, ornamentMat);
      orb.position.set(ox, oy, oz);
      d0.add(orb);
    });
    const g1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.1, 0.13),
      new THREE.MeshStandardMaterial({ color: '#c82e46', roughness: 0.45 })
    );
    g1.position.set(-0.22, 0.05, 0.16);
    const g2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.12, 0.11),
      new THREE.MeshStandardMaterial({ color: '#2b7699', roughness: 0.45 })
    );
    g2.position.set(0.21, 0.06, 0.14);
    d0.add(trunk, tBase, tBaseSnow, tMid, tMidSnow, tTop, star, g1, g2);

    // 2. Mô hình Pop-Up 1: Ngôi nhà gỗ tuyết ấm áp & vầng trăng sao
    const d1 = new THREE.Group();
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.28, 0.34),
      new THREE.MeshStandardMaterial({ color: '#4d3228', roughness: 0.72 })
    );
    wall.position.y = 0.15;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 4), snowMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.4;
    const winGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffd98e',
      emissive: '#ffb84d',
      emissiveIntensity: 2.0
    });
    const wFront = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), winGlowMat);
    wFront.position.set(0, 0.15, 0.175);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), winGlowMat);
    moon.position.set(-0.24, 0.7, -0.06);
    const chimeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), goldMat);
    chimeStar.position.set(0.24, 0.66, -0.05);
    d1.add(wall, roof, wFront, moon, chimeStar);

    // 3. Mô hình Pop-Up 2: Đôi trái tim pha lê & cặp người tuyết đứng trên bục tuyết pop-up
    const d2 = new THREE.Group();
    const snowPad = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.036, 0.36), snowMat);
    snowPad.position.set(0, 0.02, 0.08);
    const hShape = new THREE.Shape();
    hShape.moveTo(0, -0.18);
    hShape.bezierCurveTo(-0.24, -0.01, -0.22, 0.22, -0.09, 0.22);
    hShape.bezierCurveTo(-0.02, 0.22, 0, 0.14, 0, 0.1);
    hShape.bezierCurveTo(0, 0.14, 0.02, 0.22, 0.09, 0.22);
    hShape.bezierCurveTo(0.22, 0.22, 0.24, -0.01, 0, -0.18);
    const hGeo = new THREE.ExtrudeGeometry(hShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
    hGeo.center();

    const hLeft = new THREE.Mesh(
      hGeo,
      new THREE.MeshStandardMaterial({ color: '#ff96ad', emissive: '#e04f70', emissiveIntensity: 1.1, roughness: 0.25 })
    );
    hLeft.position.set(-0.14, 0.44, 0.03);
    hLeft.rotation.z = 0.14;
    const hRight = new THREE.Mesh(
      hGeo,
      new THREE.MeshStandardMaterial({ color: '#8ef5d8', emissive: '#2ec49c', emissiveIntensity: 1.0, roughness: 0.25 })
    );
    hRight.position.set(0.14, 0.44, -0.02);
    hRight.rotation.z = -0.14;

    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 28, Math.PI), goldMat);
    arch.position.set(0, 0.34, -0.04);
    const sm1 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), snowMat);
    sm1.position.set(-0.17, 0.11, 0.15);
    const sm1Head = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), snowMat);
    sm1Head.position.set(-0.17, 0.21, 0.15);
    const sm2 = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), snowMat);
    sm2.position.set(0.17, 0.105, 0.15);
    const sm2Head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), snowMat);
    sm2Head.position.set(0.17, 0.2, 0.15);
    d2.add(snowPad, hLeft, hRight, arch, sm1, sm1Head, sm2, sm2Head);

    [d0, d1, d2].forEach((d, idx) => {
      d.position.set(0, 0.03, -0.88);
      d.scale.set(0.85, 0.01, 0.25);
      d.visible = idx === 0;
      this.cardGroup.add(d);
      this.popDioramas.push(d);
    });
  }

  _buildPopupBook() {
    this.cardGroup.position.set(0, 0.14, 0);
    this.cardGroup.rotation.x = 0.56;
    this.scene.add(this.cardGroup);

    const pageW = 1.62;
    const pageH = 2.38;
    const coverMat = new THREE.MeshStandardMaterial({ color: '#1b2644', roughness: 0.45, metalness: 0.35 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: '#f3ebd8', roughness: 0.8 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2ce82',
      emissive: '#94681c',
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.85
    });

    this.leftTextures = this.spreads.map((sp, idx) => createLeftSpreadTexture(sp, idx));
    this.rightTextures = this.spreads.map((sp) => createCalligraphyTexture(sp));

    // Gáy sách ánh vàng
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, pageH + 0.12, 12), goldMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, -0.015, 0);
    this.cardGroup.add(spine);

    // Trang trái (mở đối xứng -0.16 rad)
    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.08, 0.04, pageH + 0.1), coverMat);
    leftCover.position.set(-pageW * 0.5 - 0.02, -0.03, 0);
    const leftPaper = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.045, pageH), ivoryMat);
    leftPaper.position.set(-pageW * 0.5, 0.012, 0);

    this.leftFaceMat = new THREE.MeshStandardMaterial({ map: this.leftTextures[0], roughness: 0.72 });
    const leftFace = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.06, pageH - 0.06), this.leftFaceMat);
    leftFace.rotation.x = -Math.PI / 2;
    leftFace.position.set(-pageW * 0.5, 0.037, 0);

    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const leftHit = new THREE.Mesh(new THREE.PlaneGeometry(pageW, pageH), hitMat);
    leftHit.rotation.x = -Math.PI / 2;
    leftHit.position.set(-pageW * 0.5, 0.05, 0);
    leftHit.userData = { pageSide: 'left' };
    this.hitTargets.push(leftHit);

    const cornerHolderL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), goldMat);
    cornerHolderL.position.set(-pageW + 0.18, 0.09, pageH * 0.5 - 0.18);
    const cornerFlameL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffe08f' }));
    cornerFlameL.position.set(-pageW + 0.18, 0.19, pageH * 0.5 - 0.18);

    this.leftPageHinge.add(leftCover, leftPaper, leftFace, leftHit, cornerHolderL, cornerFlameL);
    this.leftPageHinge.rotation.z = -2.92;
    this.cardGroup.add(this.leftPageHinge);

    // Trang phải (+0.16 rad) + Shader chữ viết tay
    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.08, 0.04, pageH + 0.1), coverMat);
    rightCover.position.set(pageW * 0.5 + 0.02, -0.03, 0);
    const rightPaper = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.045, pageH), ivoryMat);
    rightPaper.position.set(pageW * 0.5, 0.012, 0);

    this.handwritingMat = createHandwritingRevealMaterial(this.rightTextures[0]);
    const rightFace = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.06, pageH - 0.06), this.handwritingMat);
    rightFace.rotation.x = -Math.PI / 2;
    rightFace.position.set(pageW * 0.5, 0.037, 0);

    const rightHit = new THREE.Mesh(new THREE.PlaneGeometry(pageW, pageH), hitMat);
    rightHit.rotation.x = -Math.PI / 2;
    rightHit.position.set(pageW * 0.5, 0.05, 0);
    rightHit.userData = { pageSide: 'right' };
    this.hitTargets.push(rightHit);

    const cornerHolderR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), goldMat);
    cornerHolderR.position.set(pageW - 0.18, 0.09, pageH * 0.5 - 0.18);
    const cornerFlameR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffe08f' }));
    cornerFlameR.position.set(pageW - 0.18, 0.19, pageH * 0.5 - 0.18);

    this.rightPageHinge.add(rightCover, rightPaper, rightFace, rightHit, cornerHolderR, cornerFlameR);
    this.rightPageHinge.rotation.z = 0.16;
    this.cardGroup.add(this.rightPageHinge);

    // Tờ giấy lật 3D thật ở bản lề giữa (mặt trước & mặt sau không bị lộn ngược)
    const leafGeo = new THREE.BoxGeometry(pageW - 0.03, 0.016, pageH - 0.04);
    const leafBody = new THREE.Mesh(leafGeo, ivoryMat);
    leafBody.position.set(pageW * 0.5, 0, 0);

    this.turningFrontMat = createHandwritingRevealMaterial(this.rightTextures[0]);
    this.turningFrontMat.uniforms.uProgress.value = 1.0;
    const leafFront = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.06, pageH - 0.06), this.turningFrontMat);
    leafFront.rotation.x = -Math.PI / 2;
    leafFront.position.set(pageW * 0.5, 0.011, 0);

    this.turningBackMat = new THREE.MeshStandardMaterial({ map: this.leftTextures[1], roughness: 0.72 });
    const leafBack = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.06, pageH - 0.06), this.turningBackMat);
    leafBack.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI, 0, 'XYZ'));
    leafBack.position.set(pageW * 0.5, -0.011, 0);

    this.turningLeafHinge.position.set(0, 0.052, 0);
    this.turningLeafHinge.add(leafBody, leafFront, leafBack);
    this.turningLeafHinge.visible = false;
    this.cardGroup.add(this.turningLeafHinge);

    this._buildDioramas(goldMat);
  }

  _mountHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Thiệp Sách Nổi 3D',
      levelLabel: this.spreads[this.currentSpread].pageLabel,
      metricLabel: 'Chạm trang phải để lật'
    });
    this.hud.setCustomSlotHtml(`
      <div class="finale-poetic-box glass-panel" style="padding:10px 12px;">
        <div style="display:grid;grid-template-columns:1fr 1fr 1.15fr;gap:8px;">
          <button type="button" class="btn-ghost" style="min-height:48px;padding:8px;" data-action="flip-next">Lật trang ›</button>
          <button type="button" class="btn-ghost" style="min-height:48px;padding:8px;" data-action="replay-ink">Viết lại</button>
          <button type="button" class="btn-gold" style="min-height:48px;padding:8px;" data-action="save-card">Lưu thiệp</button>
        </div>
      </div>
    `);

    const slot = this.hud.getCustomSlotElement();
    slot?.querySelector('[data-action="flip-next"]')?.addEventListener('click', () => {
      this._turnToSpread((this.currentSpread + 1) % this.spreads.length, 1);
    });
    slot?.querySelector('[data-action="replay-ink"]')?.addEventListener('click', () => {
      Haptics.light();
      this._replayInkReveal();
    });
    slot?.querySelector('[data-action="save-card"]')?.addEventListener('click', () => {
      Haptics.lantern();
      this._exportCardImage();
    });
  }

  _onPointerUp(e) {
    if (this.isTurning) return;
    if (this.context.sensors && this.context.sensors.wasDragGesture()) return;
    const canvas = this.context.engine?.canvas;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length === 0) return;

    const side = hits[0].object.userData?.pageSide;
    if (side === 'right') {
      this._turnToSpread((this.currentSpread + 1) % this.spreads.length, 1);
    } else if (side === 'left') {
      this._turnToSpread((this.currentSpread + this.spreads.length - 1) % this.spreads.length, -1);
    }
  }

  _replayInkReveal() {
    if (!this.handwritingMat) return;
    gsap.killTweensOf(this.handwritingMat.uniforms.uProgress);
    this.handwritingMat.uniforms.uProgress.value = 0;
    gsap.to(this.handwritingMat.uniforms.uProgress, {
      value: 1.0,
      duration: 1.9,
      ease: 'power1.inOut'
    });
  }

  _turnToSpread(nextIdx, direction = 1) {
    if (this.isTurning || nextIdx === this.currentSpread) return;
    this.isTurning = true;
    Haptics.lantern();
    if (this.audio) this.audio.playLanternChime(nextIdx);

    const prevIdx = this.currentSpread;
    const prevPop = this.popDioramas[prevIdx];
    const nextPop = this.popDioramas[nextIdx];

    if (this.handwritingMat) {
      gsap.killTweensOf(this.handwritingMat.uniforms.uProgress);
    }

    // Gán ảnh trang trước/sau cho tờ giấy đang lật
    if (direction > 0) {
      this.turningFrontMat.uniforms.uTextTex.value = this.rightTextures[prevIdx];
      this.turningFrontMat.uniforms.uProgress.value = 1.0;
      this.turningBackMat.map = this.leftTextures[nextIdx];
      // Trang phải dưới lộ sẵn trang giấy mới (chưa chạy nét chữ)
      this.handwritingMat.uniforms.uTextTex.value = this.rightTextures[nextIdx];
      this.handwritingMat.uniforms.uProgress.value = 0;
      this.turningLeafHinge.rotation.z = 0.16;
    } else {
      this.turningFrontMat.uniforms.uTextTex.value = this.rightTextures[nextIdx];
      this.turningFrontMat.uniforms.uProgress.value = 1.0;
      this.turningBackMat.map = this.leftTextures[prevIdx];
      this.leftFaceMat.map = this.leftTextures[nextIdx];
      this.leftFaceMat.needsUpdate = true;
      this.turningLeafHinge.rotation.z = Math.PI - 0.16;
    }
    this.turningBackMat.needsUpdate = true;
    this.turningLeafHinge.visible = true;

    let swapped = false;
    const targetRotZ = direction > 0 ? Math.PI - 0.16 : 0.16;

    // 1. Gấp gọn mô hình 3D hiện tại cùng nhịp nhấc tờ trang
    gsap.to(prevPop.scale, {
      y: 0.01,
      z: 0.22,
      duration: 0.42,
      ease: 'power2.in'
    });

    // 2. Lật tờ trang 3D qua gáy sách & mở bung mô hình 3D trang mới
    gsap.to(this.turningLeafHinge.rotation, {
      z: targetRotZ,
      duration: 1.05,
      ease: 'power2.inOut',
      onUpdate: () => {
        if (!swapped && Math.abs(this.turningLeafHinge.rotation.z - Math.PI * 0.5) < 0.22) {
          swapped = true;
          prevPop.visible = false;
          nextPop.visible = true;
          nextPop.scale.set(0.85, 0.01, 0.22);
          gsap.to(nextPop.scale, {
            y: 0.85,
            z: 0.85,
            duration: 0.85,
            ease: 'back.out(1.6)'
          });
        }
      },
      onComplete: () => {
        this.turningLeafHinge.visible = false;
        this.currentSpread = nextIdx;
        this.leftFaceMat.map = this.leftTextures[nextIdx];
        this.leftFaceMat.needsUpdate = true;
        this.handwritingMat.uniforms.uTextTex.value = this.rightTextures[nextIdx];
        this.handwritingMat.uniforms.uProgress.value = 0;

        if (this.hud) {
          this.hud.setHeader({
            title: 'Thiệp Sách Nổi 3D',
            levelLabel: this.spreads[nextIdx].pageLabel,
            metricLabel: 'Chạm trang để lật tiếp'
          });
        }
        this._replayInkReveal();
        this.isTurning = false;
      }
    });
  }

  _playOpenAnimation() {
    if (this.handwritingMat) {
      this.handwritingMat.uniforms.uProgress.value = 0;
    }
    const activePop = this.popDioramas[this.currentSpread];
    gsap.killTweensOf([this.leftPageHinge.rotation, activePop.scale, this.handwritingMat?.uniforms?.uProgress]);
    this.leftPageHinge.rotation.z = -2.92;
    activePop.visible = true;
    activePop.scale.set(1, 0.01, 0.25);

    gsap.to(this.leftPageHinge.rotation, { z: -0.16, duration: 1.25, ease: 'power3.out' });
    gsap.to(activePop.scale, { y: 0.85, z: 0.85, duration: 1.1, delay: 0.35, ease: 'back.out(1.6)' });
    if (this.handwritingMat) {
      gsap.to(this.handwritingMat.uniforms.uProgress, {
        value: 1.0,
        duration: 2.0,
        delay: 0.65,
        ease: 'power1.inOut'
      });
    }
  }

  async _exportCardImage() {
    const spread = this.spreads[this.currentSpread];
    const w = 1080;
    const h = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#040814');
    bg.addColorStop(0.45, '#0d2240');
    bg.addColorStop(1, '#070c1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const aurora = ctx.createRadialGradient(540, 420, 40, 540, 420, 560);
    aurora.addColorStop(0, 'rgba(68, 224, 180, 0.34)');
    aurora.addColorStop(0.6, 'rgba(72, 130, 238, 0.16)');
    aurora.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, w, 980);

    ctx.strokeStyle = 'rgba(232, 199, 129, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, w - 112, h - 112);

    ctx.fillStyle = '#ffe5a3';
    ctx.textAlign = 'center';
    ctx.font = '600 46px "Be Vietnam Pro", Georgia, serif';
    ctx.fillText('BẦU TRỜI CỦA HAI TA', w / 2, 220);

    ctx.font = 'italic 38px Georgia, serif';
    ctx.fillStyle = '#d9ecf8';
    ctx.fillText(`Chòm sao ${normalizeNameForStars(CONFIG.NAME)} · Đêm Giáng Sinh Kỷ Niệm`, w / 2, 290);

    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(110, 440, w - 220, 1120);
    ctx.strokeStyle = '#d4af5e';
    ctx.lineWidth = 5;
    ctx.strokeRect(130, 460, w - 260, 1080);

    ctx.fillStyle = '#2d1c15';
    ctx.font = 'italic 600 54px Georgia, serif';
    ctx.fillText(spread.greeting, w / 2, 620);

    ctx.font = 'italic 38px Georgia, serif';
    const words = spread.message.split(/\s+/);
    let line = '';
    let y = 740;
    for (let i = 0; i < words.length; i += 1) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > w - 340) {
        ctx.fillText(line, w / 2, y);
        line = words[i];
        y += 66;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, w / 2, y);

    ctx.fillStyle = '#8b5b22';
    ctx.font = '600 34px Georgia, serif';
    ctx.fillText(spread.footer, w / 2, 1440);

    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) {
        if (this.hud) this.hud.showToast('Không thể xuất ảnh trên trình duyệt này', true);
        return;
      }
      if (navigator.share && navigator.canShare) {
        const file = new File([blob], 'thiep-giang-sinh.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'Thiệp Giáng Sinh · Bầu Trời Của Hai Ta', files: [file] });
          return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'thiep-giang-sinh.png';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (this.hud) this.hud.showToast('Đã lưu ảnh thiệp Giáng Sinh!');
    } catch {
      if (this.hud) this.hud.showToast('Đã tạo ảnh thiệp!');
    }
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.45);
    }
    this._playOpenAnimation();
  }

  update(dt, elapsed) {
    if (this.context.sensors) this.context.sensors.update(dt);
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) this.auroraMat.uniforms.uTime.value = elapsed;
    if (this.snowMat) this.snowMat.uniforms.uTime.value = elapsed;
    if (this.handwritingMat) this.handwritingMat.uniforms.uTime.value = elapsed;

    const aspect = this.camera.aspect || 0.5;
    const targetZ = aspect < 0.62 ? 6.4 : 5.3;
    this.camera.position.z = damp(this.camera.position.z, targetZ, 5.0, dt);

    const p = this.context.sensors ? this.context.sensors.getParallax() : { x: 0, y: 0 };
    this.cardGroup.rotation.y = damp(this.cardGroup.rotation.y, p.x * 0.25, 6.0, dt);
    this.cardGroup.rotation.x = damp(this.cardGroup.rotation.x, 0.56 - p.y * 0.14, 6.0, dt);
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    const canvas = this.context.engine?.canvas;
    if (canvas) canvas.removeEventListener('pointerup', this._onPointerUp);
    gsap.killTweensOf([
      this.leftPageHinge.rotation,
      this.turningLeafHinge.rotation,
      this.handwritingMat?.uniforms?.uProgress,
      ...this.popDioramas.map((d) => d.scale)
    ]);
    this.leftTextures.forEach((t) => t.dispose());
    this.rightTextures.forEach((t) => t.dispose());
    super.dispose();
  }
}

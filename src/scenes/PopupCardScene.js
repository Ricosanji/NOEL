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
import { BaseScene } from './BaseScene.js';

function createCalligraphyTexture() {
  const w = 512;
  const h = 768;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(184, 139, 66, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.fillStyle = '#2d1c15';
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 34px Georgia, serif';
  ctx.fillText(`Gửi ${CONFIG.NAME},`, w / 2, 110);

  // Ngắt dòng thông điệp CONFIG.MESSAGE gọn gàng
  ctx.font = 'italic 500 25px Georgia, serif';
  const words = CONFIG.MESSAGE.split(/\s+/);
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > w - 104) {
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  let y = 185;
  for (let i = 0; i < Math.min(lines.length, 10); i += 1) {
    ctx.fillText(lines[i], w / 2, y);
    y += 44;
  }

  ctx.fillStyle = '#8b5b22';
  ctx.font = '600 22px Georgia, serif';
  ctx.fillText(`✦ Đêm Giáng Sinh · ${normalizeNameForStars(CONFIG.NAME)} ✦`, w / 2, h - 84);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PopupCardScene extends BaseScene {
  constructor(context) {
    super(context);
    this.hud = context.hud;
    this.audio = context.audio;
    this.scene.background = new THREE.Color('#040815');

    this.cardGroup = new THREE.Group();
    this.leftPageHinge = new THREE.Group();
    this.rightPageHinge = new THREE.Group();
    this.popGroup = new THREE.Group();

    this.textTex = null;
    this.handwritingMat = null;
    this.starMat = null;
    this.auroraMat = null;
    this.snowMat = null;
  }

  async init() {
    if (this.context.engine && this.context.engine.envMap) {
      this.scene.environment = this.context.engine.envMap;
    }
    this._setupLights();
    this._buildSkyAndSnow();
    this._buildPopupBook();
    this._mountHud();

    this.camera.position.set(0, 2.6, 5.4);
    this.camera.lookAt(0, 0.45, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#84b4ff', '#1a1b2c', 0.85));
    const warm = new THREE.PointLight('#ffd082', 3.0, 12);
    warm.position.set(0, 2.2, 2.6);
    this.scene.add(warm);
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

  _buildPopupBook() {
    this.cardGroup.rotation.x = -0.35;
    this.scene.add(this.cardGroup);

    const pageW = 1.65;
    const pageH = 2.45;
    const coverMat = new THREE.MeshStandardMaterial({ color: '#1b2644', roughness: 0.5, metalness: 0.35 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: '#f5eedc', roughness: 0.8 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2ce82',
      emissive: '#94681c',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.85
    });

    // Trang trái (bản lề tại x = 0)
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.06, pageH), ivoryMat);
    leftPage.position.set(-pageW * 0.5, 0, 0);
    const leftBack = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.06, 0.04, pageH + 0.06), coverMat);
    leftBack.position.set(-pageW * 0.5, -0.04, 0);
    this.leftPageHinge.add(leftPage, leftBack);
    this.leftPageHinge.rotation.z = 1.38; // Bắt đầu gập đóng
    this.cardGroup.add(this.leftPageHinge);

    // Trang phải chứa shader chữ viết tay
    const rightBase = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.05, pageH), coverMat);
    rightBase.position.set(pageW * 0.5, -0.03, 0);
    this.textTex = createCalligraphyTexture();
    this.handwritingMat = createHandwritingRevealMaterial(this.textTex);
    const rightFace = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.08, pageH - 0.08), this.handwritingMat);
    rightFace.rotation.x = -Math.PI / 2;
    rightFace.position.set(pageW * 0.5, 0.005, 0);
    this.rightPageHinge.add(rightBase, rightFace);
    this.rightPageHinge.rotation.z = -0.18;
    this.cardGroup.add(this.rightPageHinge);

    // Cây thông & đèn pop-up bật đứng từ nếp gấp giữa
    const popTreeMat = new THREE.MeshStandardMaterial({ color: '#144237', roughness: 0.72 });
    const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.75, 6), popTreeMat);
    t1.position.y = 0.42;
    const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 6), popTreeMat);
    t2.position.y = 0.85;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
    star.position.y = 1.24;
    this.popGroup.add(t1, t2, star);
    this.popGroup.scale.y = 0.02;
    this.cardGroup.add(this.popGroup);

    // Đèn nến nhỏ quanh thiệp
    const candleGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.28, 10);
    [-1.4, 1.4].forEach((cx) => {
      const candle = new THREE.Mesh(candleGeo, ivoryMat);
      candle.position.set(cx, -0.1, 1.25);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ffd984' })
      );
      flame.position.set(cx, 0.12, 1.25);
      this.cardGroup.add(candle, flame);
    });
  }

  _mountHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Thiệp Sách Pop-Up 3D',
      levelLabel: `Gửi ${CONFIG.NAME}`,
      metricLabel: 'Đêm Giáng Sinh'
    });
    this.hud.setCustomSlotHtml(`
      <div style="width:100%;max-width:420px;display:flex;gap:10px;">
        <button type="button" class="btn-ghost" style="flex:1;" data-action="replay-ink">Viết lại nét chữ</button>
        <button type="button" class="btn-gold" style="flex:1.4;" data-action="save-card">Lưu thiệp thành ảnh</button>
      </div>
    `);

    const slot = this.hud.getCustomSlotElement();
    slot?.querySelector('[data-action="replay-ink"]')?.addEventListener('click', () => {
      Haptics.light();
      this._playOpenAnimation();
    });
    slot?.querySelector('[data-action="save-card"]')?.addEventListener('click', () => {
      Haptics.lantern();
      this._exportCardImage();
    });
  }

  _playOpenAnimation() {
    if (this.handwritingMat) {
      this.handwritingMat.uniforms.uProgress.value = 0;
    }
    gsap.killTweensOf([this.leftPageHinge.rotation, this.popGroup.scale]);
    gsap.to(this.leftPageHinge.rotation, { z: 0.22, duration: 1.2, ease: 'power3.out' });
    gsap.to(this.popGroup.scale, { y: 1.0, duration: 1.25, delay: 0.2, ease: 'back.out(1.6)' });
    if (this.handwritingMat) {
      gsap.to(this.handwritingMat.uniforms.uProgress, {
        value: 1.0,
        duration: 4.5,
        delay: 0.6,
        ease: 'power1.inOut'
      });
    }
  }

  async _exportCardImage() {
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

    // Dải cực quang mềm
    const aurora = ctx.createRadialGradient(540, 420, 40, 540, 420, 560);
    aurora.addColorStop(0, 'rgba(68, 224, 180, 0.34)');
    aurora.addColorStop(0.6, 'rgba(72, 130, 238, 0.16)');
    aurora.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, w, 980);

    // Khung vàng ánh kim
    ctx.strokeStyle = 'rgba(232, 199, 129, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, w - 112, h - 112);

    ctx.fillStyle = '#ffe5a3';
    ctx.textAlign = 'center';
    ctx.font = '600 54px Georgia, serif';
    ctx.fillText('AURORA NOËL', w / 2, 220);

    ctx.font = 'italic 40px Georgia, serif';
    ctx.fillStyle = '#d9ecf8';
    ctx.fillText(`Chòm sao ${normalizeNameForStars(CONFIG.NAME)} · Bầu Trời Của Hai Ta`, w / 2, 290);

    // Thiệp giấy ngà ở giữa
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(110, 440, w - 220, 1120);
    ctx.strokeStyle = '#d4af5e';
    ctx.lineWidth = 5;
    ctx.strokeRect(130, 460, w - 260, 1080);

    ctx.fillStyle = '#2d1c15';
    ctx.font = 'italic 600 54px Georgia, serif';
    ctx.fillText(`Gửi ${CONFIG.NAME},`, w / 2, 620);

    ctx.font = 'italic 38px Georgia, serif';
    const words = CONFIG.MESSAGE.split(/\s+/);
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
    ctx.fillText('✦ Giáng Sinh An Lành & Yêu Em ✦', w / 2, 1440);

    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) {
        if (this.hud) this.hud.showToast('Không thể xuất ảnh trên trình duyệt này', true);
        return;
      }
      if (navigator.share && navigator.canShare) {
        const file = new File([blob], 'aurora-noel-thiep.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'Thiệp AURORA NOËL', files: [file] });
          return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aurora-noel-thiep.png';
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

    const p = this.context.sensors ? this.context.sensors.getParallax() : { x: 0, y: 0 };
    this.cardGroup.rotation.y = p.x * 0.28;
    this.cardGroup.rotation.x = -0.34 - p.y * 0.14;
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    if (this.textTex) this.textTex.dispose();
    super.dispose();
  }
}

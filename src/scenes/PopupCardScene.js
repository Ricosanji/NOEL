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

function createCalligraphyTexture() {
  const w = 512;
  const h = 768;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#2d1c15';
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 34px Georgia, serif';
  ctx.fillText(`Gửi ${CONFIG.NAME},`, w / 2, 118);

  ctx.font = 'italic 500 24px Georgia, serif';
  const words = CONFIG.MESSAGE.split(/\s+/);
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > w - 112) {
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  let y = 192;
  for (let i = 0; i < Math.min(lines.length, 9); i += 1) {
    ctx.fillText(lines[i], w / 2, y);
    y += 45;
  }

  ctx.fillStyle = '#8b5b22';
  ctx.font = '600 21px Georgia, serif';
  ctx.fillText(`✦ Đêm Giáng Sinh · ${normalizeNameForStars(CONFIG.NAME)} ✦`, w / 2, h - 88);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLeftPageTexture() {
  const w = 512;
  const h = 768;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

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

  // Vòng tròn thiên văn trang trí trên trang trái
  ctx.strokeStyle = 'rgba(168, 122, 48, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.42, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.42, 92, 0, Math.PI * 2);
  ctx.stroke();

  // Ngôi sao kỷ niệm ở tâm vòng tròn
  ctx.fillStyle = '#c89236';
  ctx.font = '600 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', w * 0.5, h * 0.42);

  ctx.fillStyle = '#2f1f14';
  ctx.font = '600 32px Georgia, serif';
  ctx.fillText('AURORA NOËL', w * 0.5, 132);

  ctx.fillStyle = '#7c531e';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Bầu Trời Của Hai Ta', w * 0.5, 178);

  ctx.fillStyle = '#3a2417';
  ctx.font = 'italic 600 28px Georgia, serif';
  ctx.fillText(`Chòm sao ${normalizeNameForStars(CONFIG.NAME)}`, w * 0.5, h * 0.68);

  ctx.fillStyle = 'rgba(104, 72, 32, 0.8)';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('24 · 12 · Giáng Sinh An Lành', w * 0.5, h * 0.76);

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

    this.leftPageTex = null;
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

    this.camera.position.set(0, 1.85, 5.4);
    this.camera.lookAt(0, 0.18, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#8cb8ff', '#1a1b2c', 0.92));
    const warm = new THREE.PointLight('#ffd48a', 3.2, 14);
    warm.position.set(0, 2.2, 3.2);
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
    // Nghiêng nhẹ mặt thiệp hướng về phía người xem (+X rotation)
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

    // Gáy sách ánh vàng ở chính giữa x = 0
    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, pageH + 0.12, 12),
      goldMat
    );
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, -0.015, 0);
    this.cardGroup.add(spine);

    // Trang trái (bản lề mở V chuẩn: từ đóng -2.95 rad sang mở -0.16 rad)
    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.08, 0.04, pageH + 0.1), coverMat);
    leftCover.position.set(-pageW * 0.5 - 0.02, -0.03, 0);
    const leftPaper = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.045, pageH), ivoryMat);
    leftPaper.position.set(-pageW * 0.5, 0.012, 0);

    this.leftPageTex = createLeftPageTexture();
    const leftFace = new THREE.Mesh(
      new THREE.PlaneGeometry(pageW - 0.06, pageH - 0.06),
      new THREE.MeshStandardMaterial({ map: this.leftPageTex, roughness: 0.72 })
    );
    leftFace.rotation.x = -Math.PI / 2;
    leftFace.position.set(-pageW * 0.5, 0.037, 0);

    // Đèn nến trang trí gắn ngay trên góc bìa dưới trang trái
    const cornerHolderL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), goldMat);
    cornerHolderL.position.set(-pageW + 0.18, 0.09, pageH * 0.5 - 0.18);
    const cornerFlameL = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#ffe08f' })
    );
    cornerFlameL.position.set(-pageW + 0.18, 0.19, pageH * 0.5 - 0.18);

    this.leftPageHinge.add(leftCover, leftPaper, leftFace, cornerHolderL, cornerFlameL);
    this.leftPageHinge.rotation.z = -2.92;
    this.cardGroup.add(this.leftPageHinge);

    // Trang phải (mở V đối xứng +0.16 rad, chứa shader chữ viết tay)
    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.08, 0.04, pageH + 0.1), coverMat);
    rightCover.position.set(pageW * 0.5 + 0.02, -0.03, 0);
    const rightPaper = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.045, pageH), ivoryMat);
    rightPaper.position.set(pageW * 0.5, 0.012, 0);

    this.textTex = createCalligraphyTexture();
    this.handwritingMat = createHandwritingRevealMaterial(this.textTex);
    const rightFace = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.06, pageH - 0.06), this.handwritingMat);
    rightFace.rotation.x = -Math.PI / 2;
    rightFace.position.set(pageW * 0.5, 0.037, 0);

    const cornerHolderR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), goldMat);
    cornerHolderR.position.set(pageW - 0.18, 0.09, pageH * 0.5 - 0.18);
    const cornerFlameR = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#ffe08f' })
    );
    cornerFlameR.position.set(pageW - 0.18, 0.19, pageH * 0.5 - 0.18);

    this.rightPageHinge.add(rightCover, rightPaper, rightFace, cornerHolderR, cornerFlameR);
    this.rightPageHinge.rotation.z = 0.16;
    this.cardGroup.add(this.rightPageHinge);

    // Cụm pop-up cây thông 3 tầng & hộp quà nhỏ bật dựng từ gáy giữa
    const popTreeMat = new THREE.MeshStandardMaterial({ color: '#14483a', roughness: 0.72 });
    const tBase = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 8), popTreeMat);
    tBase.position.y = 0.24;
    const tMid = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 8), popTreeMat);
    tMid.position.y = 0.48;
    const tTop = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 8), popTreeMat);
    tTop.position.y = 0.69;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldMat);
    star.position.y = 0.92;
    const gift1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.11, 0.14),
      new THREE.MeshStandardMaterial({ color: '#b5283d', roughness: 0.5 })
    );
    gift1.position.set(-0.22, 0.06, 0.16);
    const gift2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.13, 0.12),
      new THREE.MeshStandardMaterial({ color: '#276480', roughness: 0.5 })
    );
    gift2.position.set(0.21, 0.07, 0.14);

    this.popGroup.add(tBase, tMid, tTop, star, gift1, gift2);
    this.popGroup.position.set(0, 0.03, -0.58);
    this.popGroup.scale.set(1, 0.02, 1);
    this.cardGroup.add(this.popGroup);
  }

  _mountHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Thiệp Sách Pop-Up 3D',
      levelLabel: `Gửi ${CONFIG.NAME}`,
      metricLabel: 'Đêm Giáng Sinh'
    });
    this.hud.setCustomSlotHtml(`
      <div class="finale-poetic-box glass-panel" style="padding:10px 12px;">
        <div class="finale-actions" style="margin-top:0;">
          <button type="button" class="btn-ghost" data-action="replay-ink">Viết lại nét chữ</button>
          <button type="button" class="btn-gold" data-action="save-card">Lưu thiệp thành ảnh</button>
        </div>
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
    gsap.killTweensOf([this.leftPageHinge.rotation, this.popGroup.scale, this.handwritingMat?.uniforms?.uProgress]);
    this.leftPageHinge.rotation.z = -2.92;
    this.popGroup.scale.y = 0.02;

    gsap.to(this.leftPageHinge.rotation, { z: -0.16, duration: 1.25, ease: 'power3.out' });
    gsap.to(this.popGroup.scale, { y: 1.0, duration: 1.15, delay: 0.35, ease: 'back.out(1.6)' });
    if (this.handwritingMat) {
      gsap.to(this.handwritingMat.uniforms.uProgress, {
        value: 1.0,
        duration: 4.5,
        delay: 0.75,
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
    ctx.font = '600 54px Georgia, serif';
    ctx.fillText('AURORA NOËL', w / 2, 220);

    ctx.font = 'italic 40px Georgia, serif';
    ctx.fillStyle = '#d9ecf8';
    ctx.fillText(`Chòm sao ${normalizeNameForStars(CONFIG.NAME)} · Bầu Trời Của Hai Ta`, w / 2, 290);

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
    gsap.killTweensOf([this.leftPageHinge.rotation, this.popGroup.scale, this.handwritingMat?.uniforms?.uProgress]);
    if (this.leftPageTex) this.leftPageTex.dispose();
    if (this.textTex) this.textTex.dispose();
    super.dispose();
  }
}

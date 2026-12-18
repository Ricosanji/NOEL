import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { damp } from '../utils/math.js';
import { BaseScene } from './BaseScene.js';

const DEFAULT_MEMORIES = [
  { caption: 'Ánh sao đầu tiên trên bầu trời hai ta', date: 'Tháng 12' },
  { caption: 'Khoảnh khắc bình yên dưới dải cực quang', date: 'Đêm Đông' },
  { caption: 'Những bước chân ấm áp giữa phố đèn vàng', date: 'Kỷ Niệm' },
  { caption: 'Ly ca cao nóng và tiếng cười của em', date: 'Mùa Tuyết' },
  { caption: 'Lời hứa giữ nhau qua nhiều mùa Giáng Sinh', date: 'Mãi Mãi' },
  { caption: 'Bầu trời riêng chỉ mang tên của em', date: '24.12' }
];

function createProceduralMemoryDataUrl(title, date, index) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');

  const palettes = [
    ['#102348', '#255c6e'],
    ['#1a153a', '#3c2a68'],
    ['#0d2238', '#1d4d5c'],
    ['#261733', '#522949'],
    ['#0c2136', '#215270'],
    ['#1c1b3b', '#384673']
  ];
  const [c1, c2] = palettes[index % palettes.length];
  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Vẽ sao lấp lánh nền
  for (let i = 0; i < 42; i += 1) {
    const sx = ((i * 137 + index * 53) % 480) + 16;
    const sy = ((i * 97 + index * 31) % 240) + 16;
    ctx.fillStyle = i % 5 === 0 ? '#ffe49e' : 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(232,199,129,0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 348);

  ctx.fillStyle = '#ffe5a3';
  ctx.font = 'italic 600 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`✦ ${date} ✦`, 256, 130);

  ctx.fillStyle = '#f8f2e4';
  ctx.font = '500 24px Georgia, serif';
  ctx.fillText(title.slice(0, 34), 256, 200);
  if (title.length > 34) {
    ctx.fillText(title.slice(34, 68), 256, 236);
  }

  ctx.fillStyle = 'rgba(255,229,163,0.7)';
  ctx.font = '18px Georgia, serif';
  ctx.fillText(`AURORA NOËL · ${CONFIG.NAME}`, 256, 318);

  return c.toDataURL('image/png');
}

export class ChristmasTreeScene extends BaseScene {
  constructor(context) {
    super(context);
    this.hud = context.hud;
    this.audio = context.audio;
    this.scene.background = new THREE.Color('#040814');

    this.treeGroup = new THREE.Group();
    this.baubles = [];
    this.baubleHits = [];
    this.memories = [];

    this.starMat = null;
    this.auroraMat = null;
    this.topStar = null;

    this.orbitAngle = 0;
    this.activeLightboxIdx = -1;
    this.lightboxEl = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  async init() {
    if (this.context.engine && this.context.engine.envMap) {
      this.scene.environment = this.context.engine.envMap;
    }
    this._setupLights();
    this._buildSkyAndAurora();
    this._buildTreeStructure();
    this._buildPhotoBaubles();
    this._mountHud();

    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.addEventListener('pointerup', this._onPointerUp);
    }

    this.camera.position.set(0, 2.3, 7.6);
    this.camera.lookAt(0, 1.85, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#86b8ff', '#161c2e', 0.85));
    const key = new THREE.DirectionalLight('#ffe4b3', 1.25);
    key.position.set(4, 9, 6);
    this.scene.add(key);

    const warm = new THREE.PointLight('#ffbe63', 2.8, 12);
    warm.position.set(0, 2.2, 2.5);
    this.scene.add(warm);
  }

  _buildSkyAndAurora() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 82, 700);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.78, phase: 0.6, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(46, 17, 26, 8), this.auroraMat);
    aurora.position.set(0, 9.5, -26);
    this.scene.add(aurora);
  }

  _buildTreeStructure() {
    this.scene.add(this.treeGroup);

    // Đế tuyết tròn
    const baseSnow = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.6, 0.32, 36),
      new THREE.MeshStandardMaterial({ color: '#dde9f8', roughness: 0.85 })
    );
    baseSnow.position.y = -0.15;
    this.treeGroup.add(baseSnow);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.38, 1.1, 10),
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.9 })
    );
    trunk.position.y = 0.45;
    this.treeGroup.add(trunk);

    const pineMat = new THREE.MeshStandardMaterial({ color: '#113830', roughness: 0.78 });
    const snowTipMat = new THREE.MeshStandardMaterial({ color: '#eef6ff', roughness: 0.75 });

    const tiers = [
      { r: 1.85, h: 1.55, y: 1.35 },
      { r: 1.5, h: 1.4, y: 2.25 },
      { r: 1.15, h: 1.25, y: 3.1 },
      { r: 0.78, h: 1.05, y: 3.85 }
    ];

    tiers.forEach((t) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 16), pineMat);
      cone.position.y = t.y;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.48, t.h * 0.42, 16), snowTipMat);
      cap.position.y = t.y + t.h * 0.3;
      this.treeGroup.add(cone, cap);
    });

    // Ngôi sao vàng trên đỉnh cây thông
    this.topStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: '#fff1b8',
        emissive: '#ffbe4d',
        emissiveIntensity: 2.5,
        roughness: 0.2,
        metalness: 0.85
      })
    );
    this.topStar.position.y = 4.65;
    this.treeGroup.add(this.topStar);

    // Đèn cổ tích xoắn quanh cây
    const bulbGeo = new THREE.SphereGeometry(0.045, 6, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe29c' });
    for (let i = 0; i < 48; i += 1) {
      const t = i / 47;
      const y = 0.8 + t * 3.35;
      const r = 1.78 * (1 - t * 0.78) + 0.06;
      const ang = t * Math.PI * 10;
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      this.treeGroup.add(bulb);
    }
  }

  _buildPhotoBaubles() {
    const rawList =
      Array.isArray(CONFIG.PHOTOS) && CONFIG.PHOTOS.length > 0
        ? CONFIG.PHOTOS
        : DEFAULT_MEMORIES;

    this.memories = rawList.map((item, idx) => {
      const caption = item.caption || `Kỷ niệm ${idx + 1}`;
      const date = item.date || '24.12';
      const fallbackUrl = createProceduralMemoryDataUrl(caption, date, idx);
      return {
        url: item.url || fallbackUrl,
        fallbackUrl,
        caption,
        date
      };
    });

    const loader = new THREE.TextureLoader();
    const baubleGeo = new THREE.SphereGeometry(0.24, 18, 16);
    const ringGeo = new THREE.TorusGeometry(0.255, 0.018, 8, 24);
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2ce82',
      emissive: '#94681c',
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.85
    });
    const hitGeo = new THREE.SphereGeometry(0.42, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    const total = this.memories.length;
    for (let i = 0; i < total; i += 1) {
      const mem = this.memories[i];
      const frac = (i + 0.5) / total;
      const y = 1.05 + frac * 2.85;
      const radius = 1.72 * (1 - frac * 0.72) + 0.14;
      const angle = i * 1.95;

      const mat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffdf9d',
        emissiveIntensity: 0.22,
        roughness: 0.22,
        metalness: 0.25
      });

      const applyTex = (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        mat.map = tex;
        mat.needsUpdate = true;
      };

      loader.load(
        mem.url,
        (tex) => applyTex(tex),
        undefined,
        () => {
          loader.load(mem.fallbackUrl, (fbTex) => applyTex(fbTex));
        }
      );

      const group = new THREE.Group();
      group.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);

      const sphere = new THREE.Mesh(baubleGeo, mat);
      const ring = new THREE.Mesh(ringGeo, goldMat);
      ring.rotation.x = Math.PI / 2;

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.userData = { memoryIndex: i };

      group.add(sphere, ring, hit);
      this.treeGroup.add(group);
      this.baubles.push(group);
      this.baubleHits.push(hit);
    }
  }

  _mountHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Cây Thông Kỷ Niệm',
      levelLabel: `${this.memories.length} Quả Châu Ảnh`,
      metricLabel: 'Chạm quả châu để ngắm'
    });
    this.hud.setCustomSlotHtml(`
      <div class="frost-dock glass-panel" style="justify-content:center;">
        <span style="font-size:0.78rem;color:var(--gold-light);">
          ✦ Kéo để xoay cây thông · Chạm vào từng quả châu ảnh ✦
        </span>
      </div>
    `);
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.46, 0.45);
    }
  }

  _onPointerUp(e) {
    if (this.activeLightboxIdx >= 0) return;
    if (this.context.sensors && this.context.sensors.wasDragGesture()) return;

    const canvas = this.context.engine?.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.baubleHits, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.memoryIndex;
      this._openMemoryLightbox(idx);
    }
  }

  _openMemoryLightbox(idx) {
    const mem = this.memories[idx];
    if (!mem || !this.hud?.root) return;
    this.activeLightboxIdx = idx;
    Haptics.lantern();
    if (this.audio) this.audio.playLanternChime(idx % 5);

    this._closeLightbox(false);

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="memory-lightbox glass-panel">
        <span class="tutorial-badge">${mem.date} · QUẢ CHÂU ${idx + 1}/${this.memories.length}</span>
        <div class="memory-photo-frame">
          <img src="${mem.url}" alt="${mem.caption}" data-role="mem-img" />
        </div>
        <p style="font-family:var(--font-serif);font-size:1.12rem;color:var(--gold-light);line-height:1.45;">
          ${mem.caption}
        </p>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn-ghost" style="flex:1;" data-action="prev">← Trước</button>
          <button type="button" class="btn-ghost" style="flex:1;" data-action="next">Sau →</button>
        </div>
        <button type="button" class="btn-gold" data-action="close-lb">Đóng kỷ niệm</button>
      </div>
    `;

    const img = backdrop.querySelector('[data-role="mem-img"]');
    img.onerror = () => {
      if (img.src !== mem.fallbackUrl) img.src = mem.fallbackUrl;
    };

    backdrop.querySelector('[data-action="prev"]').addEventListener('click', () => {
      this._openMemoryLightbox((idx - 1 + this.memories.length) % this.memories.length);
    });
    backdrop.querySelector('[data-action="next"]').addEventListener('click', () => {
      this._openMemoryLightbox((idx + 1) % this.memories.length);
    });
    backdrop.querySelector('[data-action="close-lb"]').addEventListener('click', () => {
      this._closeLightbox(true);
    });
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) this._closeLightbox(true);
    });

    this.hud.root.appendChild(backdrop);
    this.lightboxEl = backdrop;
    gsap.fromTo(backdrop.querySelector('.memory-lightbox'), { scale: 0.88, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(1.4)' });
  }

  _closeLightbox(resetIdx = true) {
    if (this.lightboxEl && this.lightboxEl.parentNode) {
      this.lightboxEl.parentNode.removeChild(this.lightboxEl);
    }
    this.lightboxEl = null;
    if (resetIdx) this.activeLightboxIdx = -1;
  }

  update(dt, elapsed) {
    if (this.context.sensors) this.context.sensors.update(dt);
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) this.auroraMat.uniforms.uTime.value = elapsed;
    if (this.topStar) this.topStar.rotation.y = elapsed * 1.1;

    const p = this.context.sensors ? this.context.sensors.getParallax() : { x: 0, y: 0 };
    if (this.activeLightboxIdx < 0) {
      this.orbitAngle += dt * 0.22;
      this.treeGroup.rotation.y = damp(this.treeGroup.rotation.y, this.orbitAngle + p.x * 1.6, 5.0, dt);
      this.camera.position.y = damp(this.camera.position.y, 2.35 - p.y * 0.55, 5.0, dt);
      this.camera.lookAt(0, 1.9, 0);
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    this._closeLightbox(true);
    const canvas = this.context.engine?.canvas;
    if (canvas) canvas.removeEventListener('pointerup', this._onPointerUp);
    super.dispose();
  }
}

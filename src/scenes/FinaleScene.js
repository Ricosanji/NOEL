import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import {
  createConstellationLineMaterial,
  createStarfieldMaterial
} from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { buildNameConstellation } from '../utils/constellationBuilder.js';
import { damp } from '../utils/math.js';
import { BaseScene } from './BaseScene.js';

export class FinaleScene extends BaseScene {
  constructor(context) {
    super(context);
    this.hud = context.hud;
    this.bossSfx = context.bossSfx;
    this.onBackHub = context.onBackHub;
    this.onOpenCard = context.onOpenCard;

    this.scene.background = new THREE.Color('#040713');

    this.heartMesh = null;
    this.heartMat = null;
    this.risingMesh = null;
    this.risingParticles = [];
    this.nameStarMat = null;
    this.nameLineMat = null;
    this.skyStarMat = null;
    this.auroraMat = null;

    this.nameCenterDir = new THREE.Vector3(0, 0.62, -0.78);
    this.camLookTarget = new THREE.Vector3(0, 0.5, 0);
    this.stage = 'heart'; // heart | rising | sky
    this.finaleTimeline = null;
    this._dummy = new THREE.Object3D();
  }

  async init() {
    this._setupLights();
    this._buildSkyAndNameConstellation();
    this._buildHeartAndRisingStars();
    this._mountHud();

    this.camera.position.set(0, 0.8, 6.2);
    this.camera.lookAt(this.camLookTarget);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#84b4ff', '#101528', 0.8));
    const warm = new THREE.PointLight('#ffcf86', 2.6, 14);
    warm.position.set(0, 1.5, 3);
    this.scene.add(warm);
  }

  _buildSkyAndNameConstellation() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 90, 950);
    const skyGeo = new THREE.BufferGeometry();
    skyGeo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    skyGeo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    skyGeo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    skyGeo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    skyGeo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.skyStarMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(skyGeo, this.skyStarMat));

    // Chòm sao tên riêng của hai ta
    const nameData = buildNameConstellation(CONFIG.NAME, 72);
    this.nameCenterDir.copy(nameData.centerDirection);

    const nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute('position', new THREE.BufferAttribute(nameData.starPositions, 3));
    nGeo.setAttribute('aSize', new THREE.BufferAttribute(nameData.starSizes, 1));
    nGeo.setAttribute('aColor', new THREE.BufferAttribute(nameData.starColors, 3));
    nGeo.setAttribute('aPhase', new THREE.BufferAttribute(nameData.starPhases, 1));
    nGeo.setAttribute('aHero', new THREE.BufferAttribute(nameData.starHeroes, 1));
    this.nameStarMat = createStarfieldMaterial(dpr);
    this.nameStarMat.uniforms.uOpacity.value = 0.0;
    this.scene.add(new THREE.Points(nGeo, this.nameStarMat));

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(nameData.linePositions, 3));
    this.nameLineMat = createConstellationLineMaterial({ color: '#ffe08e', opacity: 0.0 });
    this.scene.add(new THREE.LineSegments(lGeo, this.nameLineMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.85, phase: 2.0, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(66, 22, 28, 10), this.auroraMat);
    aurora.position.set(0, 14, -40);
    aurora.rotation.x = 0.25;
    this.scene.add(aurora);
  }

  _buildHeartAndRisingStars() {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.5);
    shape.bezierCurveTo(-0.68, -0.05, -0.62, 0.62, -0.25, 0.62);
    shape.bezierCurveTo(-0.08, 0.62, 0, 0.38, 0, 0.3);
    shape.bezierCurveTo(0, 0.38, 0.08, 0.62, 0.25, 0.62);
    shape.bezierCurveTo(0.62, 0.62, 0.68, -0.05, 0, -0.5);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 });
    geo.center();
    this.heartMat = new THREE.MeshStandardMaterial({
      color: '#ffd890',
      emissive: '#ff9468',
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 1.0,
      roughness: 0.2
    });
    this.heartMesh = new THREE.Mesh(geo, this.heartMat);
    this.heartMesh.position.set(0, 0.55, 0);
    this.scene.add(this.heartMesh);

    const count = 130;
    const pGeo = new THREE.SphereGeometry(0.06, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: '#ffe5a3' });
    this.risingMesh = new THREE.InstancedMesh(pGeo, pMat, count);
    this.risingMesh.frustumCulled = false;

    for (let i = 0; i < count; i += 1) {
      this._dummy.position.set(0, -99, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.risingMesh.setMatrixAt(i, this._dummy.matrix);
      this.risingParticles.push({
        active: false,
        x: (Math.random() - 0.5) * 0.9,
        y: 0.55 + (Math.random() - 0.5) * 0.9,
        z: (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 3.5 + Math.random() * 4.5,
        vz: -4.0 - Math.random() * 6.0,
        scale: 0.6 + Math.random() * 0.8
      });
    }
    this.risingMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.risingMesh);
  }

  _mountHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Bầu Trời Của Hai Ta',
      levelLabel: `Dành cho ${CONFIG.NAME}`,
      metricLabel: 'Màn kết Giáng Sinh'
    });

    this.hud.setCustomSlotHtml(`
      <div class="finale-poetic-box glass-panel" data-role="finale-box">
        <p class="finale-line" data-role="finale-line">${CONFIG.FINALE_LINES[0]}</p>
        <div class="finale-actions">
          <button type="button" class="btn-ghost" data-action="finale-card">Mở Thiệp 3D</button>
          <button type="button" class="btn-gold" data-action="finale-hub">Về Quả Cầu</button>
        </div>
      </div>
    `);

    const slot = this.hud.getCustomSlotElement();
    slot?.querySelector('[data-action="finale-card"]')?.addEventListener('click', () => {
      Haptics.light();
      if (typeof this.onOpenCard === 'function') this.onOpenCard();
    });
    slot?.querySelector('[data-action="finale-hub"]')?.addEventListener('click', () => {
      Haptics.light();
      if (typeof this.onBackHub === 'function') this.onBackHub();
    });
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.52);
    }

    // Nhịp đập trái tim -> hóa sao bay lên trời
    this.finaleTimeline = gsap
      .timeline()
      .to(this.heartMesh.scale, { x: 1.25, y: 1.25, z: 1.25, duration: 0.9, ease: 'power2.inOut' })
      .add(() => {
        this.stage = 'rising';
        Haptics.lantern();
        if (this.bossSfx) this.bossSfx.playSyncHeartMerge();
        this.risingParticles.forEach((p) => {
          p.active = true;
        });
      })
      .to(this.heartMat, { opacity: 0, duration: 1.1, ease: 'power2.in' })
      .to(
        this.camLookTarget,
        {
          x: this.nameCenterDir.x * 32,
          y: this.nameCenterDir.y * 32,
          z: this.nameCenterDir.z * 32,
          duration: 3.2,
          ease: 'power2.inOut'
        },
        '-=0.4'
      )
      .to(this.nameStarMat.uniforms.uOpacity, { value: 1.0, duration: 1.8 }, '-=1.8')
      .to(this.nameLineMat.uniforms.uOpacity, { value: 0.72, duration: 1.8 }, '-=1.6');

    // Luân phiên hiển thị các dòng chữ cuối
    const lineEl = this.hud?.getCustomSlotElement()?.querySelector('[data-role="finale-line"]');
    if (lineEl) {
      CONFIG.FINALE_LINES.forEach((line, idx) => {
        this._schedule(() => {
          if (!lineEl.isConnected) return;
          gsap.fromTo(lineEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.75 });
          lineEl.textContent = line;
        }, idx * 2800);
      });
    }
  }

  update(dt, elapsed) {
    if (this.context.sensors) this.context.sensors.update(dt);
    if (this.skyStarMat) this.skyStarMat.uniforms.uTime.value = elapsed;
    if (this.nameStarMat) this.nameStarMat.uniforms.uTime.value = elapsed;
    if (this.nameLineMat) this.nameLineMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = elapsed;
      this.auroraMat.uniforms.uBreath.value = 0.75;
    }

    if (this.heartMesh && this.stage === 'heart') {
      this.heartMesh.rotation.y = elapsed * 1.1;
    }

    if (this.stage === 'rising') {
      let dirty = false;
      for (let i = 0; i < this.risingParticles.length; i += 1) {
        const p = this.risingParticles[i];
        if (!p.active) continue;
        dirty = true;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.scale.setScalar(p.scale);
        this._dummy.updateMatrix();
        this.risingMesh.setMatrixAt(i, this._dummy.matrix);
      }
      if (dirty) this.risingMesh.instanceMatrix.needsUpdate = true;
    }

    const p = this.context.sensors ? this.context.sensors.getParallax() : { x: 0, y: 0 };
    this.camera.position.x = damp(this.camera.position.x, p.x * 1.2, 4.0, dt);
    this.camera.lookAt(this.camLookTarget);
  }

  onQualityChange(settings, dpr) {
    if (this.skyStarMat) this.skyStarMat.uniforms.uPixelRatio.value = dpr;
    if (this.nameStarMat) this.nameStarMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    if (this.finaleTimeline) {
      this.finaleTimeline.kill();
      this.finaleTimeline = null;
    }
    super.dispose();
  }
}

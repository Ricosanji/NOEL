import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createSnowParticlesMaterial } from '../shaders/snowParticlesShader.js';
import {
  createConstellationLineMaterial,
  createStarfieldMaterial
} from '../shaders/starfieldShader.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { buildNameConstellation } from '../utils/constellationBuilder.js';
import { createPRNG } from '../utils/math.js';
import { BaseScene } from './BaseScene.js';

/**
 * Scene nền điện ảnh cho màn mở đầu: Bầu trời sao kỷ niệm, chòm sao tên riêng mờ ảo,
 * sao băng lướt ngang và dải cực quang thở nhẹ.
 */
export class IntroScene extends BaseScene {
  constructor(context) {
    super(context);
    this.scene.background = new THREE.Color('#040712');
    this.scene.fog = new THREE.FogExp2('#050816', 0.0045);

    this.starMat = null;
    this.nameStarMat = null;
    this.nameLineMat = null;
    this.auroraMat = null;
    this.dustMat = null;
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    this.shootingStar = null;
    this.shootingTimer = 1.4;
  }

  async init() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;

    // Bầu trời sao thật theo ngày kỷ niệm
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 88, 950);
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    starGeo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));

    this.starMat = createStarfieldMaterial(dpr);
    const stars = new THREE.Points(starGeo, this.starMat);
    this.skyGroup.add(stars);

    // Chòm sao riêng ẩn hiện nhẹ trên nền mở đầu
    const nameData = buildNameConstellation(CONFIG.NAME, 78);
    const nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute('position', new THREE.BufferAttribute(nameData.starPositions, 3));
    nGeo.setAttribute('aSize', new THREE.BufferAttribute(nameData.starSizes, 1));
    nGeo.setAttribute('aColor', new THREE.BufferAttribute(nameData.starColors, 3));
    nGeo.setAttribute('aPhase', new THREE.BufferAttribute(nameData.starPhases, 1));
    nGeo.setAttribute('aHero', new THREE.BufferAttribute(nameData.starHeroes, 1));
    this.nameStarMat = createStarfieldMaterial(dpr);
    this.nameStarMat.uniforms.uOpacity.value = 0.52;
    this.scene.add(new THREE.Points(nGeo, this.nameStarMat));

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(nameData.linePositions, 3));
    this.nameLineMat = createConstellationLineMaterial({ color: '#f8d892', opacity: 0.16 });
    this.scene.add(new THREE.LineSegments(lGeo, this.nameLineMat));

    // Sao băng vàng bay lướt qua bầu trời mở đầu
    const meteorGroup = new THREE.Group();
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.95 })
    );
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 2.8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffd984', transparent: true, opacity: 0.45 })
    );
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = -1.4;
    meteorGroup.add(head, tail);
    meteorGroup.rotation.z = -0.32;
    meteorGroup.visible = false;
    this.scene.add(meteorGroup);
    this.shootingStar = meteorGroup;

    // Dải cực quang mơ màng phía sau
    const auroraGeo = new THREE.PlaneGeometry(54, 19, 32, 10);
    this.auroraMat = createAuroraMaterial({ opacity: 0.72, phase: 0.5, quality: 1.0 });
    const auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    auroraMesh.position.set(0, 8, -32);
    auroraMesh.rotation.x = 0.22;
    this.scene.add(auroraMesh);

    // Bụi tuyết / tinh tú trôi chậm
    const maxDust = 220;
    const dustGeo = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(maxDust * 4);
    const prng = createPRNG('intro_dust');
    for (let i = 0; i < maxDust; i += 1) {
      seeds[i * 4] = prng();
      seeds[i * 4 + 1] = prng() * Math.PI * 2;
      seeds[i * 4 + 2] = prng();
      seeds[i * 4 + 3] = 0.4 + prng() * 0.8;
    }
    dustGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.dustMat = createSnowParticlesMaterial({
      size: 0.09,
      opacity: 0.55,
      areaRadius: 11,
      areaHeight: 16,
      yOffset: 0,
      fallSpeed: 0.28,
      globeClip: 0.0,
      softness: 0.75
    });

    const dustMesh = new THREE.InstancedMesh(dustGeo, this.dustMat, maxDust);
    dustMesh.frustumCulled = false;
    const identity = new THREE.Matrix4();
    for (let i = 0; i < maxDust; i += 1) {
      dustMesh.setMatrixAt(i, identity);
    }
    dustMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(dustMesh);

    this.camera.position.set(0, 0.8, 12);
    this.camera.lookAt(0, 2.8, -20);
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.45);
    }
    gsap.fromTo(
      this.camera.position,
      { z: 16.5, y: -0.6 },
      { z: 12.0, y: 0.8, duration: 2.6, ease: 'power3.out' }
    );
  }

  _launchShootingStar() {
    if (!this.shootingStar) return;
    this.shootingStar.visible = true;
    this.shootingStar.position.set(-14, 10 + Math.random() * 4, -26);
    gsap.to(this.shootingStar.position, {
      x: 16,
      y: 3 + Math.random() * 3,
      duration: 1.35,
      ease: 'power1.in',
      onComplete: () => {
        if (this.shootingStar) this.shootingStar.visible = false;
      }
    });
  }

  update(dt, elapsed) {
    if (this.context.sensors) {
      this.context.sensors.update(dt);
    }
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.nameStarMat) this.nameStarMat.uniforms.uTime.value = elapsed;
    if (this.nameLineMat) this.nameLineMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) this.auroraMat.uniforms.uTime.value = elapsed;
    if (this.dustMat) this.dustMat.uniforms.uTime.value = elapsed;

    this.shootingTimer -= dt;
    if (this.shootingTimer <= 0) {
      this.shootingTimer = 4.6 + Math.random() * 3.0;
      this._launchShootingStar();
    }

    this.skyGroup.rotation.y = elapsed * 0.012;

    if (this.context.sensors) {
      const p = this.context.sensors.getParallax();
      this.camera.position.x = p.x * 0.9;
      this.camera.position.y = 0.8 - p.y * 0.45;
      this.camera.lookAt(0, 3.0, -22);
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.nameStarMat) this.nameStarMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  async exit() {
    await Promise.all([
      gsap.to(this.camera.position, {
        z: 4.0,
        y: 2.6,
        duration: 0.72,
        ease: 'power2.in'
      }),
      gsap.to(this.camera, {
        fov: 64,
        duration: 0.72,
        ease: 'power2.in',
        onUpdate: () => this.camera.updateProjectionMatrix()
      })
    ]);
  }
}

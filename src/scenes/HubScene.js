import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createSnowParticlesMaterial } from '../shaders/snowParticlesShader.js';
import {
  createConstellationLineMaterial,
  createStarfieldMaterial
} from '../shaders/starfieldShader.js';
import { createVolumetricFogMaterial } from '../shaders/volumetricFogShader.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { CatmullRomCameraRig } from '../utils/cinematicMath.js';
import { buildNameConstellation } from '../utils/constellationBuilder.js';
import { createPRNG, damp } from '../utils/math.js';
import { buildSantaSleigh } from '../utils/santaSleighBuilder.js';
import { buildSnowGlobeVillage } from '../utils/villageBuilder.js';
import { BaseScene } from './BaseScene.js';

/**
 * Scene Hub chính: Quả cầu tuyết khổng lồ chứa làng tuyết low-poly, hồ băng phản chiếu,
 * cực quang shader, sương thể tích, 3 lớp tuyết instancing, bầu trời sao thật theo
 * ANNIVERSARY_DATE, chòm sao riêng từ NAME và 5 đèn lồng tương tác.
 */
export class HubScene extends BaseScene {
  constructor(context) {
    super(context);
    this.scene.background = new THREE.Color('#040815');
    this.scene.fog = new THREE.FogExp2('#050a1a', 0.008);

    this.village = null;
    this.auroraMeshes = [];
    this.fogPlanes = [];
    this.snowLayers = [];

    this.skyStarMat = null;
    this.asterismLineMat = null;
    this.nameStarMat = null;
    this.nameLineMat = null;
    this.nameCenterDir = new THREE.Vector3(0, 0.62, -0.78);

    this.blizzardIntensity = 0;
    this.blizzardTween = null;
    this.skyInspectMode = false;
    this.selectedLanternId = null;

    this.camPosCurrent = new THREE.Vector3(0, 2.2, 12.2);
    this.camTargetCurrent = new THREE.Vector3(0, 0.85, 0);
    this.shakeOffset = new THREE.Vector3();
    this.isRigDriving = false;
    this.arrivalState = { t: 0, auroraBoost: 0, lanternWave: 5 };

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();

    this.onLanternSelectCallback = context.onLanternSelect || null;
    this.onBlizzardCallback = context.onBlizzard || null;
    this.onMoonEasterEggCallback = context.onMoonEasterEgg || null;
    this.onMoonChargeCallback = context.onMoonCharge || null;
    this.onSantaTapCallback = context.onSantaTap || null;
    this.onVillageToyTapCallback = context.onVillageToyTap || null;

    this.santaSleigh = null;
    this.snowFloorTex = null;
    this.smokeMesh = null;
    this.smokePuffs = [];
    this.skyLanternsMesh = null;
    this.skyLanternData = [];
    this.godRayTex = null;
    this.godRays = [];
    this._dummy = new THREE.Object3D();

    this.moonMesh = null;
    this.moonHitMesh = null;
    this.holdingMoon = false;
    this.moonHoldTime = 0;
    this.moonTriggered = false;

    this._unsubShake = null;
    this._onCanvasPointerDown = this._onCanvasPointerDown.bind(this);
    this._onCanvasPointerUp = this._onCanvasPointerUp.bind(this);
  }

  async init() {
    if (this.context.engine && this.context.engine.envMap) {
      this.scene.environment = this.context.engine.envMap;
    }
    this._setupLighting();
    this._buildAnniversarySky();
    this._buildWinterMoon();
    this._buildAuroraCurtains();
    this._buildSantaAndGodRays();
    this._buildSnowGroundFloor();
    this._buildVillageAndGlobe();
    this._buildChimneySmoke();
    this._buildFloatingSkyLanterns();
    this._buildVolumetricFog();
    this._buildThreeLayerSnow();

    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.addEventListener('pointerdown', this._onCanvasPointerDown);
      canvas.addEventListener('pointerup', this._onCanvasPointerUp);
      window.addEventListener('pointercancel', this._onCanvasPointerUp);
    }

    if (this.context.sensors) {
      this._unsubShake = this.context.sensors.onShake(() => {
        this.triggerBlizzard(true);
      });
    }

    this.refreshLanternStates();
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight('#78a6e8', '#151c2e', 0.65);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight('#b7d5ff', 1.15);
    moonLight.position.set(-7, 12, 8);
    this.scene.add(moonLight);

    const villageWarm = new THREE.PointLight('#ffbe69', 3.4, 10, 1.5);
    villageWarm.position.set(0, 1.35, -0.2);
    this.scene.add(villageWarm);

    const pedestalRim = new THREE.PointLight('#e6c27a', 1.8, 12, 1.6);
    pedestalRim.position.set(3.2, -0.6, 4.2);
    this.scene.add(pedestalRim);
  }

  _buildAnniversarySky() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;

    // 1. Vị trí sao thật theo ANNIVERSARY_DATE & tọa độ quan sát
    const skyData = buildAnniversarySkyData(
      CONFIG.ANNIVERSARY_DATE,
      CONFIG.LOCATION,
      92,
      1350
    );

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(skyData.positions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(skyData.sizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(skyData.colors, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(skyData.phases, 1));
    starGeo.setAttribute('aHero', new THREE.BufferAttribute(skyData.heroes, 1));

    this.skyStarMat = createStarfieldMaterial(dpr);
    const skyPoints = new THREE.Points(starGeo, this.skyStarMat);
    this.scene.add(skyPoints);

    // Đường nối các chòm sao mùa đông thực tế (mờ thanh tao)
    if (skyData.asterismPositions.length > 0) {
      const asterismGeo = new THREE.BufferGeometry();
      asterismGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(skyData.asterismPositions, 3)
      );
      this.asterismLineMat = createConstellationLineMaterial({
        color: '#8ab4e8',
        opacity: 0.14
      });
      const asterismLines = new THREE.LineSegments(asterismGeo, this.asterismLineMat);
      this.scene.add(asterismLines);
    }

    // 2. Chòm sao riêng ghép từ chữ cái CONFIG.NAME
    const nameData = buildNameConstellation(CONFIG.NAME, 84);
    this.nameCenterDir.copy(nameData.centerDirection);

    const nameStarGeo = new THREE.BufferGeometry();
    nameStarGeo.setAttribute('position', new THREE.BufferAttribute(nameData.starPositions, 3));
    nameStarGeo.setAttribute('aSize', new THREE.BufferAttribute(nameData.starSizes, 1));
    nameStarGeo.setAttribute('aColor', new THREE.BufferAttribute(nameData.starColors, 3));
    nameStarGeo.setAttribute('aPhase', new THREE.BufferAttribute(nameData.starPhases, 1));
    nameStarGeo.setAttribute('aHero', new THREE.BufferAttribute(nameData.starHeroes, 1));

    this.nameStarMat = createStarfieldMaterial(dpr);
    const nameStars = new THREE.Points(nameStarGeo, this.nameStarMat);
    this.scene.add(nameStars);

    const nameLineGeo = new THREE.BufferGeometry();
    nameLineGeo.setAttribute('position', new THREE.BufferAttribute(nameData.linePositions, 3));
    this.nameLineMat = createConstellationLineMaterial({
      color: '#f8d892',
      opacity: 0.44
    });
    const nameLines = new THREE.LineSegments(nameLineGeo, this.nameLineMat);
    this.scene.add(nameLines);
  }

  _buildWinterMoon() {
    const moonGroup = new THREE.Group();
    moonGroup.position.set(-3.85, 6.35, -16);

    const moonMat = new THREE.MeshStandardMaterial({
      color: '#fff6de',
      emissive: '#ffe09b',
      emissiveIntensity: 1.85,
      roughness: 0.45
    });
    this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 20), moonMat);
    moonGroup.add(this.moonMesh);

    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.moonHitMesh = new THREE.Mesh(new THREE.SphereGeometry(1.65, 10, 10), hitMat);
    moonGroup.add(this.moonHitMesh);

    this.scene.add(moonGroup);
  }

  _buildSantaAndGodRays() {
    // 1. Ông Già Noel cưỡi tuần lộc 3D bay qua bầu trời đêm
    this.santaSleigh = buildSantaSleigh();
    this.scene.add(this.santaSleigh.root);

    // 2. Tia sáng trăng (Moonlight God-Rays) chiếu xiên xuống quả cầu tuyết
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(210, 234, 255, 0.34)');
    grad.addColorStop(0.55, 'rgba(155, 210, 255, 0.11)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    // Làm mềm hai mép ngang
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 64, 0);
    hGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
    hGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 64, 256);

    this.godRayTex = new THREE.CanvasTexture(c);
    const rayConfigs = [
      { x: -1.8, y: 3.4, z: -9.5, rotZ: -0.44, w: 3.8, h: 16, op: 0.22 },
      { x: -0.4, y: 3.1, z: -8.2, rotZ: -0.34, w: 2.6, h: 14, op: 0.16 }
    ];
    rayConfigs.forEach((rc) => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.godRayTex,
        transparent: true,
        opacity: rc.op,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(rc.w, rc.h), mat);
      ray.position.set(rc.x, rc.y, rc.z);
      ray.rotation.z = rc.rotZ;
      ray.renderOrder = 3;
      this.scene.add(ray);
      this.godRays.push(ray);
    });
  }

  _buildSnowGroundFloor() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(218, 234, 255, 0.5)');
    grad.addColorStop(0.32, 'rgba(138, 176, 224, 0.26)');
    grad.addColorStop(0.7, 'rgba(32, 54, 96, 0.08)');
    grad.addColorStop(1, 'rgba(4, 8, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    this.snowFloorTex = new THREE.CanvasTexture(c);
    this.snowFloorTex.colorSpace = THREE.SRGBColorSpace;
    const floorGeo = new THREE.CircleGeometry(26, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.snowFloorTex,
      roughness: 0.9,
      metalness: 0.05,
      transparent: true,
      depthWrite: false
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -2.08;
    floorMesh.renderOrder = 2;
    this.scene.add(floorMesh);
  }

  _buildChimneySmoke() {
    const count = 24;
    const geo = new THREE.SphereGeometry(0.075, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: '#dce8f8',
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });
    this.smokeMesh = new THREE.InstancedMesh(geo, mat, count);
    this.smokeMesh.frustumCulled = false;

    const villageOffsetY = this.village?.root?.position?.y ?? -0.45;
    const rawChimneys =
      this.village && Array.isArray(this.village.chimneyTops) && this.village.chimneyTops.length > 0
        ? this.village.chimneyTops.slice(0, 4)
        : [
            [-1.08, 0.95, -1.0],
            [-0.36, 0.95, -1.32],
            [1.14, 0.98, -1.04]
          ];
    const chimneys = rawChimneys.map(([cx, cy, cz]) => [cx, cy + villageOffsetY, cz]);
    for (let i = 0; i < count; i += 1) {
      const origin = chimneys[i % chimneys.length];
      this.smokePuffs.push({
        ox: origin[0],
        oy: origin[1],
        oz: origin[2],
        phase: (i / count) * 1.0,
        swayOffset: i * 0.9
      });
      this._dummy.position.set(origin[0], origin[1], origin[2]);
      this._dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.smokeMesh);
  }

  _buildFloatingSkyLanterns() {
    const count = 14;
    const geo = new THREE.CylinderGeometry(0.11, 0.08, 0.22, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.88
    });
    this.skyLanternsMesh = new THREE.InstancedMesh(geo, mat, count);
    this.skyLanternsMesh.frustumCulled = false;

    const palette = ['#ffd48a', '#ffb86c', '#ffe6aa', '#ff9e7d'];
    const cTmp = new THREE.Color();
    const prng = createPRNG('sky_lanterns_v2');

    for (let i = 0; i < count; i += 1) {
      const baseX = (prng() - 0.5) * 26;
      const baseY = -1.5 + prng() * 11;
      const baseZ = -14 - prng() * 16;
      this.skyLanternData.push({
        baseX,
        baseY,
        baseZ,
        speed: 0.28 + prng() * 0.34,
        phase: prng() * Math.PI * 2,
        scale: 0.72 + prng() * 0.65
      });
      this._dummy.position.set(baseX, baseY, baseZ);
      this._dummy.scale.setScalar(0.8);
      this._dummy.updateMatrix();
      this.skyLanternsMesh.setMatrixAt(i, this._dummy.matrix);
      this.skyLanternsMesh.setColorAt(i, cTmp.set(palette[i % palette.length]));
    }
    this.skyLanternsMesh.instanceMatrix.needsUpdate = true;
    if (this.skyLanternsMesh.instanceColor) this.skyLanternsMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.skyLanternsMesh);
  }

  _buildAuroraCurtains() {
    const configs = [
      { w: 72, h: 24, pos: [0, 14, -44], rotY: 0.0, rotX: 0.24, opacity: 0.82, phase: 0.0 },
      { w: 66, h: 21, pos: [-8, 17, -38], rotY: 0.26, rotX: 0.28, opacity: 0.62, phase: 2.1 },
      { w: 64, h: 20, pos: [9, 15, -40], rotY: -0.24, rotX: 0.2, opacity: 0.56, phase: 4.3 }
    ];

    configs.forEach((cfg) => {
      const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 36, 12);
      const mat = createAuroraMaterial({
        opacity: cfg.opacity,
        phase: cfg.phase,
        quality: 1.0
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...cfg.pos);
      mesh.rotation.set(cfg.rotX, cfg.rotY, 0);
      mesh.renderOrder = 1;
      this.scene.add(mesh);
      this.auroraMeshes.push(mesh);
    });
  }

  _buildVillageAndGlobe() {
    this.village = buildSnowGlobeVillage();
    this.village.root.position.set(0, -0.45, 0);
    this.scene.add(this.village.root);
  }

  _buildVolumetricFog() {
    const fogDefs = [
      { w: 18, h: 6.5, pos: [0, -1.6, 2.2], opacity: 0.2, speed: 0.09 },
      { w: 22, h: 7.5, pos: [-2.4, -0.9, -2.5], opacity: 0.18, speed: 0.12 },
      { w: 24, h: 8.5, pos: [2.2, 0.2, -5.6], opacity: 0.16, speed: 0.08 },
      { w: 14, h: 4.5, pos: [0, -0.1, 0.4], opacity: 0.14, speed: 0.15 },
      { w: 26, h: 9.0, pos: [0, 1.5, -9.0], opacity: 0.15, speed: 0.07 }
    ];

    fogDefs.forEach((fd) => {
      const geo = new THREE.PlaneGeometry(fd.w, fd.h);
      const mat = createVolumetricFogMaterial({
        opacity: fd.opacity,
        speed: fd.speed
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...fd.pos);
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      this.fogPlanes.push(mesh);
    });
  }

  _createSnowInstancedMesh(maxCount, materialOptions, seedKey) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(maxCount * 4);
    const prng = createPRNG(seedKey);

    for (let i = 0; i < maxCount; i += 1) {
      seeds[i * 4] = prng();
      seeds[i * 4 + 1] = prng() * Math.PI * 2;
      seeds[i * 4 + 2] = prng();
      seeds[i * 4 + 3] = 0.5 + prng() * 0.95;
    }

    quad.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    const mat = createSnowParticlesMaterial(materialOptions);
    const inst = new THREE.InstancedMesh(quad, mat, maxCount);
    inst.frustumCulled = false;

    const identity = new THREE.Matrix4();
    for (let i = 0; i < maxCount; i += 1) {
      inst.setMatrixAt(i, identity);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.renderOrder = 11;

    return { inst, mat, maxCount };
  }

  _buildThreeLayerSnow() {
    // Lớp 1: Tuyết xoáy bên trong quả cầu pha lê
    const layer1 = this._createSnowInstancedMesh(
      650,
      {
        size: 0.072,
        opacity: 0.92,
        areaRadius: 3.72,
        areaHeight: 4.9,
        yOffset: 0.72,
        fallSpeed: 0.68,
        globeClip: 1.0,
        softness: 0.35
      },
      'snow_interior'
    );

    // Lớp 2: Tuyết rơi ngoài không gian trung cảnh
    const layer2 = this._createSnowInstancedMesh(
      450,
      {
        size: 0.105,
        opacity: 0.7,
        areaRadius: 14.5,
        areaHeight: 16.0,
        yOffset: 2.0,
        fallSpeed: 0.92,
        globeClip: 0.0,
        softness: 0.55
      },
      'snow_mid'
    );

    // Lớp 3: Bông tuyết bokeh tiền cảnh mềm mại
    const layer3 = this._createSnowInstancedMesh(
      110,
      {
        size: 0.28,
        opacity: 0.42,
        areaRadius: 6.4,
        areaHeight: 10.5,
        yOffset: 1.5,
        fallSpeed: 1.25,
        globeClip: 0.0,
        softness: 0.92
      },
      'snow_foreground'
    );

    this.snowLayers = [layer1, layer2, layer3];
    this.snowLayers.forEach((l) => this.scene.add(l.inst));
  }

  async enter() {
    this.isEntering = true;
    this.isRigDriving = true;

    const aspect = this.camera.aspect || 0.5;
    const baseZ = aspect < 0.65 ? 12.6 : 11.2;
    const baseFov = aspect < 0.72 ? 50 : 44;
    const reduced = this.context.engine?.qualityManager?.isReducedEffects();
    const dur = reduced ? 0.55 : 3.1;

    // Quỹ đạo cần cẩu 3D lướt từ dải cực quang cao qua Mặt Trăng & ông già Noel về Quả Cầu Tuyết
    const arrivalRig = new CatmullRomCameraRig({
      positions: [
        new THREE.Vector3(-4.2, 9.8, 22.5),
        new THREE.Vector3(3.4, 5.8, 17.8),
        new THREE.Vector3(-1.35, 3.05, 14.2),
        new THREE.Vector3(0, 1.95, baseZ)
      ],
      targets: [
        new THREE.Vector3(-1.2, 6.2, -16),
        new THREE.Vector3(0.4, 3.0, -5.0),
        new THREE.Vector3(0, 1.35, 0),
        new THREE.Vector3(0, 0.88, 0)
      ],
      fovs: [76, 62, 53, baseFov],
      rolls: [-0.14, 0.09, -0.04, 0]
    });

    this.arrivalState.t = 0;
    this.arrivalState.auroraBoost = 1.25;
    this.arrivalState.lanternWave = 0;
    arrivalRig.applyToCamera(this.camera, 0);

    await Promise.all([
      gsap.to(this.arrivalState, {
        t: 1,
        duration: dur,
        ease: 'power3.out',
        onUpdate: () => {
          arrivalRig.applyToCamera(this.camera, this.arrivalState.t);
        }
      }),
      gsap.to(this.arrivalState, {
        auroraBoost: 0,
        duration: dur * 0.9,
        ease: 'power2.out'
      }),
      gsap.to(this.arrivalState, {
        lanternWave: 5,
        duration: dur * 0.85,
        delay: dur * 0.15,
        ease: 'none'
      })
    ]);

    this.camPosCurrent.copy(this.camera.position);
    this.camTargetCurrent.set(0, 0.88, 0);
    this.isRigDriving = false;
    this.isEntering = false;
  }

  async exit(nextRoute = '') {
    if (nextRoute === 'intro') return;
    const reduced = this.context.engine?.qualityManager?.isReducedEffects();
    const dur = reduced ? 0.25 : 0.65;

    let focusTarget = new THREE.Vector3(0, 0.72, 0.15);
    if (this.selectedLanternId && this.village) {
      const found = this.village.lanterns.find((l) => l.id === this.selectedLanternId);
      if (found) {
        found.head.getWorldPosition(focusTarget);
      }
    }

    const startPos = this.camera.position.clone();
    const startTgt = this.camTargetCurrent.clone();
    const midPos = startPos.clone().lerp(focusTarget, 0.42);
    midPos.y += 0.28;
    const endPos = startPos.clone().lerp(focusTarget, 0.78);

    const exitRig = new CatmullRomCameraRig({
      positions: [startPos, midPos, endPos],
      targets: [startTgt, focusTarget, focusTarget],
      fovs: [this.camera.fov, this.camera.fov + 8, this.camera.fov + 20],
      rolls: [0, 0.03, 0.06]
    });

    this.isRigDriving = true;
    this.arrivalState.t = 0;
    await gsap.to(this.arrivalState, {
      t: 1,
      duration: dur,
      ease: 'power2.in',
      onUpdate: () => {
        exitRig.applyToCamera(this.camera, this.arrivalState.t);
      }
    });
  }

  setSkyInspectMode(enabled) {
    this.skyInspectMode = Boolean(enabled);
    if (this.context.engine) {
      if (this.skyInspectMode) {
        this.context.engine.setFocusTarget(0.5, 0.52);
      } else {
        this.context.engine.setFocusTarget(0.47, 0.29);
      }
    }
  }

  setSelectedLantern(lanternId) {
    this.selectedLanternId = lanternId;
    this.refreshLanternStates();
  }

  refreshLanternStates() {
    if (!this.village) return;
    const storage = this.context.storage;
    this.village.lanterns.forEach((l) => {
      const visited = storage ? storage.isLanternVisited(l.id) : false;
      l.visited = visited;
    });
  }

  triggerBlizzard(fromShake = false) {
    if (this.blizzardTween) {
      this.blizzardTween.kill();
    }

    const proxy = { val: Math.max(this.blizzardIntensity, 0.1) };
    this.blizzardTween = gsap
      .timeline()
      .to(proxy, {
        val: 1.0,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => {
          this.blizzardIntensity = proxy.val;
        }
      })
      .to(proxy, {
        val: 0.0,
        duration: 5.2,
        ease: 'power2.inOut',
        onUpdate: () => {
          this.blizzardIntensity = proxy.val;
        }
      });

    if (this.context.engine) {
      this.context.engine.setBlizzardFlash(0.95);
    }

    if (this.context.audio) {
      this.context.audio.playBlizzardSwell();
    }

    if (this.context.storage) {
      this.context.storage.incrementBlizzard();
    }

    if (typeof this.onBlizzardCallback === 'function') {
      this.onBlizzardCallback(fromShake);
    }
  }

  _onCanvasPointerDown(event) {
    if (!this.moonHitMesh) return;
    const canvas = this.context.engine?.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.moonHitMesh, false);
    if (hits.length > 0) {
      this.holdingMoon = true;
      this.moonHoldTime = 0;
      this.moonTriggered = false;
    }
  }

  _onCanvasPointerUp(event) {
    if (this.holdingMoon) {
      this.holdingMoon = false;
      this.moonHoldTime = 0;
      if (typeof this.onMoonChargeCallback === 'function') {
        this.onMoonChargeCallback(0);
      }
    }

    if (!this.village || this.skyInspectMode) return;
    if (this.context.sensors && this.context.sensors.wasDragGesture()) return;

    const canvas = this.context.engine?.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.santaSleigh && this.santaSleigh.hitMesh) {
      const santaHits = this.raycaster.intersectObject(this.santaSleigh.hitMesh, false);
      if (santaHits.length > 0) {
        this.santaSleigh.triggerWishBurst();
        if (typeof this.onSantaTapCallback === 'function') {
          this.onSantaTapCallback();
        }
        return;
      }
    }

    const hits = this.raycaster.intersectObjects(this.village.lanternHitTargets, false);

    if (hits.length > 0) {
      const { lanternId } = hits[0].object.userData;
      if (lanternId && typeof this.onLanternSelectCallback === 'function') {
        this.onLanternSelectCallback(lanternId);
      }
      return;
    }

    if (this.village.interactiveTargets && this.village.interactiveTargets.length > 0) {
      const toyHits = this.raycaster.intersectObjects(this.village.interactiveTargets, false);
      if (toyHits.length > 0) {
        const { toyType } = toyHits[0].object.userData;
        if (toyType) {
          this.village.triggerToyReaction(toyType);
          if (typeof this.onVillageToyTapCallback === 'function') {
            this.onVillageToyTapCallback(toyType);
          }
        }
      }
    }
  }

  update(dt, elapsed) {
    if (this.context.sensors) {
      this.context.sensors.update(dt);
    }

    if (this.holdingMoon && !this.moonTriggered) {
      this.moonHoldTime += dt;
      const pct = Math.min(1, this.moonHoldTime / 5.0);
      if (typeof this.onMoonChargeCallback === 'function') {
        this.onMoonChargeCallback(pct);
      }
      if (this.moonMesh) {
        this.moonMesh.scale.setScalar(1.0 + pct * 0.35);
      }
      if (this.moonHoldTime >= 5.0) {
        this.moonTriggered = true;
        this.holdingMoon = false;
        if (typeof this.onMoonChargeCallback === 'function') {
          this.onMoonChargeCallback(0);
        }
        if (typeof this.onMoonEasterEggCallback === 'function') {
          this.onMoonEasterEggCallback();
        }
      }
    } else if (this.moonMesh) {
      this.moonMesh.scale.setScalar(damp(this.moonMesh.scale.x, 1.0, 6.0, dt));
    }

    const breath = this.context.sensors ? this.context.sensors.getBreathLevel() : 0;
    const parallax = this.context.sensors
      ? this.context.sensors.getParallax()
      : { x: 0, y: 0 };

    // Cập nhật bầu trời sao & chòm sao riêng
    if (this.skyStarMat) {
      this.skyStarMat.uniforms.uTime.value = elapsed;
    }
    if (this.asterismLineMat) {
      this.asterismLineMat.uniforms.uTime.value = elapsed;
    }
    if (this.nameStarMat) {
      this.nameStarMat.uniforms.uTime.value = elapsed;
    }
    if (this.nameLineMat) {
      this.nameLineMat.uniforms.uTime.value = elapsed;
      this.nameLineMat.uniforms.uOpacity.value = this.skyInspectMode ? 0.68 : 0.44;
    }

    // Cập nhật cực quang
    for (let i = 0; i < this.auroraMeshes.length; i += 1) {
      const u = this.auroraMeshes[i].material.uniforms;
      u.uTime.value = elapsed;
      u.uBreath.value = breath + this.arrivalState.auroraBoost;
      u.uBlizzard.value = this.blizzardIntensity;
    }

    // Cập nhật hồ băng, kính cầu, cối xay gió, người trượt băng & 5 đèn lồng
    if (this.village) {
      if (typeof this.village.update === 'function') {
        this.village.update(dt, elapsed);
      }
      this.village.iceLakeMat.uniforms.uTime.value = elapsed;
      this.village.iceLakeMat.uniforms.uAuroraBoost.value =
        breath + this.blizzardIntensity * 0.4 + this.arrivalState.auroraBoost * 0.5;
      this.village.iceLakeMat.uniforms.uBlizzard.value = this.blizzardIntensity;

      this.village.glassMat.uniforms.uTime.value = elapsed;
      this.village.glassMat.uniforms.uBlizzard.value = this.blizzardIntensity;

      for (let i = 0; i < this.village.lanterns.length; i += 1) {
        const l = this.village.lanterns[i];
        const isSel = l.id === this.selectedLanternId;
        const waveReveal = Math.min(1, Math.max(0, this.arrivalState.lanternWave - i));
        const bob = Math.sin(elapsed * 2.1 + i * 1.3) * 0.035;
        l.head.position.y = l.baseHeadY + bob;
        l.head.rotation.y = elapsed * 0.55 + i;

        const targetPulse =
          (isSel
            ? 3.8
            : l.visited
              ? 2.8 + Math.sin(elapsed * 3.0 + i) * 0.35
              : 2.1 + Math.sin(elapsed * 2.2 + i) * 0.25) *
          (0.15 + waveReveal * 0.85);
        l.coreMat.emissiveIntensity = damp(l.coreMat.emissiveIntensity, targetPulse, 6.0, dt);
        const haloScale = (isSel ? 1.15 : l.visited ? 0.92 : 0.76) * (0.3 + waveReveal * 0.7);
        l.halo.scale.setScalar(damp(l.halo.scale.x, haloScale, 6.0, dt));
        l.haloMat.opacity = (isSel ? 0.95 : l.visited ? 0.8 : 0.62) * waveReveal;
      }
    }

    // Cập nhật Ông Già Noel cưỡi tuần lộc, tia trăng và khói ống khói
    if (this.santaSleigh) {
      this.santaSleigh.update(dt, elapsed);
    }
    for (let i = 0; i < this.godRays.length; i += 1) {
      this.godRays[i].material.opacity = (i === 0 ? 0.2 : 0.14) + Math.sin(elapsed * 0.7 + i) * 0.04;
    }
    if (this.smokeMesh) {
      for (let i = 0; i < this.smokePuffs.length; i += 1) {
        const sp = this.smokePuffs[i];
        const t = (elapsed * 0.28 + sp.phase) % 1.0;
        const px = sp.ox + Math.sin(elapsed * 1.4 + sp.swayOffset) * 0.12 + t * 0.22;
        const py = sp.oy + t * 1.45;
        const pz = sp.oz + Math.cos(elapsed * 1.1 + sp.swayOffset) * 0.08;
        const sc = 0.55 + t * 1.15;
        this._dummy.position.set(px, py, pz);
        this._dummy.scale.setScalar(sc * (1.0 - t * 0.55));
        this._dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.smokeMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.skyLanternsMesh) {
      for (let i = 0; i < this.skyLanternData.length; i += 1) {
        const sl = this.skyLanternData[i];
        const ySpan = 14;
        const y = ((sl.baseY + elapsed * sl.speed + 4.0) % ySpan) - 2.0;
        const x = sl.baseX + Math.sin(elapsed * 0.45 + sl.phase) * 0.85;
        this._dummy.position.set(x, y, sl.baseZ);
        this._dummy.rotation.set(0.05 * Math.sin(elapsed + sl.phase), elapsed * 0.4 + sl.phase, 0);
        this._dummy.scale.setScalar(sl.scale);
        this._dummy.updateMatrix();
        this.skyLanternsMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.skyLanternsMesh.instanceMatrix.needsUpdate = true;
    }

    // Sương thể tích
    for (let i = 0; i < this.fogPlanes.length; i += 1) {
      const u = this.fogPlanes[i].material.uniforms;
      u.uTime.value = elapsed;
      u.uBlizzard.value = this.blizzardIntensity;
    }

    // 3 lớp tuyết instancing
    for (let i = 0; i < this.snowLayers.length; i += 1) {
      const u = this.snowLayers[i].mat.uniforms;
      u.uTime.value = elapsed;
      u.uBlizzard.value = this.blizzardIntensity;
    }

    // Chuyển động camera mượt mà (Hub vs Sky Inspect + Gyroscope parallax + Shake)
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();

    if (this.skyInspectMode) {
      desiredCamPos.set(parallax.x * 1.4, -0.35 - parallax.y * 0.6, 5.2);
      desiredTarget.copy(this.nameCenterDir).multiplyScalar(32);
      desiredTarget.x += parallax.x * 3.2;
      desiredTarget.y -= parallax.y * 2.0;
    } else {
      const aspect = this.camera.aspect || 0.5;
      const baseZ = aspect < 0.65 ? 12.6 : 11.2;
      desiredCamPos.set(
        parallax.x * 1.75,
        1.95 - parallax.y * 0.75,
        baseZ - Math.abs(parallax.x) * 0.35
      );
      desiredTarget.set(parallax.x * 0.28, 0.88 - parallax.y * 0.16, 0);
    }

    if (!this.isRigDriving) {
      if (!this.isEntering) {
        this.camPosCurrent.x = damp(this.camPosCurrent.x, desiredCamPos.x, 4.2, dt);
        this.camPosCurrent.y = damp(this.camPosCurrent.y, desiredCamPos.y, 4.2, dt);
        this.camPosCurrent.z = damp(this.camPosCurrent.z, desiredCamPos.z, 4.2, dt);

        this.camTargetCurrent.x = damp(this.camTargetCurrent.x, desiredTarget.x, 4.5, dt);
        this.camTargetCurrent.y = damp(this.camTargetCurrent.y, desiredTarget.y, 4.5, dt);
        this.camTargetCurrent.z = damp(this.camTargetCurrent.z, desiredTarget.z, 4.5, dt);
      }

      // Rung nhẹ camera trong cơn bão tuyết
      const shakeAmt = this.blizzardIntensity * 0.085;
      this.shakeOffset.set(
        Math.sin(elapsed * 34.0) * shakeAmt,
        Math.cos(elapsed * 29.0) * shakeAmt * 0.7,
        0
      );

      this.camera.position.copy(this.camPosCurrent).add(this.shakeOffset);
      this.camera.lookAt(this.camTargetCurrent);
    }
  }

  onQualityChange(settings, dpr) {
    if (this.skyStarMat) this.skyStarMat.uniforms.uPixelRatio.value = dpr;
    if (this.nameStarMat) this.nameStarMat.uniforms.uPixelRatio.value = dpr;

    this.auroraMeshes.forEach((m) => {
      m.material.uniforms.uQuality.value = settings.auroraQuality;
    });

    this.fogPlanes.forEach((plane, idx) => {
      plane.visible = idx < settings.fogLayers;
    });

    if (this.snowLayers.length === 3) {
      this.snowLayers[0].inst.count = Math.min(
        this.snowLayers[0].maxCount,
        settings.snowInteriorCount
      );
      this.snowLayers[1].inst.count = Math.min(
        this.snowLayers[1].maxCount,
        settings.snowMidCount
      );
      this.snowLayers[2].inst.count = Math.min(
        this.snowLayers[2].maxCount,
        settings.snowForegroundCount
      );
    }
  }

  dispose() {
    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
      canvas.removeEventListener('pointerup', this._onCanvasPointerUp);
    }
    window.removeEventListener('pointercancel', this._onCanvasPointerUp);
    if (this._unsubShake) {
      this._unsubShake();
      this._unsubShake = null;
    }
    if (this.blizzardTween) {
      this.blizzardTween.kill();
    }
    gsap.killTweensOf(this.arrivalState);
    if (this.village) {
      this.village.dispose();
    }
    if (this.santaSleigh) {
      this.santaSleigh.dispose();
    }
    if (this.godRayTex) {
      this.godRayTex.dispose();
    }
    if (this.snowFloorTex) {
      this.snowFloorTex.dispose();
    }
    super.dispose();
  }
}

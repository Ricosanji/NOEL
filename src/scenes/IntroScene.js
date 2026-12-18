import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createSnowGlobeGlassMaterial } from '../shaders/snowGlobeGlassShader.js';
import { createSnowParticlesMaterial } from '../shaders/snowParticlesShader.js';
import {
  createConstellationLineMaterial,
  createStarfieldMaterial
} from '../shaders/starfieldShader.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import {
  CatmullRomCameraRig,
  LogarithmicSpiralWarp,
  QuaternionOrbitSolver
} from '../utils/cinematicMath.js';
import { buildNameConstellation } from '../utils/constellationBuilder.js';
import { createPRNG, damp } from '../utils/math.js';
import { BaseScene } from './BaseScene.js';

/**
 * Scene mở đầu điện ảnh 3D:
 * - Bầu trời sao kỷ niệm + chòm sao tên riêng.
 * - Hỗn Thiên Nghi 3D (Celestial Astrolabe) giải bằng Quaternion Orbit Solver ôm lõi cầu pha lê.
 * - Đường hầm xoắn ốc Logarit 360 tia sáng pha lê (InstancedMesh).
 * - Quỹ đạo camera Catmull-Rom Spline lao xuyên cổng không gian bước vào quả cầu tuyết.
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
    this.portalGlassMat = null;
    this.portalCoreMat = null;
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    // 3D Astrolabe & Portal Core
    this.astrolabeGroup = null;
    this.astrolabeRings = [];
    this.portalCoreMesh = null;

    // 3D Logarithmic Spiral Warp Tunnel
    this.warpMesh = null;
    this.warpItems = [];
    this.flowAccum = 0;

    // Animation state proxies
    this.diveState = {
      alignFactor: 0,
      gateOpen: 0,
      warpSpeed: 0.45,
      splineT: 0
    };
    this.isRigControlled = true;
    this.isDiving = false;
    this.camPosBase = new THREE.Vector3(0, 1.55, 11.2);

    this.shootingStar = null;
    this.shootingTimer = 1.4;

    this._dummy = new THREE.Object3D();
    this._tmpPos = new THREE.Vector3();
    this._tmpScale = new THREE.Vector3();
  }

  async init() {
    if (this.context.engine && this.context.engine.envMap) {
      this.scene.environment = this.context.engine.envMap;
    }

    this._setupLights();
    this._buildSkyAndAurora();
    this._buildCelestialAstrolabe();
    this._buildWarpTunnel();
    this._buildDustAndMeteor();

    this.camera.position.set(2.4, -2.2, 18.5);
    this.camera.lookAt(0, 1.85, -1.6);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#88b8ff', '#10152a', 0.85));
    const keyLight = new THREE.DirectionalLight('#ffe4ae', 1.45);
    keyLight.position.set(4, 6, 8);
    this.scene.add(keyLight);

    const rimLight = new THREE.PointLight('#6ef0c8', 2.4, 16);
    rimLight.position.set(0, 1.85, -1.6);
    this.scene.add(rimLight);
  }

  _buildSkyAndAurora() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;

    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 88, 950);
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    starGeo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));

    this.starMat = createStarfieldMaterial(dpr);
    this.skyGroup.add(new THREE.Points(starGeo, this.starMat));

    const nameData = buildNameConstellation(CONFIG.NAME, 78);
    const nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute('position', new THREE.BufferAttribute(nameData.starPositions, 3));
    nGeo.setAttribute('aSize', new THREE.BufferAttribute(nameData.starSizes, 1));
    nGeo.setAttribute('aColor', new THREE.BufferAttribute(nameData.starColors, 3));
    nGeo.setAttribute('aPhase', new THREE.BufferAttribute(nameData.starPhases, 1));
    nGeo.setAttribute('aHero', new THREE.BufferAttribute(nameData.starHeroes, 1));
    this.nameStarMat = createStarfieldMaterial(dpr);
    this.nameStarMat.uniforms.uOpacity.value = 0.65;
    this.scene.add(new THREE.Points(nGeo, this.nameStarMat));

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(nameData.linePositions, 3));
    this.nameLineMat = createConstellationLineMaterial({ color: '#f8d892', opacity: 0.24 });
    this.scene.add(new THREE.LineSegments(lGeo, this.nameLineMat));

    const auroraGeo = new THREE.PlaneGeometry(58, 20, 32, 10);
    this.auroraMat = createAuroraMaterial({ opacity: 0.78, phase: 0.5, quality: 1.0 });
    const auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    auroraMesh.position.set(0, 8.2, -34);
    auroraMesh.rotation.x = 0.22;
    this.scene.add(auroraMesh);
  }

  _buildCelestialAstrolabe() {
    this.astrolabeGroup = new THREE.Group();
    this.astrolabeGroup.position.set(0, 1.85, -1.6);
    this.scene.add(this.astrolabeGroup);

    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2cc7e',
      roughness: 0.22,
      metalness: 0.88,
      emissive: '#6e4c14',
      emissiveIntensity: 0.45
    });

    const gemMat = new THREE.MeshStandardMaterial({
      color: '#a8ffe8',
      emissive: '#6ef0c8',
      emissiveIntensity: 2.2,
      roughness: 0.15
    });

    const ringSpecs = [
      {
        radius: 2.38,
        tube: 0.036,
        axis: new THREE.Vector3(0.45, 0.88, 0.15),
        speed: 0.42,
        aligned: new THREE.Euler(0, 0, 0)
      },
      {
        radius: 1.88,
        tube: 0.032,
        axis: new THREE.Vector3(-0.75, 0.42, 0.51),
        speed: -0.62,
        aligned: new THREE.Euler(0, 0, Math.PI * 0.25)
      },
      {
        radius: 1.38,
        tube: 0.028,
        axis: new THREE.Vector3(0.28, -0.58, 0.76),
        speed: 0.84,
        aligned: new THREE.Euler(0, 0, 0)
      }
    ];

    const gemGeo = new THREE.OctahedronGeometry(0.08, 0);
    ringSpecs.forEach((spec) => {
      const ringGroup = new THREE.Group();
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(spec.radius, spec.tube, 12, 64),
        goldMat
      );
      ringGroup.add(torus);

      for (let k = 0; k < 4; k += 1) {
        const ang = (k * Math.PI) / 2;
        const gem = new THREE.Mesh(gemGeo, gemMat);
        gem.position.set(Math.cos(ang) * spec.radius, Math.sin(ang) * spec.radius, 0);
        ringGroup.add(gem);
      }

      this.astrolabeGroup.add(ringGroup);
      this.astrolabeRings.push({
        mesh: ringGroup,
        state: QuaternionOrbitSolver.createRingState(spec.axis, spec.speed, spec.aligned)
      });
    });

    // Lõi pha lê Quả Cầu Tuyết thu nhỏ phát sáng bên trong Hỗn Thiên Nghi
    this.portalGlassMat = createSnowGlobeGlassMaterial();
    const crystalShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 32, 24),
      this.portalGlassMat
    );
    crystalShell.renderOrder = 6;
    this.astrolabeGroup.add(crystalShell);

    this.portalCoreMat = new THREE.MeshBasicMaterial({
      color: '#96f7de',
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.portalCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 20, 16),
      this.portalCoreMat
    );
    this.astrolabeGroup.add(this.portalCoreMesh);
  }

  _buildWarpTunnel() {
    const count = 360;
    this.warpItems = LogarithmicSpiralWarp.generateStreamers(count, 'aurora_intro_tunnel_v2');

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.warpMesh = new THREE.InstancedMesh(geo, mat, count);
    this.warpMesh.frustumCulled = false;

    const palette = ['#7ef5d4', '#9cd8ff', '#ffe49e', '#ffc2dc'];
    const cTmp = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      const it = this.warpItems[i];
      LogarithmicSpiralWarp.evaluateStreamer(it, 0, 0, this._tmpPos, this._tmpScale);
      this._dummy.position.copy(this._tmpPos);
      this._dummy.scale.copy(this._tmpScale);
      this._dummy.updateMatrix();
      this.warpMesh.setMatrixAt(i, this._dummy.matrix);
      this.warpMesh.setColorAt(i, cTmp.set(palette[it.paletteIdx]));
    }
    this.warpMesh.instanceMatrix.needsUpdate = true;
    if (this.warpMesh.instanceColor) this.warpMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.warpMesh);
  }

  _buildDustAndMeteor() {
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

    // Bụi tinh tú nhẹ
    const maxDust = 180;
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
      size: 0.085,
      opacity: 0.52,
      areaRadius: 11,
      areaHeight: 16,
      yOffset: 0,
      fallSpeed: 0.25,
      globeClip: 0.0,
      softness: 0.78
    });

    const dustMesh = new THREE.InstancedMesh(dustGeo, this.dustMat, maxDust);
    dustMesh.frustumCulled = false;
    const identity = new THREE.Matrix4();
    for (let i = 0; i < maxDust; i += 1) {
      dustMesh.setMatrixAt(i, identity);
    }
    dustMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(dustMesh);
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.42);
    }

    // Quỹ đạo cần cẩu 3D Catmull-Rom đi vòng từ chân trời sao lên chiêm ngưỡng Hỗn Thiên Nghi
    const enterRig = new CatmullRomCameraRig({
      positions: [
        new THREE.Vector3(2.8, -2.6, 19.2),
        new THREE.Vector3(1.1, 0.1, 15.2),
        new THREE.Vector3(-0.45, 1.35, 12.6),
        new THREE.Vector3(0, 1.55, 11.2)
      ],
      targets: [
        new THREE.Vector3(0, 4.5, -18),
        new THREE.Vector3(0, 2.8, -10),
        new THREE.Vector3(0, 2.1, -3.5),
        new THREE.Vector3(0, 1.85, -1.6)
      ],
      fovs: [60, 54, 48, 46],
      rolls: [0.12, 0.05, -0.04, 0]
    });

    this.isRigControlled = true;
    this.diveState.splineT = 0;
    await gsap.to(this.diveState, {
      splineT: 1,
      duration: 2.75,
      ease: 'power3.out',
      onUpdate: () => {
        if (!this.isDiving && this.isRigControlled) {
          enterRig.applyToCamera(this.camera, this.diveState.splineT);
        }
      }
    });
    this.isRigControlled = false;
  }

  /**
   * Hội tụ 3 vòng Hỗn Thiên Nghi bằng Quaternion Slerp khi mở bảng xin quyền.
   */
  alignAstrolabe() {
    if (this.isDiving) return;
    gsap.to(this.diveState, {
      alignFactor: 1.0,
      warpSpeed: 1.35,
      duration: 1.15,
      ease: 'power3.inOut'
    });
    gsap.to(this.camPosBase, {
      z: 9.0,
      y: 1.72,
      duration: 1.15,
      ease: 'power2.out'
    });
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
    if (this.portalGlassMat) this.portalGlassMat.uniforms.uTime.value = elapsed;

    // Cập nhật 3 vòng Hỗn Thiên Nghi bằng QuaternionOrbitSolver
    for (let i = 0; i < this.astrolabeRings.length; i += 1) {
      const r = this.astrolabeRings[i];
      const { quaternion, scale } = QuaternionOrbitSolver.updateRing(
        r.state,
        dt,
        this.diveState.alignFactor,
        this.diveState.gateOpen
      );
      r.mesh.quaternion.copy(quaternion);
      r.mesh.scale.setScalar(scale);
    }

    if (this.portalCoreMesh && this.portalCoreMat) {
      const corePulse = 1.0 + Math.sin(elapsed * 3.2) * 0.08 + this.diveState.alignFactor * 0.35;
      this.portalCoreMesh.scale.setScalar(corePulse * (1 + this.diveState.gateOpen * 0.8));
      this.portalCoreMat.opacity = 0.45 + this.diveState.alignFactor * 0.42;
    }

    // Cập nhật đường hầm xoắn ốc Logarit 360 vệt sáng
    if (this.warpMesh) {
      this.flowAccum += dt * this.diveState.warpSpeed;
      const warpFactor = Math.min(1, Math.max(0, (this.diveState.warpSpeed - 0.45) / 14.0));
      for (let i = 0; i < this.warpItems.length; i += 1) {
        LogarithmicSpiralWarp.evaluateStreamer(
          this.warpItems[i],
          this.flowAccum,
          warpFactor,
          this._tmpPos,
          this._tmpScale
        );
        this._dummy.position.copy(this._tmpPos);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.copy(this._tmpScale);
        this._dummy.updateMatrix();
        this.warpMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.warpMesh.instanceMatrix.needsUpdate = true;
      this.warpMesh.material.opacity = 0.42 + warpFactor * 0.55;
    }

    this.shootingTimer -= dt;
    if (this.shootingTimer <= 0) {
      this.shootingTimer = 4.6 + Math.random() * 3.0;
      this._launchShootingStar();
    }

    this.skyGroup.rotation.y = elapsed * 0.012;

    if (!this.isRigControlled && !this.isDiving && this.context.sensors) {
      const p = this.context.sensors.getParallax();
      this.camera.position.x = damp(this.camera.position.x, this.camPosBase.x + p.x * 0.95, 4.5, dt);
      this.camera.position.y = damp(this.camera.position.y, this.camPosBase.y - p.y * 0.48, 4.5, dt);
      this.camera.position.z = damp(this.camera.position.z, this.camPosBase.z, 4.5, dt);
      this.camera.lookAt(0, 1.85, -1.6);
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.nameStarMat) this.nameStarMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  /**
   * Cảnh kết nối 3D ngoạn mục (2.1s): Mở cổng Hỗn Thiên Nghi, đẩy tốc độ xoắn ốc Logarit
   * và phóng camera Catmull-Rom xuyên qua lõi pha lê bước vào thế giới Quả Cầu Tuyết.
   */
  async exit() {
    this.isDiving = true;
    this.isRigControlled = true;

    const reduced = this.context.engine?.qualityManager?.isReducedEffects();
    const dur = reduced ? 0.45 : 2.1;

    const startPos = this.camera.position.clone();
    const diveRig = new CatmullRomCameraRig({
      positions: [
        startPos,
        new THREE.Vector3(0.28, 1.82, 3.2),
        new THREE.Vector3(-0.18, 1.85, -1.6),
        new THREE.Vector3(0, 1.92, -10.5)
      ],
      targets: [
        new THREE.Vector3(0, 1.85, -1.6),
        new THREE.Vector3(0, 1.85, -8.0),
        new THREE.Vector3(0, 1.9, -18.0),
        new THREE.Vector3(0, 2.0, -32.0)
      ],
      fovs: [this.camera.fov, 54, 68, 86],
      rolls: [0, -0.16, 0.14, 0]
    });

    this.diveState.splineT = 0;
    await Promise.all([
      gsap.to(this.diveState, {
        alignFactor: 1.0,
        warpSpeed: reduced ? 2.5 : 17.5,
        duration: dur * 0.85,
        ease: 'power2.in'
      }),
      gsap.to(this.diveState, {
        gateOpen: 1.0,
        duration: dur * 0.75,
        delay: dur * 0.2,
        ease: 'power3.inOut'
      }),
      gsap.to(this.diveState, {
        splineT: 1.0,
        duration: dur,
        ease: 'power3.in',
        onUpdate: () => {
          diveRig.applyToCamera(this.camera, this.diveState.splineT);
        }
      })
    ]);
  }

  dispose() {
    gsap.killTweensOf(this.diveState);
    gsap.killTweensOf(this.camPosBase);
    super.dispose();
  }
}

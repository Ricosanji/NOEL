import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { BaseScene } from '../scenes/BaseScene.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createSkiTrackMaterial } from '../shaders/skiTrackShader.js';
import { createSnowParticlesMaterial } from '../shaders/snowParticlesShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { DifficultyDirector, SolvableTrackGenerator } from '../utils/gameAlgorithms.js';
import { clamp, damp } from '../utils/math.js';

const LEVEL_CONFIGS = {
  1: {
    label: 'Mức I · Nhịp 108 nhịp/phút',
    bpm: 108,
    baseSpeed: 16.0,
    courseLength: 680,
    spawnInterval: 0.68,
    bossDrain: 0.068,
    targetGifts: 14
  },
  2: {
    label: 'Mức II · Nhịp 122 nhịp/phút',
    bpm: 122,
    baseSpeed: 19.0,
    courseLength: 840,
    spawnInterval: 0.54,
    bossDrain: 0.085,
    targetGifts: 18
  },
  3: {
    label: 'Mức III · Tuyết Lở 136 nhịp/phút',
    bpm: 136,
    baseSpeed: 22.0,
    courseLength: 1000,
    spawnInterval: 0.43,
    bossDrain: 0.102,
    targetGifts: 22
  }
};

export class AuroraSkiGame extends BaseScene {
  constructor(context) {
    super(context);
    this.level = clamp(context.level || 1, 1, 3);
    this.cfg = LEVEL_CONFIGS[this.level];
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.onCompleteResult = context.onCompleteResult;

    this.scene.background = new THREE.Color('#040815');
    this.scene.fog = new THREE.FogExp2('#060d20', 0.017);

    this.phase = 'tutorial'; // tutorial | playing | ended
    this.distance = 0;
    this.scrollAccum = 0;
    this.hearts = 3;
    this.giftsCollected = 0;
    this.combo = 0;
    this.score = 0;
    this.invulnTimer = 0;
    this.boostTimer = 0;

    // Beat clock
    this.beatPeriod = 60 / this.cfg.bpm;
    this.beatTimer = 0;
    this.beatCount = 0;
    this.beatPulse = 0;

    // Boss Tuyết Lở
    this.bossActive = false;
    this.avalancheGap = 0.82; // 0 = bị nuốt, 1 = an toàn
    this.bossWall = null;

    // Player sleigh
    this.playerX = 0;
    this.playerGroup = null;
    this.steerLeft = false;
    this.steerRight = false;
    this.keys = { left: false, right: false };

    // Pools & Procedural Track Director
    this.trackGen = new SolvableTrackGenerator(5);
    this.director = new DifficultyDirector();
    this.entities = [];
    this.spawnTimer = 0.9;
    this.finishArch = null;

    this.trackMat = null;
    this.auroraMat = null;
    this.starMat = null;
    this.snowMat = null;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
  }

  async init() {
    this._setupLights();
    this._buildSkyAndTrack();
    this._buildPlayerSleigh();
    this._buildAvalancheBoss();
    this._buildFinishArch();
    this._buildSnowLayer();
    this._mountCustomHud();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.camera.position.set(0, 3.1, 6.2);
    this.camera.lookAt(0, 0.8, -10);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#86b8ff', '#16223b', 0.8));
    const moon = new THREE.DirectionalLight('#cce4ff', 1.1);
    moon.position.set(-5, 14, 6);
    this.scene.add(moon);
  }

  _buildSkyAndTrack() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 84, 700);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.85, phase: 2.2, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(58, 22, 28, 10), this.auroraMat);
    aurora.position.set(0, 14, -42);
    aurora.rotation.x = 0.22;
    this.scene.add(aurora);

    this.trackMat = createSkiTrackMaterial();
    const track = new THREE.Mesh(new THREE.PlaneGeometry(16, 96, 1, 1), this.trackMat);
    track.rotation.x = -Math.PI / 2;
    track.position.set(0, 0, -40);
    this.scene.add(track);
  }

  _buildPlayerSleigh() {
    this.playerGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#1b2438',
      roughness: 0.35,
      metalness: 0.55
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2cc7e',
      emissive: '#a87822',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.85
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 1.35), bodyMat);
    hull.position.y = 0.22;
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.58, 4), bodyMat);
    cowl.rotation.x = -Math.PI / 2;
    cowl.rotation.z = Math.PI / 4;
    cowl.position.set(0, 0.24, -0.82);

    const runnerGeo = new THREE.BoxGeometry(0.06, 0.06, 1.65);
    const runnerL = new THREE.Mesh(runnerGeo, goldMat);
    runnerL.position.set(-0.34, 0.04, 0);
    const runnerR = runnerL.clone();
    runnerR.position.x = 0.34;

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: '#ffe59d',
        emissive: '#ffbe55',
        emissiveIntensity: 2.8
      })
    );
    beacon.position.set(0, 0.45, -0.15);

    const sleighLight = new THREE.PointLight('#ffd284', 2.4, 7);
    sleighLight.position.set(0, 0.7, -0.6);

    this.playerGroup.add(hull, cowl, runnerL, runnerR, beacon, sleighLight);
    this.playerGroup.position.set(0, 0, 0);
    this.scene.add(this.playerGroup);
  }

  _buildAvalancheBoss() {
    this.bossWall = new THREE.Group();
    const snowMat = new THREE.MeshStandardMaterial({
      color: '#dce9fa',
      emissive: '#35507a',
      emissiveIntensity: 0.4,
      roughness: 0.75
    });

    for (let i = -3; i <= 3; i += 1) {
      const r = 1.35 + (i % 2 === 0 ? 0.35 : 0);
      const wave = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), snowMat);
      wave.position.set(i * 1.4, 0.9 + Math.abs(i % 2) * 0.45, 0);
      this.bossWall.add(wave);
    }
    this.bossWall.position.set(0, 0, 9.5);
    this.bossWall.visible = false;
    this.scene.add(this.bossWall);
  }

  _buildFinishArch() {
    this.finishArch = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f7d588',
      emissive: '#ffba4d',
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.8
    });
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8);
    const pL = new THREE.Mesh(pillarGeo, goldMat);
    pL.position.set(-3.2, 2.1, 0);
    const pR = pL.clone();
    pR.position.x = 3.2;

    const beam = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.16, 10, 28, Math.PI), goldMat);
    beam.position.set(0, 4.0, 0);

    this.finishArch.add(pL, pR, beam);
    this.finishArch.position.set(0, 0, -90);
    this.finishArch.visible = false;
    this.scene.add(this.finishArch);
  }

  _buildSnowLayer() {
    const count = 240;
    const quad = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i += 1) {
      seeds[i * 4] = Math.random();
      seeds[i * 4 + 1] = Math.random() * Math.PI * 2;
      seeds[i * 4 + 2] = Math.random();
      seeds[i * 4 + 3] = 0.6 + Math.random() * 0.8;
    }
    quad.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.snowMat = createSnowParticlesMaterial({
      size: 0.11,
      opacity: 0.72,
      areaRadius: 12,
      areaHeight: 14,
      yOffset: 3.0,
      fallSpeed: 2.2,
      globeClip: 0.0,
      softness: 0.55
    });
    const inst = new THREE.InstancedMesh(quad, this.snowMat, count);
    inst.frustumCulled = false;
    const id = new THREE.Matrix4();
    for (let i = 0; i < count; i += 1) inst.setMatrixAt(i, id);
    inst.instanceMatrix.needsUpdate = true;
    this.scene.add(inst);
  }

  _mountCustomHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Trượt Tuyết Cực Quang',
      levelLabel: this.cfg.label,
      metricLabel: '0 quà'
    });

    this.hud.setCustomSlotHtml(`
      <div class="ski-boss-bar glass-panel" data-role="boss-bar">
        <div class="ski-boss-head">
          <span>⚠ CƠN TUYẾT LỞ PHÍA SAU</span>
          <span data-role="boss-pct">An toàn</span>
        </div>
        <div class="gauge-track">
          <div class="gauge-fill is-danger" data-role="boss-fill" style="width:82%;"></div>
        </div>
      </div>

      <div class="ski-status-strip glass-panel">
        <div class="ski-hearts" data-role="hearts">♥♥♥</div>
        <div class="ski-progress-wrap">
          <div class="ski-progress-lbl">
            <span>Quãng đường</span>
            <span data-role="pct-lbl">0%</span>
          </div>
          <div class="gauge-track">
            <div class="gauge-fill" data-role="dist-fill"></div>
          </div>
        </div>
      </div>

      <div class="ski-steer-pads">
        <button type="button" class="ski-steer-btn glass-panel" data-steer="left">◀ Nghiêng Trái</button>
        <button type="button" class="ski-steer-btn glass-panel" data-steer="right">Nghiêng Phải ▶</button>
      </div>
    `);

    const slot = this.hud.getCustomSlotElement();
    const leftBtn = slot?.querySelector('[data-steer="left"]');
    const rightBtn = slot?.querySelector('[data-steer="right"]');

    if (leftBtn) {
      leftBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.steerLeft = true;
        leftBtn.classList.add('is-active');
      });
      const stopLeft = () => {
        this.steerLeft = false;
        leftBtn.classList.remove('is-active');
      };
      leftBtn.addEventListener('pointerup', stopLeft);
      leftBtn.addEventListener('pointercancel', stopLeft);
      leftBtn.addEventListener('pointerleave', stopLeft);
    }

    if (rightBtn) {
      rightBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.steerRight = true;
        rightBtn.classList.add('is-active');
      });
      const stopRight = () => {
        this.steerRight = false;
        rightBtn.classList.remove('is-active');
      };
      rightBtn.addEventListener('pointerup', stopRight);
      rightBtn.addEventListener('pointercancel', stopRight);
      rightBtn.addEventListener('pointerleave', stopRight);
    }
  }

  _onKeyDown(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
  }

  _onKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.35, 0.45);
    }
    if (this.hud) {
      this.hud.showTutorial({
        badge: `TRÒ CHƠI III · ${this.cfg.label.toUpperCase()}`,
        title: 'Trượt Tuyết Dưới Cực Quang',
        steps: [
          'Nghiêng điện thoại (hoặc chạm giữ 2 nút Trái/Phải) để lạng lách qua rừng thông và trụ băng.',
          'Nhặt hộp quà Giáng Sinh theo nhịp nhạc để tích điểm và giữ chuỗi liên tiếp.',
          'Chặng cuối có CƠN TUYẾT LỞ đuổi sát phía sau: hãy ăn Ngôi Sao Vàng tăng tốc để thoát khỏi cơn lũ tuyết!'
        ],
        ctaLabel: 'Bắt đầu trượt xuống núi',
        onStart: () => {
          this.phase = 'playing';
        }
      });
    } else {
      this.phase = 'playing';
    }
  }

  _spawnRow() {
    const laneX = [-3.0, -1.5, 0.0, 1.5, 3.0];
    const row = this.trackGen.nextRow({
      bossActive: this.bossActive,
      difficulty: this.level
    });

    for (let k = 0; k < row.obstacleLanes.length; k += 1) {
      const idx = row.obstacleLanes[k];
      const kind =
        this.bossActive && Math.random() < 0.48
          ? 'boulder'
          : (idx + k) % 2 === 0
            ? 'pine'
            : 'ice';
      const mesh = this._createObstacleMesh(kind);
      mesh.position.set(laneX[idx], 0, -68 - k * 3.4);
      this.scene.add(mesh);
      this.entities.push({
        type: 'obstacle',
        kind,
        mesh,
        radius: kind === 'boulder' ? 0.72 : 0.62,
        speedMult: kind === 'boulder' ? 1.24 : 1.0
      });
    }

    // Sinh quà theo rãnh an toàn & ngôi sao tăng tốc khi Boss hoặc nhịp nhấn
    const isBoost = this.bossActive
      ? row.isWaveAccent || Math.random() < 0.38
      : row.isWaveAccent && Math.random() < 0.4;
    const itemMesh = this._createCollectibleMesh(isBoost);
    itemMesh.position.set(laneX[row.giftLane], 0.45, -70);
    this.scene.add(itemMesh);
    this.entities.push({
      type: isBoost ? 'boost' : 'gift',
      mesh: itemMesh,
      radius: 0.78,
      speedMult: 1.0
    });
  }

  _createObstacleMesh(kind) {
    if (kind === 'pine') {
      const g = new THREE.Group();
      const lower = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.35, 7),
        new THREE.MeshStandardMaterial({ color: '#143832', roughness: 0.85 })
      );
      lower.position.y = 0.85;
      const snowCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 0.85, 7),
        new THREE.MeshStandardMaterial({ color: '#eaf3ff', roughness: 0.75 })
      );
      snowCap.position.y = 1.4;
      g.add(lower, snowCap);
      return g;
    }

    if (kind === 'boulder') {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.66, 0),
        new THREE.MeshStandardMaterial({
          color: '#e5f1ff',
          emissive: '#355c8c',
          emissiveIntensity: 0.35,
          roughness: 0.6
        })
      );
      m.position.y = 0.66;
      return m;
    }

    const ice = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.58, 0),
      new THREE.MeshStandardMaterial({
        color: '#8fe1ff',
        emissive: '#226596',
        emissiveIntensity: 0.55,
        roughness: 0.18
      })
    );
    ice.scale.set(0.85, 1.45, 0.85);
    ice.position.y = 0.75;
    return ice;
  }

  _createCollectibleMesh(isBoost) {
    if (isBoost) {
      return new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({
          color: '#fff1a6',
          emissive: '#ffbe42',
          emissiveIntensity: 2.5,
          roughness: 0.2
        })
      );
    }

    const gift = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 0.55),
      new THREE.MeshStandardMaterial({
        color: '#c9384a',
        emissive: '#4d1018',
        emissiveIntensity: 0.4,
        roughness: 0.4
      })
    );
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.14, 0.6),
      new THREE.MeshStandardMaterial({
        color: '#f7d588',
        emissive: '#c48d2b',
        emissiveIntensity: 0.8
      })
    );
    gift.add(box, ribbon);
    return gift;
  }

  _triggerWin() {
    if (this.phase === 'ended') return;
    this.phase = 'ended';

    const stars =
      this.hearts === 3 && this.giftsCollected >= this.cfg.targetGifts
        ? 3
        : this.hearts >= 2 && this.giftsCollected >= Math.floor(this.cfg.targetGifts * 0.6)
          ? 2
          : 1;

    if (this.sfx) this.sfx.playVictory(stars);
    Haptics.lantern();

    this._schedule(() => {
      if (typeof this.onCompleteResult === 'function') {
        const finalScore = this.score + this.hearts * 300;
        this.onCompleteResult({
          won: true,
          stars,
          score: finalScore,
          headline: 'Thoát Khỏi Cơn Tuyết Lở!',
          subtitle: 'Em đã lướt xuyên cực quang theo nhịp nhạc và về đích an toàn.',
          stats: [
            { label: 'Quà đã nhặt', value: `${this.giftsCollected}` },
            { label: 'Trái tim còn', value: `${this.hearts}/3` }
          ]
        });
      }
    }, 600);
  }

  _triggerLose(reason) {
    if (this.phase === 'ended') return;
    this.phase = 'ended';

    if (this.sfx) this.sfx.playDefeat();
    Haptics.blizzard();

    this._schedule(() => {
      if (typeof this.onCompleteResult === 'function') {
        this.onCompleteResult({
          won: false,
          stars: 0,
          score: this.score,
          headline: 'Bị Tuyết Lở Cuốn Trôi',
          subtitle: reason,
          stats: [
            { label: 'Quãng đường', value: `${Math.round((this.distance / this.cfg.courseLength) * 100)}%` },
            { label: 'Quà đã nhặt', value: `${this.giftsCollected}` }
          ]
        });
      }
    }, 550);
  }

  update(dt, elapsed) {
    if (this.context.sensors) {
      this.context.sensors.update(dt);
    }

    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = elapsed;
      this.auroraMat.uniforms.uBreath.value = this.beatPulse * 0.85;
      this.auroraMat.uniforms.uBlizzard.value = this.bossActive ? 0.55 : 0.0;
    }
    if (this.snowMat) {
      this.snowMat.uniforms.uTime.value = elapsed;
      this.snowMat.uniforms.uBlizzard.value = this.bossActive ? 0.85 : 0.15;
    }

    if (this.phase !== 'playing') return;

    // 1. Nhịp nhạc & tốc độ thay đổi theo tiết tấu
    this.beatTimer += dt;
    if (this.beatTimer >= this.beatPeriod) {
      this.beatTimer -= this.beatPeriod;
      this.beatCount += 1;
      this.beatPulse = 1.0;
      if (this.sfx) this.sfx.playBeatTick(this.beatCount % 4 === 0);
    }
    this.beatPulse = damp(this.beatPulse, 0, 7.5, dt);

    const rhythmSurge = Math.sin((this.beatCount + this.beatTimer / this.beatPeriod) * Math.PI * 0.5) * 1.4;
    if (this.boostTimer > 0) this.boostTimer -= dt;
    const boostAdd = this.boostTimer > 0 ? 7.5 : 0;
    const slowPenalty = this.invulnTimer > 0 ? 0.68 : 1.0;
    const currentSpeed = (this.cfg.baseSpeed * this.director.getSpeedScale() + rhythmSurge + boostAdd) * slowPenalty;

    this.distance += currentSpeed * dt;
    this.scrollAccum += currentSpeed * dt * 0.36;

    const progress = clamp(this.distance / this.cfg.courseLength, 0, 1);

    // 2. Kích hoạt Boss Tuyết Lở ở 62% đường đua
    if (progress >= 0.62 && !this.bossActive) {
      this.bossActive = true;
      this.bossWall.visible = true;
      if (this.sfx) this.sfx.playAvalancheRumble();
      Haptics.blizzard();
      if (this.hud) {
        this.hud.showToast('CẢNH BÁO: CƠN TUYẾT LỞ ĐANG ĐUỔI THEO!', true);
      }
    }

    if (this.bossActive) {
      const recovery = this.boostTimer > 0 ? 0.22 : 0;
      this.avalancheGap = clamp(this.avalancheGap - (this.cfg.bossDrain - recovery) * dt, 0, 1);
      this.bossWall.position.z = 1.2 + this.avalancheGap * 7.2;
      this.bossWall.position.x = Math.sin(elapsed * 5.0) * 0.25;

      if (this.avalancheGap <= 0.01) {
        this._triggerLose('Cơn tuyết lở khổng lồ đã đuổi kịp xe trượt tuyết của em!');
        return;
      }
    }

    // Cổng đích hiện dần ở 12% cuối
    if (progress >= 0.86) {
      this.finishArch.visible = true;
      this.finishArch.position.z = -((1.0 - progress) * this.cfg.courseLength);
    }

    if (progress >= 1.0) {
      this._triggerWin();
      return;
    }

    // 3. Lái xe trượt bằng Gyro + Nút chạm + Phím
    const gyroX = this.context.sensors ? this.context.sensors.getParallax().x : 0;
    const btnSteer = (this.steerRight || this.keys.right ? 1 : 0) - (this.steerLeft || this.keys.left ? 1 : 0);
    const steerTarget = clamp(gyroX * 1.4 + btnSteer * 0.95, -1, 1);

    this.playerX = clamp(this.playerX + steerTarget * 9.5 * dt, -3.55, 3.55);
    this.playerGroup.position.x = this.playerX;
    this.playerGroup.position.y = Math.abs(Math.sin(elapsed * 8.0)) * 0.05 + this.beatPulse * 0.04;
    this.playerGroup.rotation.z = damp(this.playerGroup.rotation.z, -steerTarget * 0.34, 9.0, dt);

    // 4. Sinh vật cản & quà tặng
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && progress < 0.92) {
      this.spawnTimer = this.cfg.spawnInterval * (0.85 + Math.random() * 0.3);
      this._spawnRow();
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    this.playerGroup.visible = this.invulnTimer <= 0 || Math.sin(elapsed * 30) > 0;

    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const ent = this.entities[i];
      ent.mesh.position.z += currentSpeed * ent.speedMult * dt;
      if (ent.kind === 'boulder') {
        ent.mesh.rotation.x += dt * 4.5;
      } else if (ent.type === 'gift' || ent.type === 'boost') {
        ent.mesh.rotation.y += dt * 2.5;
      }

      const dz = Math.abs(ent.mesh.position.z - this.playerGroup.position.z);
      const dx = Math.abs(ent.mesh.position.x - this.playerX);

      if (dz < 0.95 && dx < ent.radius + 0.34) {
        if (ent.type === 'gift') {
          this.giftsCollected += 1;
          this.combo += 1;
          this.director.recordSuccess();
          this.score += (100 + this.combo * 20) * this.director.getMultiplier();
          if (this.bossActive) {
            this.avalancheGap = clamp(this.avalancheGap + 0.06, 0, 1);
          }
          Haptics.light();
          if (this.sfx) this.sfx.playSkiCollect(this.combo);
        } else if (ent.type === 'boost') {
          this.boostTimer = 1.65;
          this.score += 250;
          this.avalancheGap = clamp(this.avalancheGap + 0.22, 0, 1);
          Haptics.lantern();
          if (this.sfx) this.sfx.playSkiBoost();
          if (this.hud) this.hud.showToast('Tăng tốc cực quang!');
        } else if (ent.type === 'obstacle' && this.invulnTimer <= 0) {
          this.invulnTimer = 1.1;
          this.hearts -= 1;
          this.combo = 0;
          this.director.recordMistake();
          if (this.bossActive) {
            this.avalancheGap = clamp(this.avalancheGap - 0.22, 0, 1);
          }
          Haptics.medium();
          if (this.sfx) this.sfx.playSkiHit();
          if (this.hearts <= 0) {
            this._triggerLose('Xe trượt tuyết đã va chạm quá nhiều chướng ngại vật.');
            return;
          }
        }

        this.scene.remove(ent.mesh);
        this._disposeObject(ent.mesh);
        this.entities.splice(i, 1);
        continue;
      }

      if (ent.mesh.position.z > 8) {
        this.scene.remove(ent.mesh);
        this._disposeObject(ent.mesh);
        this.entities.splice(i, 1);
      }
    }

    // 5. Shader & Camera rumble
    if (this.trackMat) {
      this.trackMat.uniforms.uTime.value = elapsed;
      this.trackMat.uniforms.uScroll.value = this.scrollAccum;
      this.trackMat.uniforms.uBeatPulse.value = this.beatPulse;
      this.trackMat.uniforms.uBossIntensity.value = this.bossActive ? 1.0 - this.avalancheGap * 0.5 : 0.0;
      this.trackMat.uniforms.uSteer.value = this.playerX / 3.55;
    }

    const shake = this.bossActive ? (1.0 - this.avalancheGap * 0.5) * 0.065 : 0;
    this.camera.position.x = damp(this.camera.position.x, this.playerX * 0.35, 6.0, dt) + Math.sin(elapsed * 32) * shake;
    this.camera.position.y = 3.1 + Math.cos(elapsed * 26) * shake;
    this.camera.lookAt(this.playerX * 0.45, 0.85, -12);

    // 6. Cập nhật HUD
    if (this.hud) {
      this.hud.setHeader({
        title: 'Trượt Tuyết Cực Quang',
        levelLabel: this.cfg.label,
        metricLabel: `${this.giftsCollected} quà · ${this.score}đ`
      });

      const slot = this.hud.getCustomSlotElement();
      if (slot) {
        const heartsEl = slot.querySelector('[data-role="hearts"]');
        const pctEl = slot.querySelector('[data-role="pct-lbl"]');
        const distFill = slot.querySelector('[data-role="dist-fill"]');
        const bossBar = slot.querySelector('[data-role="boss-bar"]');
        const bossFill = slot.querySelector('[data-role="boss-fill"]');
        const bossPct = slot.querySelector('[data-role="boss-pct"]');

        if (heartsEl) {
          heartsEl.innerHTML = [1, 2, 3]
            .map((h) => `<span class="ski-heart ${h > this.hearts ? 'is-lost' : ''}">♥</span>`)
            .join('');
        }
        if (pctEl) pctEl.textContent = `${Math.round(progress * 100)}%`;
        if (distFill) distFill.style.width = `${Math.round(progress * 100)}%`;

        if (bossBar) bossBar.classList.toggle('is-visible', this.bossActive);
        if (bossFill) bossFill.style.width = `${Math.round(this.avalancheGap * 100)}%`;
        if (bossPct) {
          bossPct.textContent = this.avalancheGap < 0.32 ? 'NGUY HIỂM!' : `${Math.round(this.avalancheGap * 100)}%`;
        }
      }
    }
  }

  _disposeObject(obj) {
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.entities.forEach((ent) => this._disposeObject(ent.mesh));
    this.entities = [];
    super.dispose();
  }
}

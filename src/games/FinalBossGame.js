import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { BaseScene } from '../scenes/BaseScene.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createBossAuraMaterial } from '../shaders/bossAuraShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { BossTacticalAI } from '../utils/advancedLogic.js';
import { DanmakuPatterns } from '../utils/gameAlgorithms.js';
import { clamp, damp } from '../utils/math.js';

const LEVEL_CONFIGS = {
  1: { label: 'Mức I · Thử Thách Dịu Êm', bossMaxHp: 180, bulletSpeed: 2.35, fireRate: 1.15, hearts: 5 },
  2: { label: 'Mức II · Đêm Đông Huyền Ảo', bossMaxHp: 240, bulletSpeed: 2.75, fireRate: 0.92, hearts: 4 },
  3: { label: 'Mức III · Huyền Thoại Cực Quang', bossMaxHp: 300, bulletSpeed: 3.15, fireRate: 0.76, hearts: 4 }
};

const PHASE_NAMES = ['I · Bông Tuyết Pha Lê', 'II · Đóa Hoa Bóng Đêm', 'III · Cơn Bão Cực Quang'];
const MAX_BULLETS = 320;
const MAX_PLAYER_BOLTS = 36;
const MAX_FW_SPARKS = 260;

export class FinalBossGame extends BaseScene {
  constructor(context) {
    super(context);
    this.level = clamp(context.level || 1, 1, 3);
    this.cfg = LEVEL_CONFIGS[this.level];
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.bossSfx = context.bossSfx;
    this.onCompleteResult = context.onCompleteResult;

    this.scene.background = new THREE.Color('#040713');

    this.phase = 'tutorial'; // tutorial | playing | fireworks | ended
    this.bossStage = 0; // 0, 1, 2
    this.bossHp = this.cfg.bossMaxHp;
    this.bossPos = new THREE.Vector3(0, 2.75, 0);
    this.bossDamageFlash = 0;
    this.fireTimer = 0.8;
    this.patternAngle = 0;

    this.playerPos = new THREE.Vector2(0, -2.35);
    this.playerPrevPos = new THREE.Vector2(0, -2.35);
    this.playerVel = new THREE.Vector2(0, 0);
    this.playerHearts = this.cfg.hearts;
    this.invulnTimer = 0;
    this.boltTimer = 0;
    this.hitsTaken = 0;
    this.elapsedPlay = 0;
    this.ai = new BossTacticalAI();
    this.laserMesh = null;
    this.laserMat = null;
    this.novaWave = null;
    this.novaWaveMat = null;
    this.novaProgress = -1;

    // Touch drag state
    this.dragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.keys = { up: false, down: false, left: false, right: false };

    // 3D Pools
    this.bullets = [];
    this.bulletMesh = null;
    this.playerBolts = [];
    this.boltMesh = null;
    this.fwSparks = [];
    this.fwMesh = null;

    this.bossGroup = null;
    this.bossAuraMat = null;
    this.bossShards = [];
    this.playerGroup = null;
    this.auroraMat = null;
    this.starMat = null;

    this._dummy = new THREE.Object3D();
    this._colorTmp = new THREE.Color();

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
  }

  async init() {
    this._setupLights();
    this._buildSkyAndAurora();
    this._buildBoss();
    this._buildPlayer();
    this._buildPools();
    this._mountCustomHud();

    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      window.addEventListener('pointerup', this._onPointerUp, { passive: true });
      window.addEventListener('pointercancel', this._onPointerUp, { passive: true });
    }
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.camera.position.set(0, 0, 9.2);
    this.camera.lookAt(0, 0, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#84b4ff', '#101426', 0.8));
    const center = new THREE.PointLight('#ffd68a', 1.8, 18);
    center.position.set(0, 0, 4);
    this.scene.add(center);
  }

  _buildSkyAndAurora() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 80, 750);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.78, phase: 3.4, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(46, 18, 26, 8), this.auroraMat);
    aurora.position.set(0, 4.5, -24);
    this.scene.add(aurora);
  }

  _buildBoss() {
    this.bossGroup = new THREE.Group();
    this.bossGroup.position.copy(this.bossPos);

    this.bossAuraMat = createBossAuraMaterial();
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), this.bossAuraMat);
    this.bossGroup.add(aura);

    const shardMat = new THREE.MeshStandardMaterial({
      color: '#1b2036',
      emissive: '#9462ff',
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.75
    });
    const shardGeo = new THREE.OctahedronGeometry(0.18, 0);
    for (let i = 0; i < 6; i += 1) {
      const s = new THREE.Mesh(shardGeo, shardMat);
      this.bossGroup.add(s);
      this.bossShards.push(s);
    }

    this.scene.add(this.bossGroup);
  }

  _buildPlayer() {
    this.playerGroup = new THREE.Group();
    this.playerGroup.position.set(this.playerPos.x, this.playerPos.y, 0);

    // Lõi hitbox sáng rõ giúp người chơi căn né chính xác
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe39b', transparent: true, opacity: 0.85 })
    );
    this.playerGroup.add(core, halo);
    this.scene.add(this.playerGroup);
  }

  _buildPools() {
    // Pool đạn Boss (InstancedMesh)
    const bGeo = new THREE.SphereGeometry(0.115, 8, 8);
    const bMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.bulletMesh = new THREE.InstancedMesh(bGeo, bMat, MAX_BULLETS);
    this.bulletMesh.frustumCulled = false;

    for (let i = 0; i < MAX_BULLETS; i += 1) {
      this._dummy.position.set(0, -99, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.bulletMesh.setMatrixAt(i, this._dummy.matrix);
      this.bulletMesh.setColorAt(i, this._colorTmp.set('#9be3ff'));
      this.bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 1, grazed: false });
    }
    this.bulletMesh.instanceMatrix.needsUpdate = true;
    if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.bulletMesh);

    // Pool tia sáng tấn công Boss của người chơi
    const pGeo = new THREE.SphereGeometry(0.075, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: '#ffe39b' });
    this.boltMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PLAYER_BOLTS);
    this.boltMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PLAYER_BOLTS; i += 1) {
      this._dummy.position.set(0, -99, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.boltMesh.setMatrixAt(i, this._dummy.matrix);
      this.playerBolts.push({ active: false, x: 0, y: 0, vy: 9.5 });
    }
    this.boltMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.boltMesh);

    // Pool pháo hoa cực quang kết màn
    const fGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const fMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.fwMesh = new THREE.InstancedMesh(fGeo, fMat, MAX_FW_SPARKS);
    this.fwMesh.frustumCulled = false;
    for (let i = 0; i < MAX_FW_SPARKS; i += 1) {
      this._dummy.position.set(0, -99, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.fwMesh.setMatrixAt(i, this._dummy.matrix);
      this.fwMesh.setColorAt(i, this._colorTmp.set('#6ef0c8'));
      this.fwSparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }
    this.fwMesh.instanceMatrix.needsUpdate = true;
    if (this.fwMesh.instanceColor) this.fwMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.fwMesh);

    // Tia Laser Cực Quang cảnh báo của Boss
    const laserGeo = new THREE.PlaneGeometry(14, 0.22);
    laserGeo.translate(7, 0, 0);
    this.laserMat = new THREE.MeshBasicMaterial({
      color: '#6ef0c8',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.laserMesh = new THREE.Mesh(laserGeo, this.laserMat);
    this.laserMesh.visible = false;
    this.scene.add(this.laserMesh);

    // Sóng xung kích Tinh Tú Phản Công của người chơi
    this.novaWaveMat = new THREE.MeshBasicMaterial({
      color: '#ffe39b',
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.novaWave = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 8, 40), this.novaWaveMat);
    this.novaWave.visible = false;
    this.scene.add(this.novaWave);
  }

  _mountCustomHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Bóng Đêm Giáng Sinh',
      levelLabel: this.cfg.label,
      metricLabel: '3 Giai Đoạn'
    });

    this.hud.setCustomSlotHtml(`
      <div class="boss-hud-wrap">
        <div class="boss-hp-card glass-panel">
          <div class="boss-hp-top">
            <span>Bóng Đêm Giáng Sinh</span>
            <span class="boss-phase-tag" data-role="boss-phase">${PHASE_NAMES[0]}</span>
          </div>
          <div class="gauge-track">
            <div class="gauge-fill is-danger" data-role="boss-hp-fill" style="width:100%;"></div>
          </div>
        </div>

        <div class="boss-bottom-strip glass-panel" style="flex-direction:column;align-items:stretch;gap:7px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div class="ski-hearts" data-role="player-hearts"></div>
            <span style="font-size:0.68rem;">Kéo ngón tay né · Lướt sát đạn nạp Tinh Tú</span>
          </div>
          <div class="boss-nova-row">
            <div class="boss-nova-meter">
              <div class="sync-timing-head">
                <span>Năng lượng Tinh Tú (Lướt sát)</span>
                <span data-role="nova-pct">0%</span>
              </div>
              <div class="rhythm-fever-track">
                <div class="rhythm-fever-fill" data-role="nova-fill"></div>
              </div>
            </div>
            <button type="button" class="boss-nova-btn" data-action="trigger-nova">
              ✦ Tinh Tú Bùng Nổ
            </button>
          </div>
        </div>
      </div>
    `);
    const novaBtn = this.hud.getCustomSlotElement()?.querySelector('[data-action="trigger-nova"]');
    if (novaBtn) {
      novaBtn.addEventListener('click', () => this._triggerNovaBlast());
    }
    this._refreshHud();
  }

  _onPointerDown(e) {
    if (this.phase !== 'playing') return;
    this.dragging = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  }

  _onPointerMove(e) {
    if (!this.dragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };

    const scale = 6.2 / Math.max(320, window.innerWidth);
    this.playerPos.x = clamp(this.playerPos.x + dx * scale, -2.55, 2.55);
    this.playerPos.y = clamp(this.playerPos.y - dy * scale, -3.25, 1.35);
  }

  _onPointerUp() {
    this.dragging = false;
  }

  _onKeyDown(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = true;
    if (e.code === 'Space') this._triggerNovaBlast();
  }

  _triggerNovaBlast() {
    if (this.phase !== 'playing' || !this.ai.consumeNova()) return;
    Haptics.lantern();
    if (this.bossSfx) this.bossSfx.playBossPhaseShift();
    this._clearBulletsNear(0, 0, 12.0);
    this.bossHp = Math.max(0, this.bossHp - 28);
    this.bossDamageFlash = 1.0;
    this.invulnTimer = Math.max(this.invulnTimer, 0.9);
    this.novaProgress = 0;
    if (this.novaWave) {
      this.novaWave.visible = true;
      this.novaWave.position.set(this.playerPos.x, this.playerPos.y, 0.1);
      this.novaWave.scale.setScalar(0.2);
      this.novaWaveMat.opacity = 0.95;
    }
    if (this.hud) {
      this.hud.pulseScreenEdge('gold');
      this.hud.spawnCallout('TINH TÚ BÙNG NỔ! -28 Sinh lực', 'gold');
    }
    if (this.bossHp <= 0) {
      this._triggerBossDefeatFireworks();
    }
  }

  _onKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = false;
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.52);
    }
    if (this.hud) {
      this.hud.showTutorial({
        badge: `TRẬN QUYẾT ĐẤU CUỐI · ${this.cfg.label.toUpperCase()}`,
        title: 'Bóng Đêm Giáng Sinh',
        steps: [
          'Kéo ngón tay trực tiếp trên màn hình (hoặc phím mũi tên) để điều khiển đốm sáng né các vòng đạn hình bông tuyết và đóa hoa.',
          'Đốm sáng sẽ tự động bắn tia vàng lên làm tan Bóng Đêm Giáng Sinh qua 3 giai đoạn biến hóa.',
          'Giữ vững trái tim ánh sáng đến cuối để thắp bừng màn Pháo Hoa Cực Quang rực rỡ!'
        ],
        ctaLabel: 'Đối đầu Bóng Đêm',
        onStart: () => {
          this.phase = 'playing';
        }
      });
    } else {
      this.phase = 'playing';
    }
  }

  _spawnBullet(x, y, vx, vy, hexColor, size = 1.0) {
    for (let i = 0; i < MAX_BULLETS; i += 1) {
      const b = this.bullets[i];
      if (!b.active) {
        b.active = true;
        b.x = x;
        b.y = y;
        b.vx = vx;
        b.vy = vy;
        b.size = size;
        b.grazed = false;
        this.bulletMesh.setColorAt(i, this._colorTmp.set(hexColor));
        if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;
        return;
      }
    }
  }

  _spawnPattern() {
    const bx = this.bossPos.x;
    const by = this.bossPos.y;
    const spd = this.cfg.bulletSpeed;
    this.patternAngle += 0.42;
    const emit = (x, y, vx, vy, col, sz) => this._spawnBullet(x, y, vx, vy, col, sz);

    if (this.bossStage === 0) {
      // Giai đoạn 1: Bông tuyết fractal 6 cánh + vòng cung dẫn hướng
      DanmakuPatterns.emitSnowflakeFractal(bx, by, this.patternAngle, spd, emit);
      if (Math.floor(this.patternAngle * 2.5) % 2 === 0) {
        DanmakuPatterns.emitAimedCorridor(bx, by, this.playerPos.x, this.playerPos.y, spd * 0.92, emit);
      }
    } else if (this.bossStage === 1) {
      // Giai đoạn 2: Xoắn ốc Fibonacci + đón đầu vận tốc người chơi
      DanmakuPatterns.emitFibonacciSpiral(bx, by, this.patternAngle, spd * 1.05, 16, emit);
      const leadAng = this.ai.solveInterceptAngle(
        bx,
        by,
        this.playerPos.x,
        this.playerPos.y,
        this.playerVel.x,
        this.playerVel.y,
        spd
      );
      for (let k = -1; k <= 1; k += 1) {
        const a = leadAng + k * 0.22;
        emit(bx, by, Math.cos(a) * spd * 1.02, Math.sin(a) * spd * 1.02, '#ffe094', 1.1);
      }
      if (Math.floor(this.patternAngle * 2) % 2 === 0) {
        DanmakuPatterns.emitLissajousFlower(bx, by, -this.patternAngle * 0.8, spd * 0.95, emit);
      }
    } else {
      // Giai đoạn 3: Hoa cực quang Lissajous + bông tuyết fractal + rãnh đón đầu chiến thuật
      DanmakuPatterns.emitLissajousFlower(bx, by, this.patternAngle * 1.2, spd * 1.08, emit);
      DanmakuPatterns.emitSnowflakeFractal(bx, by, -this.patternAngle, spd * 0.94, emit);
      const leadAng = this.ai.solveInterceptAngle(
        bx,
        by,
        this.playerPos.x,
        this.playerPos.y,
        this.playerVel.x,
        this.playerVel.y,
        spd * 1.06
      );
      for (let k = -1; k <= 1; k += 1) {
        const a = leadAng + k * 0.18;
        emit(bx, by, Math.cos(a) * spd * 1.08, Math.sin(a) * spd * 1.08, '#ff9ec6', 1.08);
      }
    }
  }

  _clearBulletsNear(cx, cy, radius) {
    for (let i = 0; i < MAX_BULLETS; i += 1) {
      const b = this.bullets[i];
      if (!b.active) continue;
      if (Math.hypot(b.x - cx, b.y - cy) < radius) {
        b.active = false;
      }
    }
  }

  _spawnFireworkBurst(cx, cy, hexColors) {
    if (this.bossSfx) this.bossSfx.playFireworkBurst();
    Haptics.lantern();
    let spawned = 0;
    for (let i = 0; i < MAX_FW_SPARKS && spawned < 38; i += 1) {
      const sp = this.fwSparks[i];
      if (sp.active) continue;
      const theta = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.8;
      sp.active = true;
      sp.x = cx;
      sp.y = cy;
      sp.z = (Math.random() - 0.5) * 0.8;
      sp.vx = Math.cos(theta) * speed;
      sp.vy = Math.sin(theta) * speed;
      sp.vz = (Math.random() - 0.5) * 1.2;
      sp.life = 0;
      sp.maxLife = 1.1 + Math.random() * 0.6;
      const col = hexColors[spawned % hexColors.length];
      this.fwMesh.setColorAt(i, this._colorTmp.set(col));
      spawned += 1;
    }
    if (this.fwMesh.instanceColor) this.fwMesh.instanceColor.needsUpdate = true;
  }

  _triggerBossDefeatFireworks() {
    if (this.phase === 'fireworks' || this.phase === 'ended') return;
    this.phase = 'fireworks';
    this.dragging = false;

    // Xóa toàn bộ đạn ngay lập tức để ngắm pháo hoa
    for (let i = 0; i < MAX_BULLETS; i += 1) this.bullets[i].active = false;
    for (let i = 0; i < MAX_PLAYER_BOLTS; i += 1) this.playerBolts[i].active = false;

    if (this.bossAuraMat) {
      gsap.to(this.bossAuraMat.uniforms.uDissolve, { value: 1.0, duration: 1.1 });
    }
    if (this.bossGroup) {
      gsap.to(this.bossGroup.scale, { x: 1.6, y: 1.6, z: 1.6, duration: 1.1 });
    }

    const palettes = [
      ['#6ef0c8', '#ffe39b'],
      ['#9be3ff', '#f7a6c4'],
      ['#ffe08e', '#b79eff', '#6ef0c8']
    ];
    const burstPositions = [
      [-1.3, 2.2],
      [1.4, 2.5],
      [0, 3.0],
      [-1.8, 1.4],
      [1.7, 1.6],
      [-0.6, 2.8],
      [0.6, 2.8]
    ];

    burstPositions.forEach(([fx, fy], idx) => {
      this._schedule(() => {
        if (this.bossSfx) this.bossSfx.playFireworkLaunch();
        this._schedule(() => {
          this._spawnFireworkBurst(fx, fy, palettes[idx % palettes.length]);
        }, 220);
      }, idx * 480);
    });

    const stars = this.hitsTaken === 0 ? 3 : this.hitsTaken <= 2 ? 2 : 1;
    this._schedule(() => {
      if (this.phase === 'ended') return;
      this.phase = 'ended';
      if (this.sfx) this.sfx.playVictory(stars);
      if (typeof this.onCompleteResult === 'function') {
        const score = Math.round(2500 + this.playerHearts * 450 - this.elapsedPlay * 8);
        this.onCompleteResult({
          won: true,
          stars,
          score: Math.max(500, score),
          headline: 'Pháo Hoa Cực Quang Rực Rỡ!',
          subtitle: 'Bóng Đêm Giáng Sinh đã tan biến, nhường chỗ cho bầu trời sao bình yên của hai ta.',
          stats: [
            { label: 'Trái tim còn', value: `${this.playerHearts}/${this.cfg.hearts}` },
            { label: 'Thời gian', value: `${Math.round(this.elapsedPlay)}s` }
          ]
        });
      }
    }, 4300);
  }

  _triggerLose() {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.dragging = false;
    if (this.sfx) this.sfx.playDefeat();

    if (typeof this.onCompleteResult === 'function') {
      const hpPct = Math.round((1 - this.bossHp / this.cfg.bossMaxHp) * 100);
      this.onCompleteResult({
        won: false,
        stars: 0,
        score: 0,
        headline: 'Ánh Sáng Tạm Tắt Giữa Màn Đêm',
        subtitle: 'Hãy giữ bình tĩnh né giữa khe cánh hoa tuyết và thử lại nhé!',
        stats: [
          { label: 'Tiến độ Trùm cuối', value: `${hpPct}%` },
          { label: 'Giai đoạn', value: `${this.bossStage + 1}/3` }
        ]
      });
    }
  }

  _refreshHud() {
    if (!this.hud) return;
    const slot = this.hud.getCustomSlotElement();
    if (!slot) return;
    const hpFill = slot.querySelector('[data-role="boss-hp-fill"]');
    const phaseEl = slot.querySelector('[data-role="boss-phase"]');
    const heartsEl = slot.querySelector('[data-role="player-hearts"]');
    const novaPctEl = slot.querySelector('[data-role="nova-pct"]');
    const novaFillEl = slot.querySelector('[data-role="nova-fill"]');
    const novaBtn = slot.querySelector('[data-action="trigger-nova"]');

    const pct = clamp((this.bossHp / this.cfg.bossMaxHp) * 100, 0, 100);
    if (hpFill) hpFill.style.width = `${pct}%`;
    if (phaseEl) phaseEl.textContent = PHASE_NAMES[this.bossStage] || PHASE_NAMES[0];
    if (heartsEl) {
      heartsEl.innerHTML = Array.from({ length: this.cfg.hearts }, (_, i) =>
        `<span class="ski-heart ${i >= this.playerHearts ? 'is-lost' : ''}">♥</span>`
      ).join('');
    }
    const charge = Math.round(this.ai.grazeCharge);
    if (novaPctEl) novaPctEl.textContent = `${charge}%`;
    if (novaFillEl) {
      novaFillEl.style.width = `${charge}%`;
      novaFillEl.classList.toggle('is-fever', charge >= 100);
    }
    if (novaBtn) {
      novaBtn.classList.toggle('is-ready', charge >= 100);
    }
  }

  update(dt, elapsed) {
    if (this.context.sensors) {
      this.context.sensors.update(dt);
    }

    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = elapsed;
      this.auroraMat.uniforms.uBreath.value = this.phase === 'fireworks' ? 1.15 : 0.35 + this.bossStage * 0.25;
    }

    if (this.bossAuraMat) {
      this.bossAuraMat.uniforms.uTime.value = elapsed;
      this.bossAuraMat.uniforms.uPhase.value = damp(this.bossAuraMat.uniforms.uPhase.value, this.bossStage, 4.0, dt);
      this.bossDamageFlash = damp(this.bossDamageFlash, 0, 12.0, dt);
      this.bossAuraMat.uniforms.uDamageFlash.value = this.bossDamageFlash;
    }

    // Xoay mảnh tinh thể quanh Boss
    for (let i = 0; i < this.bossShards.length; i += 1) {
      const a = elapsed * (1.1 + this.bossStage * 0.4) + (i * Math.PI * 2) / this.bossShards.length;
      const r = 1.05 + Math.sin(elapsed * 2 + i) * 0.1;
      this.bossShards[i].position.set(Math.cos(a) * r, Math.sin(a) * r, 0.2);
      this.bossShards[i].rotation.y = elapsed * 2;
    }

    // Cập nhật pháo hoa cực quang (kể cả khi đang fireworks/ended)
    let fwDirty = false;
    for (let i = 0; i < MAX_FW_SPARKS; i += 1) {
      const sp = this.fwSparks[i];
      if (!sp.active) continue;
      fwDirty = true;
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sp.active = false;
        this._dummy.position.set(0, -99, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.fwMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      sp.vy -= 1.6 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      const s = 1.0 - sp.life / sp.maxLife;
      this._dummy.position.set(sp.x, sp.y, sp.z);
      this._dummy.scale.setScalar(Math.max(0.01, s * 1.15));
      this._dummy.updateMatrix();
      this.fwMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (fwDirty) this.fwMesh.instanceMatrix.needsUpdate = true;

    if (this.phase !== 'playing') return;
    this.elapsedPlay += dt;

    // 1. Di chuyển Boss nhẹ theo đường lemniscate
    this.bossPos.x = Math.sin(elapsed * (0.7 + this.bossStage * 0.28)) * 1.45;
    this.bossPos.y = 2.65 + Math.cos(elapsed * 1.4) * 0.25;
    this.bossGroup.position.copy(this.bossPos);

    // 2. Di chuyển người chơi (Phím + Gyro hỗ trợ + Kéo tay) + tính vận tốc đón đầu
    this.playerPrevPos.copy(this.playerPos);
    const keyX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const keyY = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0);
    if (keyX !== 0 || keyY !== 0) {
      this.playerPos.x = clamp(this.playerPos.x + keyX * 4.5 * dt, -2.55, 2.55);
      this.playerPos.y = clamp(this.playerPos.y + keyY * 4.5 * dt, -3.25, 1.35);
    } else if (!this.dragging && this.context.sensors && this.context.sensors.motionEnabled) {
      const p = this.context.sensors.getParallax();
      this.playerPos.x = clamp(this.playerPos.x + p.x * 2.6 * dt, -2.55, 2.55);
    }
    const safeDt = Math.max(0.008, dt);
    this.playerVel.set(
      (this.playerPos.x - this.playerPrevPos.x) / safeDt,
      (this.playerPos.y - this.playerPrevPos.y) / safeDt
    );

    if (this.novaProgress >= 0 && this.novaWave) {
      this.novaProgress += dt * 2.1;
      this.novaWave.scale.setScalar(0.4 + this.novaProgress * 7.5);
      this.novaWaveMat.opacity = Math.max(0, 1.0 - this.novaProgress);
      if (this.novaProgress >= 1.0) {
        this.novaProgress = -1;
        this.novaWave.visible = false;
      }
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    this.playerGroup.position.set(this.playerPos.x, this.playerPos.y, 0);
    this.playerGroup.visible = this.invulnTimer <= 0 || Math.sin(elapsed * 28) > 0;
    this.playerGroup.rotation.z = elapsed * 1.5;

    // 3. Bắn tia sáng vàng tự động lên Boss
    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltTimer = 0.13;
      for (let i = 0; i < MAX_PLAYER_BOLTS; i += 1) {
        if (!this.playerBolts[i].active) {
          this.playerBolts[i].active = true;
          this.playerBolts[i].x = this.playerPos.x;
          this.playerBolts[i].y = this.playerPos.y + 0.28;
          break;
        }
      }
    }

    for (let i = 0; i < MAX_PLAYER_BOLTS; i += 1) {
      const pb = this.playerBolts[i];
      if (!pb.active) {
        this._dummy.position.set(0, -99, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.boltMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      pb.y += pb.vy * dt;
      if (Math.hypot(pb.x - this.bossPos.x, pb.y - this.bossPos.y) < 0.85) {
        pb.active = false;
        this.bossHp = Math.max(0, this.bossHp - 1);
        this.bossDamageFlash = 0.65;
        if (Math.random() < 0.25 && this.bossSfx) this.bossSfx.playBossHit();

        const hpRatio = this.bossHp / this.cfg.bossMaxHp;
        const nextStage = hpRatio > 0.66 ? 0 : hpRatio > 0.33 ? 1 : 2;
        if (nextStage !== this.bossStage) {
          this.bossStage = nextStage;
          this._clearBulletsNear(0, 0, 9.0);
          if (this.bossSfx) this.bossSfx.playBossPhaseShift();
          Haptics.medium();
          if (this.hud) this.hud.showToast(`Bóng Đêm chuyển sang ${PHASE_NAMES[nextStage]}!`);
        }

        if (this.bossHp <= 0) {
          this._triggerBossDefeatFireworks();
          return;
        }
      } else if (pb.y > 4.6) {
        pb.active = false;
      }
      this._dummy.position.set(pb.x, pb.y, 0);
      this._dummy.scale.setScalar(pb.active ? 1.0 : 0.001);
      this._dummy.updateMatrix();
      this.boltMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.boltMesh.instanceMatrix.needsUpdate = true;

    // 4. Boss bắn mẫu đạn bông tuyết / hoa & Laser Cực Quang cảnh báo ở Giai đoạn 2–3
    const laserInfo = this.ai.updateLaser(
      dt,
      this.bossStage,
      this.bossPos.x,
      this.bossPos.y,
      this.playerPos.x,
      this.playerPos.y
    );
    if (this.laserMesh) {
      if (laserInfo.state === 'telegraph') {
        this.laserMesh.visible = true;
        this.laserMesh.position.set(laserInfo.originX, laserInfo.originY, -0.05);
        this.laserMesh.rotation.z = laserInfo.angle;
        this.laserMesh.scale.set(1, 0.25, 1);
        this.laserMat.color.set('#ffe088');
        this.laserMat.opacity = 0.28 + Math.sin(elapsed * 26) * 0.16;
      } else if (laserInfo.state === 'firing') {
        this.laserMesh.visible = true;
        this.laserMesh.position.set(laserInfo.originX, laserInfo.originY, 0.02);
        this.laserMesh.rotation.z = laserInfo.angle;
        this.laserMesh.scale.set(1, 1.65, 1);
        this.laserMat.color.set('#6ef0c8');
        this.laserMat.opacity = 0.88;
        if (this.invulnTimer <= 0 && this.ai.checkLaserHit(this.playerPos.x, this.playerPos.y, 0.25)) {
          this.invulnTimer = 1.25;
          this.playerHearts -= 1;
          this.hitsTaken += 1;
          Haptics.blizzard();
          if (this.bossSfx) this.bossSfx.playPlayerGrazed();
          if (this.hud) {
            this.hud.pulseScreenEdge('danger');
            this.hud.showToast('Trúng tia sáng Cực Quang!', true);
          }
          if (this.playerHearts <= 0) {
            this._triggerLose();
            return;
          }
        }
      } else {
        this.laserMesh.visible = false;
      }
    }

    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = this.cfg.fireRate;
      this._spawnPattern();
    }

    // 5. Cập nhật đạn & kiểm tra va chạm công bằng
    for (let i = 0; i < MAX_BULLETS; i += 1) {
      const b = this.bullets[i];
      if (!b.active) {
        this._dummy.position.set(0, -99, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.bulletMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < -4.2 || b.x > 4.2 || b.y < -4.8 || b.y > 5.0) {
        b.active = false;
      } else {
        const dist = Math.hypot(b.x - this.playerPos.x, b.y - this.playerPos.y);
        if (this.invulnTimer <= 0 && dist < 0.185) {
          b.active = false;
          this.invulnTimer = 1.2;
          this.playerHearts -= 1;
          this.hitsTaken += 1;
          this._clearBulletsNear(this.playerPos.x, this.playerPos.y, 1.55);
          Haptics.blizzard();
          if (this.bossSfx) this.bossSfx.playPlayerGrazed();
          if (this.hud) {
            this.hud.pulseScreenEdge('danger');
            this.hud.showToast('Trúng đạn! Khiên ánh sáng bảo vệ 1,2 giây', true);
          }

          if (this.playerHearts <= 0) {
            this._triggerLose();
            return;
          }
        } else if (!b.grazed && dist >= 0.185 && dist < 0.52) {
          b.grazed = true;
          const prevReady = this.ai.canTriggerNova();
          const nextCharge = this.ai.addGraze(7);
          if (!prevReady && nextCharge >= 100 && this.hud) {
            this.hud.spawnCallout('TINH TÚ SẴN SÀNG! (Phím Cách)', 'gold');
          }
        }
      }

      this._dummy.position.set(b.x, b.y, 0);
      this._dummy.scale.setScalar(b.active ? b.size : 0.001);
      this._dummy.updateMatrix();
      this.bulletMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.bulletMesh.instanceMatrix.needsUpdate = true;

    this._refreshHud();
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.removeEventListener('pointerdown', this._onPointerDown);
    }
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    super.dispose();
  }
}

import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { BaseScene } from '../scenes/BaseScene.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createCandleFlameMaterial } from '../shaders/candleFlameShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { CurlWindField, DifficultyDirector } from '../utils/gameAlgorithms.js';
import { clamp, damp } from '../utils/math.js';

const LEVEL_CONFIGS = {
  1: {
    label: 'Mức I · Ngọn Gió Nhẹ',
    lanternCount: 3,
    topHeight: 19,
    sweetMin: 0.22,
    sweetMax: 0.78,
    overblowGrace: 0.78,
    climbSpeed: 2.35,
    windForce: 1.55,
    icicleInterval: 1.9,
    icicleSpeed: 2.6
  },
  2: {
    label: 'Mức II · Bão Tuyết Đêm',
    lanternCount: 4,
    topHeight: 25,
    sweetMin: 0.27,
    sweetMax: 0.72,
    overblowGrace: 0.62,
    climbSpeed: 2.55,
    windForce: 2.15,
    icicleInterval: 1.45,
    icicleSpeed: 3.1
  },
  3: {
    label: 'Mức III · Cực Quang Băng Giá',
    lanternCount: 5,
    topHeight: 31,
    sweetMin: 0.32,
    sweetMax: 0.66,
    overblowGrace: 0.5,
    climbSpeed: 2.75,
    windForce: 2.75,
    icicleInterval: 1.15,
    icicleSpeed: 3.55
  }
};

export class AuroraCandleGame extends BaseScene {
  constructor(context) {
    super(context);
    this.level = clamp(context.level || 1, 1, 3);
    this.cfg = LEVEL_CONFIGS[this.level];
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.onCompleteResult = context.onCompleteResult;

    this.scene.background = new THREE.Color('#040816');
    this.scene.fog = new THREE.FogExp2('#050a1c', 0.015);

    this.phase = 'tutorial'; // tutorial | playing | ended
    this.elapsedPlay = 0;

    this.flamePos = new THREE.Vector3(0, 0.75, 0);
    this.flameVelX = 0;
    this.flameMat = null;
    this.flameMesh = null;
    this.flameLight = null;

    this.breathValue = 0;
    this.virtualBreath = 0;
    this.holdingBlow = false;
    this.overblowMeter = 0;
    this.vitality = 1.0;
    this.invulnTimer = 0;

    this.lanterns = [];
    this.litCount = 0;
    this.icicles = [];
    this.icicleSpawnTimer = 1.2;

    this.windActive = false;
    this.curlWind = new CurlWindField(this.level * 2.4);
    this.director = new DifficultyDirector();
    this.windDir = 1;
    this.windTimer = 3.8;
    this.windDuration = 0;
    this.windWarned = false;
    this.windRibbon = null;

    this.starMat = null;
    this.auroraMat = null;
    this.auroraMesh = null;
    this.keys = { left: false, right: false, space: false };

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
  }

  async init() {
    this._setupLights();
    this._buildSkyAndAurora();
    this._buildStartCandle();
    this._buildCheckpoints();
    this._buildFlameWisp();
    this._buildWindRibbon();
    this._mountCustomHud();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.camera.position.set(0, 2.2, 8.2);
    this.camera.lookAt(0, 2.0, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#72a2eb', '#101628', 0.65));
    const moon = new THREE.DirectionalLight('#bfd9ff', 0.9);
    moon.position.set(-4, 14, 6);
    this.scene.add(moon);
  }

  _buildSkyAndAurora() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 72, 700);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.72, phase: 0.8, quality: 1.0 });
    this.auroraMesh = new THREE.Mesh(new THREE.PlaneGeometry(38, 16, 26, 8), this.auroraMat);
    this.auroraMesh.position.set(0, this.cfg.topHeight * 0.55, -18);
    this.scene.add(this.auroraMesh);
  }

  _buildStartCandle() {
    const waxMat = new THREE.MeshStandardMaterial({ color: '#f4ebda', roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e6c27a',
      roughness: 0.25,
      metalness: 0.85
    });

    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.22, 16), goldMat);
    holder.position.set(0, -0.1, 0);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.75, 16), waxMat);
    wax.position.set(0, 0.35, 0);
    this.scene.add(holder, wax);
  }

  _buildCheckpoints() {
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e6c27a',
      roughness: 0.28,
      metalness: 0.82
    });

    for (let i = 0; i < this.cfg.lanternCount; i += 1) {
      const progress = (i + 1) / this.cfg.lanternCount;
      const y = 3.2 + progress * (this.cfg.topHeight - 3.2);
      const x = i === this.cfg.lanternCount - 1 ? 0 : (i % 2 === 0 ? -1 : 1) * (0.75 + (i % 2) * 0.25);

      const group = new THREE.Group();
      group.position.set(x, y, 0);

      const coreMat = new THREE.MeshStandardMaterial({
        color: '#2c3952',
        emissive: '#385278',
        emissiveIntensity: 0.4,
        roughness: 0.22
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), coreMat);
      group.add(core);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.24, 6), brassMat);
      cap.position.y = 0.34;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 18), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.26;
      group.add(cap, ring);

      this.scene.add(group);
      this.lanterns.push({
        index: i,
        group,
        core,
        coreMat,
        lit: false
      });
    }
  }

  _buildFlameWisp() {
    this.flameMat = createCandleFlameMaterial();
    this.flameMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.25), this.flameMat);
    this.flameMesh.position.copy(this.flamePos);
    this.flameMesh.renderOrder = 8;
    this.scene.add(this.flameMesh);

    this.flameLight = new THREE.PointLight('#ffbe5e', 3.4, 9, 1.4);
    this.flameLight.position.copy(this.flamePos);
    this.scene.add(this.flameLight);
  }

  _buildWindRibbon() {
    const geo = new THREE.PlaneGeometry(7.2, 1.4);
    const mat = new THREE.MeshBasicMaterial({
      color: '#88dcff',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.windRibbon = new THREE.Mesh(geo, mat);
    this.windRibbon.position.set(0, 4, -0.4);
    this.scene.add(this.windRibbon);
  }

  _mountCustomHud() {
    if (!this.hud) return;
    const hasMic = Boolean(this.context.sensors && this.context.sensors.micEnabled);
    this.hud.setHeader({
      title: 'Thổi Nến Cực Quang',
      levelLabel: this.cfg.label,
      metricLabel: `0/${this.cfg.lanternCount} đèn lồng`
    });

    const sweetLeftPct = Math.round(this.cfg.sweetMin * 100);
    const sweetWidthPct = Math.round((this.cfg.sweetMax - this.cfg.sweetMin) * 100);

    this.hud.setCustomSlotHtml(`
      <div class="candle-dock">
        <div class="candle-bars glass-panel">
          <div class="gauge-row">
            <span class="gauge-lbl">Hơi thổi</span>
            <div class="gauge-track">
              <div class="gauge-sweet-zone" style="left:${sweetLeftPct}%;width:${sweetWidthPct}%;"></div>
              <div class="gauge-fill" data-role="breath-fill"></div>
            </div>
          </div>
          <div class="gauge-row">
            <span class="gauge-lbl">Sức ấm</span>
            <div class="gauge-track">
              <div class="gauge-fill" data-role="vitality-fill" style="width:100%;"></div>
            </div>
          </div>
        </div>

        <button type="button" class="blow-pad-btn" data-role="blow-btn">
          <span>${hasMic ? 'Thổi vào micro hoặc Giữ nút để thổi nhẹ' : 'Giữ để thổi nhẹ (Nhả bớt nếu quá mạnh)'}</span>
        </button>
      </div>
    `);

    this.blowBtnEl = this.hud.getCustomSlotElement()?.querySelector('[data-role="blow-btn"]');
    if (this.blowBtnEl) {
      const startHold = (e) => {
        e.preventDefault();
        this.holdingBlow = true;
        this.blowBtnEl.classList.add('is-active');
        if (this.sfx) this.sfx.playFlameWhoosh();
      };
      this._endHold = () => {
        this.holdingBlow = false;
        if (this.blowBtnEl) this.blowBtnEl.classList.remove('is-active');
      };
      this.blowBtnEl.addEventListener('pointerdown', startHold);
      window.addEventListener('pointerup', this._endHold);
      window.addEventListener('pointercancel', this._endHold);
    }
  }

  _onKeyDown(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
    if (e.code === 'Space') {
      this.keys.space = true;
      this.holdingBlow = true;
    }
  }

  _onKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    if (e.code === 'Space') {
      this.keys.space = false;
      this.holdingBlow = false;
    }
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.48);
    }
    const hasMic = Boolean(this.context.sensors && this.context.sensors.micEnabled);
    if (this.hud) {
      this.hud.showTutorial({
        badge: `TRÒ CHƠI II · ${this.cfg.label.toUpperCase()}`,
        title: 'Thổi Nến Cực Quang',
        steps: [
          hasMic
            ? 'Thổi nhẹ vào micro (hoặc giữ nút thổi) để giữ lực trong vùng xanh lục — ngọn lửa sẽ bay lên thắp sáng các đèn lồng.'
            : 'Giữ nút "Thổi nhẹ" theo từng nhịp vừa phải để giữ lực trong vùng xanh lục; giữ lì quá lâu sẽ làm tắt nến!',
          'Nghiêng điện thoại hoặc vuốt ngang để né các mảnh băng rơi và chống lại gió bão.',
          `Thắp sáng toàn bộ ${this.cfg.lanternCount} chiếc đèn lồng lên tới đỉnh cực quang để chiến thắng.`
        ],
        ctaLabel: 'Thắp ngọn lửa đầu tiên',
        onStart: () => {
          this.phase = 'playing';
        }
      });
    } else {
      this.phase = 'playing';
    }
  }

  _spawnIcicle() {
    const geo = new THREE.ConeGeometry(0.18, 0.65, 5);
    geo.rotateX(Math.PI);
    const mat = new THREE.MeshStandardMaterial({
      color: '#9ee4ff',
      emissive: '#1e5b88',
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9
    });
    const mesh = new THREE.Mesh(geo, mat);
    const spawnX = (Math.random() - 0.5) * 4.2;
    const spawnY = this.flamePos.y + 6.8;
    mesh.position.set(spawnX, spawnY, 0);
    this.scene.add(mesh);
    this.icicles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -(this.cfg.icicleSpeed + Math.random() * 0.8)
    });
  }

  _triggerWin() {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.holdingBlow = false;

    const stars = this.vitality >= 0.7 ? 3 : this.vitality >= 0.4 ? 2 : 1;
    if (this.sfx) this.sfx.playVictory(stars);
    Haptics.lantern();

    gsap.to(this.camera.position, {
      z: 11.5,
      y: this.flamePos.y + 1.2,
      duration: 1.4,
      ease: 'power2.out'
    });

    this._schedule(() => {
      if (typeof this.onCompleteResult === 'function') {
        const score = Math.round(this.vitality * 1000 + Math.max(0, 60 - this.elapsedPlay) * 25);
        this.onCompleteResult({
          won: true,
          stars,
          score,
          headline: 'Cực Quang Rực Sáng Đỉnh Tuyết',
          subtitle: `Em đã đưa ngọn lửa ấm áp vượt bão tuyết thắp sáng cả ${this.cfg.lanternCount} chiếc đèn lồng.`,
          stats: [
            { label: 'Sức ấm còn lại', value: `${Math.round(this.vitality * 100)}%` },
            { label: 'Thời gian', value: `${Math.round(this.elapsedPlay)}s` }
          ]
        });
      }
    }, 1050);
  }

  _triggerLose(reason) {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.holdingBlow = false;

    if (this.sfx) this.sfx.playFlameOut();
    this._schedule(() => {
      if (this.sfx) this.sfx.playDefeat();
    }, 320);
    Haptics.medium();

    if (this.flameMat) {
      gsap.to(this.flameMat.uniforms.uAlive, { value: 0.0, duration: 0.35 });
    }

    this._schedule(() => {
      if (typeof this.onCompleteResult === 'function') {
        this.onCompleteResult({
          won: false,
          stars: 0,
          score: 0,
          headline: 'Ngọn Nến Đã Vụt Tắt',
          subtitle: reason,
          stats: [
            { label: 'Đèn đã thắp', value: `${this.litCount}/${this.cfg.lanternCount}` },
            { label: 'Độ cao', value: `${Math.round((this.flamePos.y / this.cfg.topHeight) * 100)}%` }
          ]
        });
      }
    }, 700);
  }

  update(dt, elapsed) {
    if (this.context.sensors) {
      this.context.sensors.update(dt);
    }

    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = elapsed;
      this.auroraMat.uniforms.uBreath.value = clamp(this.breathValue + this.litCount * 0.14, 0, 1.2);
    }

    if (this.flameMat) {
      this.flameMat.uniforms.uTime.value = elapsed;
    }

    // Xoay nhẹ các đèn lồng
    for (let i = 0; i < this.lanterns.length; i += 1) {
      this.lanterns[i].group.rotation.y = elapsed * 0.7 + i;
    }

    if (this.phase !== 'playing') return;
    this.elapsedPlay += dt;

    // 1. Tính lực thổi kết hợp Mic + nút giữ (giữ lâu sẽ vượt sweetMax để tạo thử thách)
    if (this.holdingBlow || this.keys.space) {
      this.virtualBreath = clamp(this.virtualBreath + dt * 0.78, 0, 1.0);
    } else {
      this.virtualBreath = clamp(this.virtualBreath - dt * 0.92, 0, 1.0);
    }
    const micBreath = this.context.sensors ? this.context.sensors.getBreathLevel() : 0;
    this.breathValue = Math.max(micBreath, this.virtualBreath);

    // 2. Điều chỉnh độ cao theo vùng Sweet Spot
    const inSweet = this.breathValue >= this.cfg.sweetMin && this.breathValue <= this.cfg.sweetMax;
    const isOverblow = this.breathValue > this.cfg.sweetMax;

    if (isOverblow) {
      this.overblowMeter = clamp(this.overblowMeter + dt / this.cfg.overblowGrace, 0, 1);
      if (this.overblowMeter >= 1.0) {
        this._triggerLose('Em thổi hơi quá mạnh khiến ngọn lửa bị dập tắt!');
        return;
      }
    } else {
      this.overblowMeter = clamp(this.overblowMeter - dt * 1.4, 0, 1);
    }

    if (inSweet) {
      const center = (this.cfg.sweetMin + this.cfg.sweetMax) * 0.5;
      const precision = 1.0 - Math.abs(this.breathValue - center) / ((this.cfg.sweetMax - this.cfg.sweetMin) * 0.5);
      this.flamePos.y += this.cfg.climbSpeed * (0.7 + precision * 0.45) * dt;
    } else if (isOverblow) {
      this.flamePos.y += this.cfg.climbSpeed * 0.35 * dt;
    } else {
      // Hơi yếu: lơ lửng hoặc hạ nhẹ (không rơi dưới 0.75)
      this.flamePos.y = Math.max(0.75, this.flamePos.y - 0.55 * dt);
    }

    // 3. Lái ngang bằng Gyro / Vuốt / Phím + ảnh hưởng gió bão
    const parallaxX = this.context.sensors ? this.context.sensors.getParallax().x : 0;
    const keySteer = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const steerInput = clamp(parallaxX * 1.55 + keySteer * 0.9, -1, 1);

    if (this.windDuration > 0) {
      this.windDuration -= dt;
      this.windActive = true;
    } else {
      this.windActive = false;
      this.windTimer -= dt;
      if (this.windTimer <= 1.2 && !this.windWarned) {
        this.windWarned = true;
        this.windDir = Math.random() < 0.5 ? -1 : 1;
        if (this.hud) {
          this.hud.showToast(
            this.windDir > 0 ? 'Gió bão sắp thổi sang PHẢI →' : 'Gió bão sắp thổi sang TRÁI ←'
          );
        }
      }
      if (this.windTimer <= 0) {
        this.windDuration = 2.8;
        this.windTimer = 5.4 - this.level * 0.55;
        this.windWarned = false;
        if (this.sfx) this.sfx.playWindGust();
      }
    }

    const eddy = this.curlWind.sample(this.flamePos.x * 0.4, this.flamePos.y * 0.2, elapsed);
    const windPush = this.windActive
      ? this.windDir * this.cfg.windForce + eddy.vx * (0.4 + this.level * 0.18)
      : eddy.vx * 0.18;
    const targetVx = steerInput * 3.6 + windPush;
    this.flameVelX = damp(this.flameVelX, targetVx, 7.0, dt);
    this.flamePos.x = clamp(this.flamePos.x + this.flameVelX * dt, -2.15, 2.15);

    if (this.windRibbon) {
      this.windRibbon.position.y = this.flamePos.y;
      this.windRibbon.material.opacity = damp(
        this.windRibbon.material.opacity,
        this.windActive ? 0.24 : 0.0,
        5.0,
        dt
      );
    }

    // 4. Mảnh băng rơi
    this.icicleSpawnTimer -= dt;
    if (this.icicleSpawnTimer <= 0) {
      this.icicleSpawnTimer = this.cfg.icicleInterval;
      this._spawnIcicle();
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    for (let i = this.icicles.length - 1; i >= 0; i -= 1) {
      const ic = this.icicles[i];
      ic.mesh.position.x += ic.vx * dt;
      ic.mesh.position.y += ic.vy * dt;
      ic.mesh.rotation.y += dt * 2.2;

      if (
        this.invulnTimer <= 0 &&
        Math.hypot(ic.mesh.position.x - this.flamePos.x, ic.mesh.position.y - this.flamePos.y) < 0.48
      ) {
        this.invulnTimer = 1.05;
        this.vitality = clamp(this.vitality - 0.3, 0, 1);
        this.director.recordMistake();
        Haptics.medium();
        if (this.sfx) this.sfx.playError();
        if (this.hud) this.hud.showToast('Chạm mảnh băng! Sức ấm giảm mạnh', true);
        if (this.vitality <= 0.01) {
          this._triggerLose('Băng giá đã làm nguội hoàn toàn ngọn nến của em.');
          return;
        }
      }

      if (ic.mesh.position.y < this.flamePos.y - 6.0) {
        this.scene.remove(ic.mesh);
        ic.mesh.geometry.dispose();
        ic.mesh.material.dispose();
        this.icicles.splice(i, 1);
      }
    }

    // 5. Kiểm tra chạm đèn lồng checkpoint
    for (let i = 0; i < this.lanterns.length; i += 1) {
      const l = this.lanterns[i];
      if (l.lit) continue;
      if (this.flamePos.distanceTo(l.group.position) < 0.92) {
        l.lit = true;
        this.litCount += 1;
        this.director.recordSuccess();
        this.vitality = clamp(this.vitality + 0.24 * this.director.getMultiplier(), 0, 1);
        l.coreMat.color.set('#ffd988');
        l.coreMat.emissive.set('#ffaa38');
        l.coreMat.emissiveIntensity = 3.2;

        Haptics.lantern();
        if (this.sfx) this.sfx.playLanternLit();
        if (this.hud) {
          this.hud.setHeader({
            title: 'Thổi Nến Cực Quang',
            levelLabel: this.cfg.label,
            metricLabel: `${this.litCount}/${this.cfg.lanternCount} đèn lồng`
          });
        }

        if (this.litCount >= this.cfg.lanternCount) {
          this._triggerWin();
          return;
        }
      }
    }

    // 6. Cập nhật mesh ngọn lửa, ánh sáng, camera và HUD
    this.flameMesh.position.copy(this.flamePos);
    this.flameLight.position.copy(this.flamePos);
    this.flameLight.intensity = this.invulnTimer > 0 && Math.sin(elapsed * 28) > 0 ? 1.2 : 3.4;

    if (this.flameMat) {
      this.flameMat.uniforms.uBreath.value = this.breathValue;
      this.flameMat.uniforms.uDanger.value = this.overblowMeter;
      this.flameMat.uniforms.uChill.value = clamp(1.0 - this.vitality + (this.windActive ? 0.25 : 0), 0, 1);
    }

    this.camera.position.y = damp(this.camera.position.y, this.flamePos.y + 1.5, 4.5, dt);
    this.camera.lookAt(this.flamePos.x * 0.25, this.flamePos.y + 1.45, 0);

    if (this.hud) {
      const slot = this.hud.getCustomSlotElement();
      if (slot) {
        const bFill = slot.querySelector('[data-role="breath-fill"]');
        const vFill = slot.querySelector('[data-role="vitality-fill"]');
        if (bFill) {
          bFill.style.width = `${Math.round(this.breathValue * 100)}%`;
          bFill.classList.toggle('is-danger', isOverblow);
        }
        if (vFill) {
          vFill.style.width = `${Math.round(this.vitality * 100)}%`;
          vFill.classList.toggle('is-danger', this.vitality < 0.35);
        }
      }
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this._endHold) {
      window.removeEventListener('pointerup', this._endHold);
      window.removeEventListener('pointercancel', this._endHold);
      this._endHold = null;
    }
    this.blowBtnEl = null;
    this.icicles.forEach((ic) => {
      ic.mesh.geometry.dispose();
      ic.mesh.material.dispose();
    });
    this.icicles = [];
    super.dispose();
  }
}

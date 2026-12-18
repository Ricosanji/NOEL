import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { getInviteRoomFromUrl, RealtimeClient } from '../net/RealtimeClient.js';
import { BaseScene } from '../scenes/BaseScene.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { SyncHeartbeatSequencer } from '../utils/advancedLogic.js';
import { clamp, damp } from '../utils/math.js';

const LEVEL_CONFIGS = {
  1: { label: 'Mức I · Nhịp Chậm', chainSteps: 6, beatInterval: 1.65, maxMisses: 3 },
  2: { label: 'Mức II · Hòa Nhịp', chainSteps: 9, beatInterval: 1.38, maxMisses: 3 },
  3: { label: 'Mức III · Đồng Tâm', chainSteps: 12, beatInterval: 1.15, maxMisses: 2 }
};

function createHeartMesh(colorHex, emissiveHex) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.32);
  shape.bezierCurveTo(-0.42, -0.02, -0.38, 0.38, -0.16, 0.38);
  shape.bezierCurveTo(-0.04, 0.38, 0, 0.24, 0, 0.18);
  shape.bezierCurveTo(0, 0.24, 0.04, 0.38, 0.16, 0.38);
  shape.bezierCurveTo(0.38, 0.38, 0.42, -0.02, 0, -0.32);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  geo.center();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 1.2,
    roughness: 0.22,
    metalness: 0.35
  });
  return { mesh: new THREE.Mesh(geo, mat), mat };
}

export class SyncTouchGame extends BaseScene {
  constructor(context) {
    super(context);
    this.level = clamp(context.level || 1, 1, 3);
    this.cfg = LEVEL_CONFIGS[this.level];
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.bossSfx = context.bossSfx;
    this.onCompleteResult = context.onCompleteResult;

    this.scene.background = new THREE.Color('#040815');
    this.realtime = new RealtimeClient();
    this.mode = 'ai'; // 'online' | 'ai'
    this.phase = 'lobby'; // lobby | ignite | chain | finale | ended

    this.currentStep = 0; // 0 = initial 300ms ignite, 1..chainSteps = rhythm chain
    this.syncedCount = 0;
    this.misses = 0;
    this.deltas = [];

    // AI companion & Polyrhythm sequencer
    this.sequencer = new SyncHeartbeatSequencer(this.level, this.cfg.beatInterval);
    this.stepPattern = { period: 1.55, patternType: 'single', label: 'Nhịp Đơn' };
    this.stepTimer = 0;
    this.aiTargetTime = 1.4;
    this.aiTapped = false;
    this.aiTapTimestamp = 0;
    this.playerTapped = false;
    this.playerTapTimestamp = 0;
    this.stepResolved = false;

    // 3D objects
    this.lanternGroup = null;
    this.lanternCoreMat = null;
    this.lanternLight = null;
    this.syncRing = null;
    this.heartLeft = null;
    this.heartRight = null;
    this.mergedHeart = null;
    this.auroraMat = null;
    this.starMat = null;

    this.lobbyEl = null;
    this.tapPadEl = null;
    this._unsubs = [];
  }

  async init() {
    this._setupLights();
    this._buildSkyAndAurora();
    this._buildCentralLantern();
    this._buildHearts();
    this._mountPlayHud();

    this.camera.position.set(0, 0.4, 7.6);
    this.camera.lookAt(0, 0.5, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#78a6eb', '#12182b', 0.72));
    const moon = new THREE.DirectionalLight('#c4dcff', 0.85);
    moon.position.set(-4, 10, 6);
    this.scene.add(moon);
  }

  _buildSkyAndAurora() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 78, 720);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.7, phase: 1.5, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(42, 16, 26, 8), this.auroraMat);
    aurora.position.set(0, 5.2, -22);
    this.scene.add(aurora);
  }

  _buildCentralLantern() {
    this.lanternGroup = new THREE.Group();
    this.lanternGroup.position.set(0, 0.55, 0);

    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e6c27a',
      roughness: 0.25,
      metalness: 0.85
    });

    this.lanternCoreMat = new THREE.MeshStandardMaterial({
      color: '#344666',
      emissive: '#344c72',
      emissiveIntensity: 0.35,
      roughness: 0.2
    });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), this.lanternCoreMat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.45, 8), goldMat);
    roof.position.y = 0.72;
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 10, 28), goldMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -0.52;

    this.lanternLight = new THREE.PointLight('#ffd584', 0.6, 12);
    this.lanternGroup.add(core, roof, baseRing, this.lanternLight);
    this.scene.add(this.lanternGroup);

    // Vòng đồng bộ thu hẹp dần về tâm đèn lồng
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#88f2d2',
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    this.syncRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.032, 8, 48), ringMat);
    this.syncRing.position.copy(this.lanternGroup.position);
    this.scene.add(this.syncRing);
  }

  _buildHearts() {
    this.heartLeft = createHeartMesh('#f8a8b8', '#e85a78');
    this.heartLeft.mesh.position.set(-1.95, 0.2, 0.3);
    this.scene.add(this.heartLeft.mesh);

    this.heartRight = createHeartMesh('#9af0d8', '#38d8ae');
    this.heartRight.mesh.position.set(1.95, 0.2, 0.3);
    this.scene.add(this.heartRight.mesh);

    this.mergedHeart = createHeartMesh('#ffe59c', '#ffbc52');
    this.mergedHeart.mesh.position.set(0, 2.25, 0.4);
    this.mergedHeart.mesh.scale.setScalar(0.01);
    this.mergedHeart.mesh.visible = false;
    this.scene.add(this.mergedHeart.mesh);
  }

  _mountPlayHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Chạm Cùng Lúc',
      levelLabel: this.cfg.label,
      metricLabel: 'Chờ kết nối'
    });

    this.hud.setCustomSlotHtml(`
      <div class="sync-touch-dock">
        <div class="sync-meta-strip glass-panel">
          <span data-role="sync-mode-lbl">Chế độ: Đang chọn</span>
          <span data-role="sync-progress">0 / ${this.cfg.chainSteps} nhịp</span>
          <span data-role="sync-miss">Lệch: 0/${this.cfg.maxMisses}</span>
        </div>
        <div class="sync-timing-card glass-panel">
          <div class="sync-timing-head">
            <span data-role="sync-pattern-lbl">Kiểu: Nhịp Đơn</span>
            <span data-role="timing-last">Độ lệch: -- mili-giây</span>
          </div>
          <div class="sync-timing-bar">
            <div class="sync-timing-zone"></div>
            <div class="sync-timing-needle" data-role="timing-needle"></div>
          </div>
        </div>
        <button type="button" class="sync-touch-pad" data-role="sync-tap-pad">
          <span data-role="pad-title">Chạm Để Đồng Bộ</span>
          <span class="sync-touch-sub" data-role="pad-sub">Cả hai cùng chạm trong 300 mili-giây</span>
        </button>
      </div>
    `);

    this.tapPadEl = this.hud.getCustomSlotElement()?.querySelector('[data-role="sync-tap-pad"]');
    if (this.tapPadEl) {
      this.tapPadEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this._handlePlayerTap();
      });
    }
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.46);
    }
    this._showLobbyModal();
  }

  _showLobbyModal() {
    const root = this.hud?.root;
    if (!root) {
      this._startAiMode();
      return;
    }

    const inviteCode = getInviteRoomFromUrl() || '';
    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="sync-lobby-card glass-panel">
        <span class="tutorial-badge">TRÒ CHƠI IV · ĐỒNG BỘ HAI TRÁI TIM</span>
        <h2 class="tutorial-title gold-text">Chạm Cùng Lúc</h2>
        <p class="perm-desc">
          Cùng người thương chạm đèn lồng trong khoảng <strong>300 mili-giây</strong>, nối chuỗi nhịp để hai trái tim bay lên hợp nhất.
        </p>

        <div data-role="lobby-actions" style="display:flex;flex-direction:column;gap:10px;">
          <button type="button" class="btn-gold" data-action="create-room">
            Tạo phòng 2 người (Mã 4 số)
          </button>

          <div class="sync-join-row">
            <input
              type="text"
              inputmode="numeric"
              maxlength="4"
              class="sync-code-input"
              placeholder="Mã 4 số"
              value="${inviteCode}"
              data-role="room-input"
            />
            <button type="button" class="btn-gold" style="min-width:112px;padding:12px 16px;" data-action="join-room">
              Vào phòng
            </button>
          </div>

          <button type="button" class="btn-ghost" data-action="play-ai">
            Chơi 1 mình (Bạn đồng hành tự động)
          </button>
        </div>

        <div class="sync-room-code-box" data-role="waiting-box" style="display:none;">
          <span class="drawer-section-label">MÃ PHÒNG CỦA HAI TA</span>
          <div class="sync-room-code" data-role="code-display">----</div>
          <button type="button" class="btn-ghost" data-action="copy-link">Sao chép đường dẫn mời</button>
        </div>

        <p class="sync-status-line" data-role="lobby-status"></p>
      </div>
    `;

    root.appendChild(backdrop);
    this.lobbyEl = backdrop;

    const statusEl = backdrop.querySelector('[data-role="lobby-status"]');
    const actionsEl = backdrop.querySelector('[data-role="lobby-actions"]');
    const waitingBox = backdrop.querySelector('[data-role="waiting-box"]');
    const codeDisplay = backdrop.querySelector('[data-role="code-display"]');
    const inputEl = backdrop.querySelector('[data-role="room-input"]');

    const setStatus = (msg, isError = false) => {
      statusEl.textContent = msg;
      statusEl.style.color = isError ? '#ffb4b4' : 'var(--aurora-mint)';
    };

    backdrop.querySelector('[data-action="create-room"]').addEventListener('click', async () => {
      Haptics.light();
      setStatus('Đang tạo phòng kết nối trực tiếp...');
      this._bindRealtimeEvents();
      try {
        const res = await this.realtime.createRoom();
        actionsEl.style.display = 'none';
        waitingBox.style.display = 'flex';
        codeDisplay.textContent = res.code;
        setStatus('Đang chờ người ấy nhập mã hoặc mở đường dẫn mời...');
      } catch (err) {
        setStatus(err.message, true);
      }
    });

    backdrop.querySelector('[data-action="copy-link"]').addEventListener('click', async () => {
      const link = this.realtime.buildInviteUrl();
      try {
        await navigator.clipboard.writeText(link);
        setStatus('Đã sao chép đường dẫn mời! Gửi cho người ấy nhé.');
      } catch {
        setStatus(`Mã phòng: ${this.realtime.roomCode}`);
      }
    });

    backdrop.querySelector('[data-action="join-room"]').addEventListener('click', async () => {
      const code = (inputEl.value || '').trim();
      if (!/^\d{4}$/.test(code)) {
        setStatus('Vui lòng nhập đủ 4 chữ số mã phòng.', true);
        return;
      }
      Haptics.light();
      setStatus(`Đang vào phòng ${code}...`);
      this._bindRealtimeEvents();
      try {
        await this.realtime.joinRoom(code);
        setStatus('Đã kết nối! Đang bắt đầu...');
      } catch (err) {
        setStatus(err.message, true);
      }
    });

    backdrop.querySelector('[data-action="play-ai"]').addEventListener('click', () => {
      Haptics.medium();
      if (this.sfx) this.sfx.ensureInit();
      this._closeLobby();
      this._startAiMode();
    });
  }

  _closeLobby() {
    if (this.lobbyEl && this.lobbyEl.parentNode) {
      this.lobbyEl.parentNode.removeChild(this.lobbyEl);
    }
    this.lobbyEl = null;
  }

  _bindRealtimeEvents() {
    this._unsubs.forEach((u) => u());
    this._unsubs = [];

    this._unsubs.push(
      this.realtime.on('room:ready', () => {
        if (this.realtime.role === 'host') {
          this.realtime.startMatch(this.level);
        }
      }),
      this.realtime.on('sync:begin', ({ level } = {}) => {
        if (level) {
          this.level = clamp(Number(level) || this.level, 1, 3);
          this.cfg = LEVEL_CONFIGS[this.level];
          this.sequencer = new SyncHeartbeatSequencer(this.level, this.cfg.beatInterval);
        }
        this._closeLobby();
        this.mode = 'online';
        this._beginMatch();
      }),
      this.realtime.on('sync:partner_touch', ({ touching }) => {
        if (this.heartRight) {
          this.heartRight.mat.emissiveIntensity = touching ? 3.2 : 1.2;
        }
      }),
      this.realtime.on('sync:matched', ({ step, deltaMs }) => {
        if (Number(step) !== this.currentStep) return;
        this._onStepSuccess(deltaMs);
      }),
      this.realtime.on('sync:missed', ({ step }) => {
        if (Number(step) !== this.currentStep) return;
        this._onStepMissed('Chưa khớp trong ngưỡng 300ms!');
      }),
      this.realtime.on('room:partner_left', () => {
        if (this.phase !== 'ended' && this.phase !== 'finale') {
          if (this.hud) this.hud.showToast('Người kia đã rời phòng — chuyển sang Bạn đồng hành tự động');
          this.mode = 'ai';
          this._prepareAiStep();
        }
      })
    );
  }

  _startAiMode() {
    this.mode = 'ai';
    this._beginMatch();
  }

  _beginMatch() {
    this.phase = 'ignite';
    this.currentStep = 0;
    this.syncedCount = 0;
    this.misses = 0;
    this.deltas = [];
    this._prepareAiStep();
    this._refreshHudText();

    if (this.hud) {
      this.hud.showToast(
        this.mode === 'online'
          ? 'Đã ghép đôi 2 người! Chạm cùng lúc để thắp đèn lồng'
          : 'Bạn đồng hành đã sẵn sàng — hãy bắt nhịp cùng ánh sáng bên phải!'
      );
    }
  }

  _prepareAiStep() {
    this.stepTimer = 0;
    this.stepPattern = this.sequencer.nextStep(this.phase === 'ignite' ? 0 : this.currentStep);
    this.aiTargetTime = this.phase === 'ignite' ? 1.55 : this.stepPattern.period;
    this.aiTapped = false;
    this.playerTapped = false;
    this.stepResolved = false;
  }

  _handlePlayerTap() {
    if (this.phase !== 'ignite' && this.phase !== 'chain') return;
    Haptics.light();

    if (this.mode === 'online') {
      this.realtime.sendTouchState(true);
      this.realtime.sendTap(this.currentStep);
      this._schedule(() => this.realtime.sendTouchState(false), 200);
      return;
    }

    // Chế độ Bạn đồng hành AI
    if (this.playerTapped || this.stepResolved) return;
    this.playerTapped = true;
    this.playerTapTimestamp = performance.now();

    if (this.heartLeft) {
      gsap.fromTo(this.heartLeft.mesh.scale, { x: 1.35, y: 1.35, z: 1.35 }, { x: 1, y: 1, z: 1, duration: 0.28 });
    }

    this._evaluateAiPair();
  }

  _evaluateAiPair() {
    if (!this.playerTapped || !this.aiTapped || this.stepResolved) return;
    this.stepResolved = true;
    const evalRes = this.sequencer.evaluateSignedOffset(
      this.playerTapTimestamp,
      this.aiTapTimestamp
    );
    this._updateTimingNeedle(evalRes.signedMs, evalRes.normalizedPos, evalRes.grade);
    if (evalRes.absMs <= 300) {
      this._onStepSuccess(evalRes.absMs, evalRes.grade);
    } else {
      this._onStepMissed(`Lệch ${evalRes.absMs}ms (> 300ms)`);
    }
  }

  _updateTimingNeedle(signedMs, normalizedPos, grade = '') {
    const slot = this.hud?.getCustomSlotElement();
    if (!slot) return;
    const needle = slot.querySelector('[data-role="timing-needle"]');
    const lastEl = slot.querySelector('[data-role="timing-last"]');
    if (needle) {
      needle.style.left = `${clamp(50 + normalizedPos * 46, 4, 96)}%`;
    }
    if (lastEl) {
      const sign = signedMs > 0 ? '+' : '';
      lastEl.textContent = `${grade ? `${grade} · ` : ''}${sign}${signedMs} mili-giây`;
    }
  }

  _onStepSuccess(deltaMs, grade = 'CHUẨN NHỊP') {
    this.stepResolved = true;
    this.deltas.push(deltaMs);
    Haptics.lantern();

    if (this.sfx) this.sfx.playStarConnect(this.currentStep);
    if (this.hud) {
      this.hud.spawnCallout(`${grade} (${deltaMs} mili-giây)`, deltaMs <= 70 ? 'gold' : 'mint');
    }

    if (this.phase === 'ignite') {
      this.phase = 'chain';
      this.currentStep = 1;
      if (this.sfx) this.sfx.playLanternLit();
      this.lanternCoreMat.color.set('#ffe29c');
      this.lanternCoreMat.emissive.set('#ffae42');
      this.lanternCoreMat.emissiveIntensity = 3.2;
      this.lanternLight.intensity = 4.2;
      if (this.hud) this.hud.showToast(`Thắp sáng thành công! Lệch ${deltaMs} mili-giây`);
    } else {
      this.syncedCount += 1;
      this.currentStep += 1;
      if (this.hud) this.hud.showToast(`Đồng nhịp hoàn hảo (${deltaMs} mili-giây)`);
    }

    if (this.syncedCount >= this.cfg.chainSteps) {
      this._triggerHeartMergeFinale();
      return;
    }

    this._prepareAiStep();
    this._refreshHudText();
  }

  _onStepMissed(msg) {
    this.stepResolved = true;
    this.misses += 1;
    Haptics.medium();
    if (this.sfx) this.sfx.playError();
    if (this.hud) this.hud.showToast(msg, true);

    if (this.misses >= this.cfg.maxMisses) {
      this._triggerLose();
      return;
    }

    if (this.phase === 'chain') {
      this.currentStep += 1;
    }
    this._prepareAiStep();
    this._refreshHudText();
  }

  _triggerHeartMergeFinale() {
    this.phase = 'finale';
    if (this.syncRing) this.syncRing.material.opacity = 0;

    if (this.bossSfx) this.bossSfx.playSyncHeartMerge();
    Haptics.lantern();

    // Hai trái tim hai bên bay lên nối nhau thành một
    gsap.to(this.heartLeft.mesh.position, { x: 0, y: 2.25, z: 0.4, duration: 1.4, ease: 'power3.inOut' });
    gsap.to(this.heartRight.mesh.position, { x: 0, y: 2.25, z: 0.4, duration: 1.4, ease: 'power3.inOut' });

    this._schedule(() => {
      this.heartLeft.mesh.visible = false;
      this.heartRight.mesh.visible = false;
      this.mergedHeart.mesh.visible = true;
      this.mergedHeart.mat.emissiveIntensity = 3.2;
      gsap.to(this.mergedHeart.mesh.scale, { x: 1.65, y: 1.65, z: 1.65, duration: 0.75, ease: 'back.out(1.8)' });
    }, 1350);

    this._schedule(() => {
      if (this.phase === 'ended') return;
      this.phase = 'ended';
      const avgDelta =
        this.deltas.length > 0
          ? Math.round(this.deltas.reduce((a, b) => a + b, 0) / this.deltas.length)
          : 150;
      const stars = this.misses === 0 && avgDelta <= 165 ? 3 : this.misses <= 1 ? 2 : 1;
      if (this.sfx) this.sfx.playVictory(stars);

      if (typeof this.onCompleteResult === 'function') {
        const score = Math.max(300, this.syncedCount * 220 - avgDelta * 2);
        this.onCompleteResult({
          won: true,
          stars,
          score,
          headline: 'Hai Trái Tim Hòa Chung Một Nhịp',
          subtitle:
            this.mode === 'online'
              ? 'Cả hai đã chạm đúng nhịp dưới bầu trời cực quang.'
              : 'Em và ánh sáng đồng hành đã kết nối trái tim trọn vẹn.',
          stats: [
            { label: 'Độ lệch trung bình', value: `${avgDelta} mili-giây` },
            { label: 'Chuỗi đồng nhịp', value: `${this.syncedCount}/${this.cfg.chainSteps}` }
          ]
        });
      }
    }, 2600);
  }

  _triggerLose() {
    this.phase = 'ended';
    if (this.sfx) this.sfx.playDefeat();
    if (typeof this.onCompleteResult === 'function') {
      this.onCompleteResult({
        won: false,
        stars: 0,
        score: 0,
        headline: 'Nhịp Chạm Bị Lỡ Mất Rồi',
        subtitle: 'Hai trái tim vẫn chưa kịp chạm nhau trong khoảnh khắc 300 mili-giây.',
        stats: [
          { label: 'Nhịp khớp', value: `${this.syncedCount}/${this.cfg.chainSteps}` },
          { label: 'Số lần lệch', value: `${this.misses}` }
        ]
      });
    }
  }

  _refreshHudText() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Chạm Cùng Lúc',
      levelLabel: this.cfg.label,
      metricLabel: this.mode === 'online' ? `Phòng ${this.realtime.roomCode}` : 'Bạn đồng hành'
    });

    const slot = this.hud.getCustomSlotElement();
    if (!slot) return;
    const modeLbl = slot.querySelector('[data-role="sync-mode-lbl"]');
    const progLbl = slot.querySelector('[data-role="sync-progress"]');
    const missLbl = slot.querySelector('[data-role="sync-miss"]');
    const padTitle = slot.querySelector('[data-role="pad-title"]');
    const padSub = slot.querySelector('[data-role="pad-sub"]');

    if (modeLbl) modeLbl.textContent = this.mode === 'online' ? '2 Người Trực Tuyến' : 'Bạn đồng hành';
    if (progLbl) progLbl.textContent = `${this.syncedCount} / ${this.cfg.chainSteps} nhịp`;
    if (missLbl) missLbl.textContent = `Lệch: ${this.misses}/${this.cfg.maxMisses}`;
    if (padTitle) {
      padTitle.textContent = this.phase === 'ignite' ? 'CHẠM ĐỂ THẮP ĐÈN LỒNG' : `CHẠM NHỊP ${this.syncedCount + 1}`;
    }
    if (padSub) {
      padSub.textContent =
        this.mode === 'ai'
          ? 'Canh lúc vòng sáng chạm đèn lồng & tim phải lóe sáng!'
          : 'Cùng chạm với người kia trong khoảng 300 mili-giây';
    }
    const patLbl = slot.querySelector('[data-role="sync-pattern-lbl"]');
    if (patLbl) {
      patLbl.textContent = `Kiểu: ${this.stepPattern?.label || 'Nhịp Đơn'}`;
    }
  }

  update(dt, elapsed) {
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = elapsed;
      this.auroraMat.uniforms.uBreath.value = this.phase === 'finale' ? 1.0 : 0.25;
    }

    if (this.lanternGroup) {
      this.lanternGroup.rotation.y = elapsed * 0.45;
    }
    if (this.heartLeft && this.heartLeft.mesh.visible) {
      this.heartLeft.mesh.rotation.y = Math.sin(elapsed * 1.4) * 0.28;
    }
    if (this.heartRight && this.heartRight.mesh.visible) {
      this.heartRight.mesh.rotation.y = -Math.sin(elapsed * 1.4) * 0.28;
    }
    if (this.mergedHeart && this.mergedHeart.mesh.visible) {
      this.mergedHeart.mesh.rotation.y = elapsed * 1.1;
    }

    if (this.phase !== 'ignite' && this.phase !== 'chain') return;

    this.stepTimer += dt;
    const period = this.aiTargetTime;
    const ratio = clamp(this.stepTimer / period, 0, 1.35);

    // Vòng sáng thu hẹp về đèn lồng để báo nhịp trực quan
    if (this.syncRing) {
      const s = Math.max(0.55, 2.35 - ratio * 1.65);
      this.syncRing.scale.setScalar(s);
      this.syncRing.material.opacity = ratio < 1.15 ? 0.65 : 0.15;
    }

    if (this.tapPadEl) {
      this.tapPadEl.classList.toggle('is-cue', ratio >= 0.85 && ratio <= 1.12);
    }

    // Logic AI đồng hành (tỏa sáng báo trước 0.35s rồi chạm đúng nhịp)
    if (this.mode === 'ai' && !this.stepResolved) {
      if (this.heartRight) {
        const preCue = ratio >= 0.72 && ratio <= 1.05;
        this.heartRight.mat.emissiveIntensity = damp(
          this.heartRight.mat.emissiveIntensity,
          preCue ? 3.4 : 1.2,
          10.0,
          dt
        );
      }

      if (!this.aiTapped && this.stepTimer >= period) {
        this.aiTapped = true;
        this.aiTapTimestamp = performance.now();
        gsap.fromTo(this.heartRight.mesh.scale, { x: 1.35, y: 1.35, z: 1.35 }, { x: 1, y: 1, z: 1, duration: 0.28 });
        this._evaluateAiPair();
      }

      // Nếu một bên đã chạm quá 360ms mà bên kia chưa chạm -> tính lỡ nhịp
      if (this.aiTapped && !this.playerTapped && performance.now() - this.aiTapTimestamp > 350) {
        this._onStepMissed('Chạm trễ hơn nhịp đồng bộ 300ms!');
      } else if (this.playerTapped && !this.aiTapped && performance.now() - this.playerTapTimestamp > 350) {
        this._onStepMissed('Chạm sớm hơn nhịp đồng bộ 300ms!');
      }
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    this._closeLobby();
    this._unsubs.forEach((u) => u());
    this._unsubs = [];
    this.realtime.disconnect();
    super.dispose();
  }
}

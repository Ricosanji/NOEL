import gsap from 'gsap';
import { Howler } from 'howler';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { createVoiceAuroraWaveMaterial } from '../shaders/voiceAuroraWaveShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { clamp, damp } from '../utils/math.js';
import { BaseScene } from './BaseScene.js';

export class VoiceGiftScene extends BaseScene {
  constructor(context) {
    super(context);
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.scene.background = new THREE.Color('#040814');

    this.boxGroup = new THREE.Group();
    this.lidGroup = new THREE.Group();
    this.waveMat = null;
    this.starMat = null;
    this.auroraMat = null;

    this.holding = false;
    this.holdProgress = 0;
    this.opened = false;

    // Audio & Analyser
    this.audioCtx = null;
    this.masterGain = null;
    this.analyser = null;
    this.freqData = null;
    this.voiceEl = null;
    this.fallbackTimers = [];
    this.isPlaying = false;
  }

  async init() {
    if (this.context.engine && this.context.engine.envMap) {
      this.scene.environment = this.context.engine.envMap;
    }
    this._setupLights();
    this._buildSkyAndAurora();
    this._buildGiftBox();
    this._buildAuroraWave();
    this._mountHud();

    this.camera.position.set(0, 2.35, 6.4);
    this.camera.lookAt(0, 0.75, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#84b4ff', '#1a1524', 0.8));
    const warm = new THREE.PointLight('#ffd082', 2.8, 12);
    warm.position.set(1.5, 2.5, 3.0);
    this.scene.add(warm);
  }

  _buildSkyAndAurora() {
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

    this.auroraMat = createAuroraMaterial({ opacity: 0.72, phase: 1.1, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(42, 16, 24, 8), this.auroraMat);
    aurora.position.set(0, 8.5, -24);
    this.scene.add(aurora);
  }

  _buildGiftBox() {
    this.scene.add(this.boxGroup);

    const velvetMat = new THREE.MeshStandardMaterial({ color: '#7d1c32', roughness: 0.6, metalness: 0.12 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2ce82',
      emissive: '#8f6218',
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.86
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 1.85), velvetMat);
    base.position.y = 0.68;
    const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.37, 0.24), goldMat);
    ribbonX.position.y = 0.68;
    const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.37, 1.9), goldMat);
    ribbonZ.position.y = 0.68;
    this.boxGroup.add(base, ribbonX, ribbonZ);

    // Nắp hộp có bản lề phía sau (-z)
    this.lidGroup.position.set(0, 1.38, -0.95);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 2.0), velvetMat);
    lid.position.set(0, 0.14, 0.95);
    const lidRibbon1 = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.3, 0.26), goldMat);
    lidRibbon1.position.set(0, 0.14, 0.95);
    const lidRibbon2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 2.04), goldMat);
    lidRibbon2.position.set(0, 0.14, 0.95);
    const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.22, 0.06, 36, 8), goldMat);
    bow.position.set(0, 0.42, 0.95);
    this.lidGroup.add(lid, lidRibbon1, lidRibbon2, bow);
    this.boxGroup.add(this.lidGroup);
  }

  _buildAuroraWave() {
    this.waveMat = createVoiceAuroraWaveMaterial();
    const wave = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.4, 48, 8), this.waveMat);
    wave.position.set(0, 2.45, 0);
    wave.renderOrder = 8;
    this.scene.add(wave);
  }

  _mountHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Hộp Quà Giọng Nói',
      levelLabel: CONFIG.VOICE_URL ? 'Lời nhắn ghi âm' : 'Giai điệu thay lời muốn nói',
      metricLabel: 'Giữ tay để mở'
    });

    this.hud.setCustomSlotHtml(`
      <div class="candle-dock">
        <div class="candle-bars glass-panel" data-role="hold-bar-wrap">
          <div class="gauge-row">
            <span class="gauge-lbl">Mở quà</span>
            <div class="gauge-track">
              <div class="gauge-fill" data-role="open-fill"></div>
            </div>
          </div>
        </div>

        <button type="button" class="blow-pad-btn" data-action="hold-open">
          <span data-role="btn-label">Giữ tay 1,5 giây để bung hộp quà</span>
        </button>
      </div>
    `);

    const btn = this.hud.getCustomSlotElement()?.querySelector('[data-action="hold-open"]');
    if (btn) {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!this.opened) {
          this.holding = true;
          btn.classList.add('is-active');
        } else {
          this._replayVoice();
        }
      });
      const stopHold = () => {
        this.holding = false;
        btn.classList.remove('is-active');
      };
      btn.addEventListener('pointerup', stopHold);
      btn.addEventListener('pointercancel', stopHold);
      btn.addEventListener('pointerleave', stopHold);
    }
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.45);
    }
  }

  _initAnalyser() {
    if (this.analyser) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.audioCtx = new Ctor();
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.value = Howler._muted ? 0 : 1;
    this.masterGain.connect(this.audioCtx.destination);

    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;
    this.analyser.connect(this.masterGain);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
  }

  async _openGiftBox() {
    if (this.opened) return;
    this.opened = true;
    this.holding = false;
    Haptics.blizzard();
    if (this.sfx) this.sfx.playLanternLit();

    gsap.to(this.lidGroup.rotation, { x: -1.95, duration: 1.05, ease: 'back.out(1.4)' });
    if (this.waveMat) {
      gsap.to(this.waveMat.uniforms.uOpen, { value: 1.0, duration: 0.9, delay: 0.25 });
    }

    const slot = this.hud?.getCustomSlotElement();
    const lbl = slot?.querySelector('[data-role="btn-label"]');
    if (lbl) lbl.textContent = 'Nghe lại lời chúc ấm áp';

    await this._startVoicePlayback();
  }

  async _startVoicePlayback() {
    this._stopPlayback();
    this._initAnalyser();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }

    const voiceUrl = CONFIG.VOICE_URL && CONFIG.VOICE_URL.trim();
    if (voiceUrl && this.audioCtx && this.analyser) {
      try {
        const audioEl = new Audio();
        audioEl.crossOrigin = 'anonymous';
        audioEl.src = voiceUrl;
        const src = this.audioCtx.createMediaElementSource(audioEl);
        src.connect(this.analyser);
        await audioEl.play();
        this.voiceEl = audioEl;
        this.isPlaying = true;
        if (this.hud) this.hud.setHeader({ title: 'Hộp Quà Giọng Nói', levelLabel: `Dành cho ${CONFIG.NAME}`, metricLabel: 'Đang phát lời chúc' });
        return;
      } catch {
        // Fallback sang nhạc hộp âm nhạc qua cùng AnalyserNode
      }
    }

    this._playFallbackMusicBox();
  }

  _playFallbackMusicBox() {
    if (!this.audioCtx || !this.analyser) return;
    this.isPlaying = true;
    if (this.hud) {
      this.hud.setHeader({
        title: 'Hộp Quà Giọng Nói',
        levelLabel: 'Giai điệu hộp nhạc',
        metricLabel: 'Đang phát nhạc chúc mừng'
      });
    }

    const notes = [523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((freq, idx) => {
      const tid = window.setTimeout(() => {
        if (!this.audioCtx || !this.analyser) return;
        const now = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(gain);
        gain.connect(this.analyser);
        osc.start(now);
        osc.stop(now + 0.9);
      }, idx * 380);
      this.fallbackTimers.push(tid);
    });
  }

  _replayVoice() {
    Haptics.light();
    this._startVoicePlayback();
  }

  _stopPlayback() {
    this.fallbackTimers.forEach((t) => window.clearTimeout(t));
    this.fallbackTimers = [];
    if (this.voiceEl) {
      this.voiceEl.pause();
      this.voiceEl = null;
    }
    this.isPlaying = false;
  }

  update(dt, elapsed) {
    if (this.context.sensors) this.context.sensors.update(dt);
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) this.auroraMat.uniforms.uTime.value = elapsed;

    if (!this.opened) {
      if (this.holding) {
        this.holdProgress = clamp(this.holdProgress + dt / 1.4, 0, 1);
        this.boxGroup.rotation.z = Math.sin(elapsed * 28) * 0.03 * this.holdProgress;
        if (this.holdProgress >= 1.0) {
          this.boxGroup.rotation.z = 0;
          this._openGiftBox();
        }
      } else {
        this.holdProgress = clamp(this.holdProgress - dt * 1.2, 0, 1);
        this.boxGroup.rotation.z = damp(this.boxGroup.rotation.z, 0, 8, dt);
      }
      const fill = this.hud?.getCustomSlotElement()?.querySelector('[data-role="open-fill"]');
      if (fill) fill.style.width = `${Math.round(this.holdProgress * 100)}%`;
    }

    const p = this.context.sensors ? this.context.sensors.getParallax() : { x: 0, y: 0 };
    this.boxGroup.rotation.y = damp(this.boxGroup.rotation.y, p.x * 0.55 + elapsed * 0.12, 4.0, dt);

    // Cập nhật sóng âm cực quang từ WebAudio AnalyserNode
    if (this.masterGain) {
      this.masterGain.gain.value = Howler._muted ? 0 : 1;
    }
    if (this.waveMat) {
      this.waveMat.uniforms.uTime.value = elapsed;
      if (this.analyser && this.freqData && this.opened) {
        this.analyser.getByteFrequencyData(this.freqData);
        let bass = 0;
        let mid = 0;
        let treble = 0;
        for (let i = 0; i < 10; i += 1) bass += this.freqData[i];
        for (let i = 10; i < 32; i += 1) mid += this.freqData[i];
        for (let i = 32; i < 72; i += 1) treble += this.freqData[i];

        const b = bass / (10 * 255);
        const m = mid / (22 * 255);
        const t = treble / (40 * 255);
        const e = clamp((b + m + t) / 2.2, 0.08, 1.0);

        this.waveMat.uniforms.uBass.value = damp(this.waveMat.uniforms.uBass.value, b, 10, dt);
        this.waveMat.uniforms.uMid.value = damp(this.waveMat.uniforms.uMid.value, m, 10, dt);
        this.waveMat.uniforms.uTreble.value = damp(this.waveMat.uniforms.uTreble.value, t, 10, dt);
        this.waveMat.uniforms.uEnergy.value = damp(this.waveMat.uniforms.uEnergy.value, e, 10, dt);
      }
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    this._stopPlayback();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    super.dispose();
  }
}

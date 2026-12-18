import * as THREE from 'three';
import { ChristmasMelodySynth } from '../audio/christmasMelodySynth.js';
import { CONFIG } from '../config.js';
import { BaseScene } from '../scenes/BaseScene.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { clamp, damp } from '../utils/math.js';
import { PitchDetector } from '../utils/pitchDetector.js';

const LANE_X = [-1.44, -0.48, 0.48, 1.44];
const LANE_COLORS = ['#74c7ff', '#6ef0c8', '#ffd884', '#f7a6c4'];
const LANE_LABELS = ['Trầm', 'Ấm', 'Sáng', 'Cao'];

const LEVEL_META = {
  1: { label: 'Mức I · Đêm Thánh Vô Cùng' },
  2: { label: 'Mức II · Chuông Ngân Vang' },
  3: { label: 'Mức III · Khúc Chuông Tuyết' }
};

export class CrystalRhythmGame extends BaseScene {
  constructor(context) {
    super(context);
    this.level = clamp(context.level || 1, 1, 3);
    this.meta = LEVEL_META[this.level];
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.onCompleteResult = context.onCompleteResult;

    this.scene.background = new THREE.Color('#040814');
    this.synth = new ChristmasMelodySynth();
    this.chart = this.synth.getChart(this.level);
    this.pitchDetector = new PitchDetector(context.sensors);

    this.phase = 'tutorial'; // tutorial | playing | ended
    this.micMode = false;
    this.songTime = 0;
    this.leadTime = 2.0; // Thời gian nốt rơi từ đầu đường đến vạch chạm

    this.notes = [];
    this.receptors = [];
    this.laneBeams = [];

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.feverCharge = 0;
    this.feverTimer = 0;

    this.auroraMat = null;
    this.starMat = null;
    this.keyBtns = [];

    this._onKeyDown = this._onKeyDown.bind(this);
  }

  async init() {
    this._setupLights();
    this._buildSkyAndAurora();
    this._buildCrystalHighway();
    this._buildNotes();
    this._mountCustomHud();

    window.addEventListener('keydown', this._onKeyDown);

    this.camera.position.set(0, 2.55, 5.1);
    this.camera.lookAt(0, 0.25, -4.5);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#88b8ff', '#101628', 0.78));
    const front = new THREE.PointLight('#ffe09e', 2.2, 16);
    front.position.set(0, 2.0, 3.0);
    this.scene.add(front);
  }

  _buildSkyAndAurora() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 82, 680);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.78, phase: 2.9, quality: 1.0 });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(54, 18, 26, 8), this.auroraMat);
    aurora.position.set(0, 8.5, -34);
    this.scene.add(aurora);
  }

  _buildCrystalHighway() {
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#0c152b',
      roughness: 0.3,
      metalness: 0.65,
      transparent: true,
      opacity: 0.88
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 22), deckMat);
    deck.position.set(0, -0.08, -9.0);
    this.scene.add(deck);

    // Thanh vạch chạm vàng ánh kim
    const barMat = new THREE.MeshStandardMaterial({
      color: '#ffe39d',
      emissive: '#ffbc52',
      emissiveIntensity: 1.8,
      roughness: 0.25
    });
    const hitBar = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.06, 0.12), barMat);
    hitBar.position.set(0, 0.01, 0.4);
    this.scene.add(hitBar);

    const ringGeo = new THREE.TorusGeometry(0.36, 0.04, 8, 24);
    ringGeo.rotateX(Math.PI / 2);

    const beamGeo = new THREE.PlaneGeometry(0.86, 20);
    beamGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 4; i += 1) {
      const rMat = new THREE.MeshStandardMaterial({
        color: LANE_COLORS[i],
        emissive: LANE_COLORS[i],
        emissiveIntensity: 0.7,
        roughness: 0.2
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.set(LANE_X[i], 0.03, 0.4);
      this.scene.add(ring);
      this.receptors.push({ mesh: ring, mat: rMat, flash: 0 });

      const bMat = new THREE.MeshBasicMaterial({
        color: LANE_COLORS[i],
        transparent: true,
        opacity: 0.05,
        depthWrite: false
      });
      const beam = new THREE.Mesh(beamGeo, bMat);
      beam.position.set(LANE_X[i], 0.01, -9.0);
      this.scene.add(beam);
      this.laneBeams.push(bMat);
    }
  }

  _buildNotes() {
    const secPerBeat = 60 / this.chart.bpm;
    const noteGeo = new THREE.OctahedronGeometry(0.28, 0);

    this.notes = this.chart.notes.map((n, idx) => {
      const hitTime = n.beat * secPerBeat;
      const mat = new THREE.MeshStandardMaterial({
        color: LANE_COLORS[n.lane],
        emissive: LANE_COLORS[n.lane],
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.35
      });
      const mesh = new THREE.Mesh(noteGeo, mat);
      mesh.position.set(LANE_X[n.lane], 0.26, -24);
      mesh.visible = false;
      this.scene.add(mesh);

      return {
        index: idx,
        lane: n.lane,
        midi: n.midi,
        duration: n.duration,
        hitTime,
        melodyPlayed: false,
        judged: false,
        mesh,
        mat
      };
    });
  }

  _mountCustomHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Pha Lê Giai Điệu',
      levelLabel: this.meta.label,
      metricLabel: 'Chuỗi 0 · 0đ'
    });

    this.hud.setCustomSlotHtml(`
      <div class="rhythm-dock">
        <div class="rhythm-top-strip glass-panel">
          <button type="button" class="rhythm-mic-btn" data-action="toggle-mic">
            <span>🎙 Ngân nga micro: Tắt</span>
          </button>
          <div class="rhythm-pitch-readout">
            <div data-role="pitch-hz">Chạm 4 phím pha lê</div>
            <div data-role="acc-lbl" style="color:var(--text-muted);">Chính xác: 100%</div>
          </div>
        </div>

        <div class="rhythm-fever-wrap glass-panel">
          <span class="rhythm-fever-label" data-role="fever-lbl">CỰC QUANG 0%</span>
          <div class="rhythm-fever-track">
            <div class="rhythm-fever-fill" data-role="fever-fill"></div>
          </div>
        </div>

        <div class="rhythm-lanes-pad">
          ${LANE_LABELS.map(
            (lbl, i) => `
            <button type="button" class="rhythm-key-btn" data-lane="${i}">
              <span>${['I', 'II', 'III', 'IV'][i]}</span>
              <span class="rhythm-key-sub">${lbl}</span>
            </button>
          `
          ).join('')}
        </div>
      </div>
    `);

    const slot = this.hud.getCustomSlotElement();
    const micBtn = slot?.querySelector('[data-action="toggle-mic"]');
    if (micBtn) {
      micBtn.addEventListener('click', async () => {
        Haptics.light();
        if (!this.micMode) {
          const ok = await this.pitchDetector.start();
          if (ok) {
            this.micMode = true;
            micBtn.classList.add('is-on');
            micBtn.innerHTML = '<span>🎙 Ngân nga micro: BẬT</span>';
            if (this.hud) this.hud.showToast('Hãy ngân nga trầm – cao để bắt nốt pha lê!');
          } else {
            if (this.hud) this.hud.showToast('Không truy cập được micro — tiếp tục chạm phím nhé', true);
          }
        } else {
          this.micMode = false;
          micBtn.classList.remove('is-on');
          micBtn.innerHTML = '<span>🎙 Ngân nga micro: Tắt</span>';
        }
      });
    }

    this.keyBtns = Array.from(slot?.querySelectorAll('.rhythm-key-btn') || []);
    this.keyBtns.forEach((btn) => {
      const lane = Number(btn.getAttribute('data-lane'));
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this._triggerLaneInput(lane);
      });
    });
  }

  _onKeyDown(e) {
    if (this.phase !== 'playing') return;
    const map = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
    if (e.code in map) {
      this._triggerLaneInput(map[e.code]);
    }
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.44);
    }

    if (this.hud) {
      this.hud.showTutorial({
        badge: `TRÒ CHƠI V · ${this.chart.title.toUpperCase()}`,
        title: 'Pha Lê Giai Điệu',
        steps: [
          'Các viên pha lê rơi xuống theo giai điệu Giáng Sinh tự tổng hợp trực tiếp.',
          'Chạm 4 phím pha lê (hoặc phím D / F / J / K) đúng lúc viên pha lê đi qua vạch vàng để giữ chuỗi liên tiếp.',
          'Bạn cũng có thể bật "Ngân nga micro": ngân trầm hoặc cao để điều khiển làn nốt bằng chính giọng mình!'
        ],
        ctaLabel: 'Bắt đầu hòa tấu',
        onStart: () => {
          this.synth.ensureContext();
          this.phase = 'playing';
        }
      });
    } else {
      this.synth.ensureContext();
      this.phase = 'playing';
    }
  }

  _triggerLaneInput(lane, isAutoMic = false) {
    if (this.phase !== 'playing') return;

    const rec = this.receptors[lane];
    if (rec) rec.flash = 1.0;

    if (!isAutoMic) {
      Haptics.light();
    }

    // Tìm nốt chưa chấm gần nhất trong làn
    const hitWindow = isAutoMic ? 0.165 : 0.145;
    let bestNote = null;
    let bestDiff = Infinity;

    for (let i = 0; i < this.notes.length; i += 1) {
      const n = this.notes[i];
      if (n.judged || n.lane !== lane) continue;
      const diff = Math.abs(n.hitTime - this.songTime);
      if (diff <= hitWindow && diff < bestDiff) {
        bestDiff = diff;
        bestNote = n;
      }
    }

    if (!bestNote) {
      if (!isAutoMic) {
        this.synth.playLaneHit(lane, false);
      }
      return;
    }

    bestNote.judged = true;
    bestNote.mesh.visible = false;

    const isPerfect = bestDiff <= (isAutoMic ? 0.095 : 0.075);
    const mult = this.feverTimer > 0 ? 2 : 1;
    if (isPerfect) {
      this.perfectCount += 1;
      this.score += (300 + this.combo * 15) * mult;
    } else {
      this.goodCount += 1;
      this.score += (160 + this.combo * 8) * mult;
    }
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    if (this.feverTimer <= 0) {
      this.feverCharge = clamp(this.feverCharge + (isPerfect ? 12 : 7), 0, 100);
      if (this.feverCharge >= 100) {
        this.feverTimer = 7.0;
        Haptics.lantern();
        if (this.hud) {
          this.hud.pulseScreenEdge('gold');
          this.hud.spawnCallout('BÙNG NỔ CỰC QUANG ×2!', 'gold');
        }
      } else if (this.hud && (isPerfect || this.combo % 5 === 0)) {
        this.hud.spawnCallout(isPerfect ? 'HOÀN HẢO!' : 'TỐT!', isPerfect ? 'mint' : 'gold');
      }
    } else if (this.hud && isPerfect) {
      this.hud.spawnCallout(`CỰC QUANG ×2 · ${this.combo}`, 'gold');
    }

    this.synth.playLaneHit(lane, isPerfect);
    if (isAutoMic) Haptics.light();
  }

  _finishSong() {
    if (this.phase === 'ended') return;
    this.phase = 'ended';

    const total = Math.max(1, this.notes.length);
    const accuracy = Math.round(((this.perfectCount + this.goodCount * 0.65) / total) * 100);
    const rank = accuracy >= 90 ? 'S' : accuracy >= 78 ? 'A' : accuracy >= 62 ? 'B' : 'C';
    const stars = rank === 'S' ? 3 : rank === 'A' ? 2 : rank === 'B' ? 1 : 0;
    const won = stars > 0;

    if (won && this.sfx) this.sfx.playVictory(stars);
    else if (!won && this.sfx) this.sfx.playDefeat();

    if (typeof this.onCompleteResult === 'function') {
      this.onCompleteResult({
        won,
        stars,
        rank,
        score: this.score,
        headline: won ? `Hạng ${rank} · Giai Điệu Pha Lê` : `Hạng ${rank} · Lệch Nhịp Đêm Đông`,
        subtitle: won
          ? `Em đã ngân vang bản "${this.chart.title}" với độ chuẩn xác ${accuracy}%.`
          : `Đạt ${accuracy}% (cần tối thiểu 62% để đạt Hạng B). Hãy thử lại nhé!`,
        stats: [
          { label: 'Xếp hạng / Chính xác', value: `${rank} · ${accuracy}%` },
          { label: 'Chuỗi cao nhất', value: `${this.maxCombo}` }
        ]
      });
    }
  }

  update(dt, elapsed) {
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = elapsed;
      const feverBoost = this.feverTimer > 0 ? 0.55 : 0.0;
      this.auroraMat.uniforms.uBreath.value = clamp(this.combo * 0.04 + feverBoost, 0, 1.25);
    }

    // Phản hồi 4 vòng chạm & tia sáng làn
    for (let i = 0; i < 4; i += 1) {
      const r = this.receptors[i];
      r.flash = damp(r.flash, 0, 12.0, dt);
      r.mat.emissiveIntensity = (this.feverTimer > 0 ? 1.4 : 0.7) + r.flash * 3.0;
      r.mesh.scale.setScalar(1.0 + r.flash * 0.25);
      this.laneBeams[i].opacity = (this.feverTimer > 0 ? 0.14 : 0.05) + r.flash * 0.22;
    }

    if (this.phase !== 'playing') return;

    this.songTime += dt;
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      this.feverCharge = (this.feverTimer / 7.0) * 100;
    }

    // Cập nhật nhận diện cao độ Mic nếu đang bật
    let micLane = -1;
    if (this.micMode) {
      this.pitchDetector.update(dt);
      micLane = this.pitchDetector.getActiveLane();
      if (micLane >= 0) {
        this._triggerLaneInput(micLane, true);
      }
    }

    this.keyBtns.forEach((btn, idx) => {
      btn.classList.toggle('is-lit', idx === micLane || this.receptors[idx].flash > 0.35);
    });

    const startZ = -18.0;
    const hitZ = 0.4;
    let remaining = 0;

    for (let i = 0; i < this.notes.length; i += 1) {
      const n = this.notes[i];

      // Phát nốt giai điệu Giáng Sinh bằng WebAudio đúng lúc
      if (!n.melodyPlayed && this.songTime >= n.hitTime) {
        n.melodyPlayed = true;
        this.synth.playNote(n.midi, n.duration, 0.14);
      }

      if (n.judged) continue;

      const timeUntilHit = n.hitTime - this.songTime;
      if (timeUntilHit < -0.17) {
        n.judged = true;
        n.mesh.visible = false;
        this.missCount += 1;
        this.combo = 0;
        if (this.feverTimer <= 0) {
          this.feverCharge = Math.max(0, this.feverCharge - 8);
        }
        if (this.hud) this.hud.spawnCallout('TRƯỢT', 'danger');
        continue;
      }

      remaining += 1;
      if (timeUntilHit <= this.leadTime) {
        n.mesh.visible = true;
        const frac = 1.0 - timeUntilHit / this.leadTime;
        n.mesh.position.z = startZ + (hitZ - startZ) * frac;
        n.mesh.rotation.y = elapsed * 2.4 + n.index;
        n.mesh.rotation.x = elapsed * 1.4;
      }
    }

    if (this.hud) {
      this.hud.setHeader({
        title: this.chart.title,
        levelLabel: this.meta.label,
        metricLabel: `Chuỗi ${this.combo} · ${this.score}đ`
      });

      const slot = this.hud.getCustomSlotElement();
      if (slot) {
        const pitchEl = slot.querySelector('[data-role="pitch-hz"]');
        const accEl = slot.querySelector('[data-role="acc-lbl"]');
        const judgedTotal = Math.max(1, this.perfectCount + this.goodCount + this.missCount);
        const accPct = Math.round(
          ((this.perfectCount + this.goodCount * 0.65) / judgedTotal) * 100
        );

        if (pitchEl) {
          pitchEl.textContent = this.micMode
            ? micLane >= 0
              ? `Cao độ: ${this.pitchDetector.getPitchHz()} Hz (${LANE_LABELS[micLane]})`
              : 'Đang lắng nghe giọng ngân nga...'
            : 'Chạm 4 phím pha lê';
        }
        if (accEl) {
          accEl.textContent = `Chính xác: ${accPct}%`;
        }
        const feverFill = slot.querySelector('[data-role="fever-fill"]');
        const feverLbl = slot.querySelector('[data-role="fever-lbl"]');
        if (feverFill) {
          feverFill.style.width = `${Math.round(this.feverCharge)}%`;
          feverFill.classList.toggle('is-fever', this.feverTimer > 0);
        }
        if (feverLbl) {
          feverLbl.textContent =
            this.feverTimer > 0
              ? `CỰC QUANG ×2 · ${this.feverTimer.toFixed(1)}s`
              : `CỰC QUANG ${Math.round(this.feverCharge)}%`;
        }
      }
    }

    if (remaining === 0 && this.songTime > 3.0) {
      this._finishSong();
    }
  }

  onQualityChange(settings, dpr) {
    if (this.starMat) this.starMat.uniforms.uPixelRatio.value = dpr;
    if (this.auroraMat) this.auroraMat.uniforms.uQuality.value = settings.auroraQuality;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    this.pitchDetector.dispose();
    super.dispose();
  }
}

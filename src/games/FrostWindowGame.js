import gsap from 'gsap';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { BaseScene } from '../scenes/BaseScene.js';
import { createAuroraMaterial } from '../shaders/auroraShader.js';
import { createFrostWindowMaterial } from '../shaders/frostWindowShader.js';
import { createStarfieldMaterial } from '../shaders/starfieldShader.js';
import { Haptics } from '../ui/Haptics.js';
import { buildAnniversarySkyData } from '../utils/astronomy.js';
import { SpatialFrostGrid } from '../utils/advancedLogic.js';
import { normalizeNameForStars } from '../utils/constellationBuilder.js';
import { CurlWindField } from '../utils/gameAlgorithms.js';
import { clamp, damp } from '../utils/math.js';

const LEVEL_CONFIGS = {
  1: {
    label: 'Mức I · Sương Mỏng',
    starCount: 6,
    timeLimit: 48,
    refreezeRate: 0.048,
    windForce: 0.095,
    windInterval: 6.2,
    maxMistakes: 3
  },
  2: {
    label: 'Mức II · Gió Đông',
    starCount: 8,
    timeLimit: 45,
    refreezeRate: 0.072,
    windForce: 0.145,
    windInterval: 4.8,
    maxMistakes: 3
  },
  3: {
    label: 'Mức III · Băng Giá Cực Quang',
    starCount: 10,
    timeLimit: 42,
    refreezeRate: 0.096,
    windForce: 0.21,
    windInterval: 3.9,
    maxMistakes: 2
  }
};

function createNumberBadgeTexture(num) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 24, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 14, 30, 0.85)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#f5d285';
  ctx.stroke();

  ctx.fillStyle = '#fff1c9';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), size / 2, size / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FrostWindowGame extends BaseScene {
  constructor(context) {
    super(context);
    this.level = clamp(context.level || 1, 1, 3);
    this.cfg = LEVEL_CONFIGS[this.level];
    this.hud = context.hud;
    this.sfx = context.sfx;
    this.onCompleteResult = context.onCompleteResult;
    this.onBackHub = context.onBackHub;

    this.scene.background = new THREE.Color('#040814');

    this.paneW = 3.2;
    this.paneH = 4.5;
    this.texW = 160;
    this.texH = 224;
    this.maskData = new Uint8Array(this.texW * this.texH * 4);
    this.maskTexture = null;
    this.frostMat = null;
    this.frostPane = null;

    this.auroraMat = null;
    this.starMat = null;

    this.stars = [];
    this.nextStarIdx = 0;
    this.mistakes = 0;
    this.timeLeft = this.cfg.timeLimit;
    this.phase = 'tutorial'; // tutorial | playing | finale | ended

    this.pointerDown = false;
    this.brushUv = new THREE.Vector2(0.5, 0.5);
    this.cursorSpark = null;
    this.traceLine = null;
    this.tracePositions = [];

    // Crosswind state (Curl Noise 2D xoáy gió phi tuyến) + Lưới đóng băng bất đẳng hướng
    this.frostGrid = new SpatialFrostGrid(this.texW, this.texH, this.level);
    this.crackMeshes = [];
    this.elapsedPlay = 0;
    this.curlWind = new CurlWindField(this.level * 1.9);
    this.windDir = 1;
    this.windStrength = 0;
    this.windTimer = this.cfg.windInterval * 0.7;
    this.windDuration = 0;
    this.windWarningShown = false;

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  async init() {
    this._setupLights();
    this._buildBackdropSky();
    this._buildWindowFrame();
    this._buildFrostPane();
    this._buildConstellationNodes();

    const canvas = this.context.engine?.canvas;
    if (canvas) {
      canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      window.addEventListener('pointerup', this._onPointerUp, { passive: true });
      window.addEventListener('pointercancel', this._onPointerUp, { passive: true });
    }

    this._mountCustomHud();
    this.camera.position.set(0, 0.15, 6.9);
    this.camera.lookAt(0, 0.1, 0);
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight('#8cb8ff', '#161b2e', 0.8));
    const warm = new THREE.PointLight('#ffd084', 2.2, 12);
    warm.position.set(0, -1.5, 3.2);
    this.scene.add(warm);
  }

  _buildBackdropSky() {
    const dpr = this.context.engine ? this.context.engine.getPixelRatio() : 1;
    const sky = buildAnniversarySkyData(CONFIG.ANNIVERSARY_DATE, CONFIG.LOCATION, 65, 650);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sky.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sky.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sky.colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(sky.phases, 1));
    geo.setAttribute('aHero', new THREE.BufferAttribute(sky.heroes, 1));
    this.starMat = createStarfieldMaterial(dpr);
    this.scene.add(new THREE.Points(geo, this.starMat));

    this.auroraMat = createAuroraMaterial({ opacity: 0.78, phase: 1.2, quality: 1.0 });
    const auroraMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 14, 24, 8), this.auroraMat);
    auroraMesh.position.set(0, 3.2, -18);
    this.scene.add(auroraMesh);
  }

  _buildWindowFrame() {
    const timberMat = new THREE.MeshStandardMaterial({
      color: '#1b161b',
      roughness: 0.55,
      metalness: 0.25
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e6c27a',
      roughness: 0.28,
      metalness: 0.85
    });

    const frameGroup = new THREE.Group();
    const borderT = 0.2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(this.paneW + 0.44, borderT, 0.24), timberMat);
    top.position.set(0, this.paneH * 0.5 + borderT * 0.5, 0);
    const bottom = top.clone();
    bottom.position.y = -this.paneH * 0.5 - borderT * 0.5;
    const left = new THREE.Mesh(new THREE.BoxGeometry(borderT, this.paneH, 0.24), timberMat);
    left.position.set(-this.paneW * 0.5 - borderT * 0.5, 0, 0);
    const right = left.clone();
    right.position.x = this.paneW * 0.5 + borderT * 0.5;

    const sill = new THREE.Mesh(new THREE.BoxGeometry(this.paneW + 0.65, 0.12, 0.52), timberMat);
    sill.position.set(0, -this.paneH * 0.5 - borderT - 0.04, 0.12);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(this.paneW + 0.04, 0.04, 0.26), brassMat);
    trim.position.set(0, -this.paneH * 0.5, 0);

    frameGroup.add(top, bottom, left, right, sill, trim);
    this.scene.add(frameGroup);
  }

  _buildFrostPane() {
    this._resetFrostMask();
    this.maskTexture = new THREE.DataTexture(
      this.maskData,
      this.texW,
      this.texH,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.maskTexture.magFilter = THREE.LinearFilter;
    this.maskTexture.minFilter = THREE.LinearFilter;
    this.maskTexture.needsUpdate = true;

    this.frostMat = createFrostWindowMaterial(this.maskTexture);
    this.frostPane = new THREE.Mesh(new THREE.PlaneGeometry(this.paneW, this.paneH), this.frostMat);
    this.frostPane.position.set(0, 0, 0.02);
    this.frostPane.renderOrder = 5;
    this.scene.add(this.frostPane);

    // Điểm sáng đầu cọ khi vẽ trên kính
    this.cursorSpark = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ffe59c', transparent: true, opacity: 0.9 })
    );
    this.cursorSpark.position.set(0, 0, 0.08);
    this.cursorSpark.visible = false;
    this.scene.add(this.cursorSpark);
  }

  _resetFrostMask() {
    // Đổ sương dày đều (R = 248) + chuẩn bị hình khắc Trái tim & Tên ở kênh G
    const offscreen = document.createElement('canvas');
    offscreen.width = this.texW;
    offscreen.height = this.texH;
    const ctx = offscreen.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.texW, this.texH);

    // Vẽ trái tim bằng nét sương ở nửa trên
    ctx.save();
    ctx.translate(this.texW * 0.5, this.texH * 0.42);
    ctx.scale(1.0, 1.0);
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-48, -6, -42, -46, -18, -46);
    ctx.bezierCurveTo(-4, -46, 0, -30, 0, -24);
    ctx.bezierCurveTo(0, -30, 4, -46, 18, -46);
    ctx.bezierCurveTo(42, -46, 48, -6, 0, 26);
    ctx.closePath();
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 5;
    ctx.stroke();

    // Viết tên người thương bên dưới trái tim
    const displayName = normalizeNameForStars(CONFIG.NAME);
    ctx.font = 'italic 600 22px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, 0, 52);
    ctx.restore();

    const glyphPixels = ctx.getImageData(0, 0, this.texW, this.texH).data;

    for (let y = 0; y < this.texH; y += 1) {
      for (let x = 0; x < this.texW; x += 1) {
        const idx = (y * this.texW + x) * 4;
        // Lật Y cho DataTexture (bottom-to-top)
        const srcY = this.texH - 1 - y;
        const srcIdx = (srcY * this.texW + x) * 4;
        this.maskData[idx] = 248; // R: độ dày sương
        this.maskData[idx + 1] = glyphPixels[srcIdx]; // G: hình khắc kết màn
        this.maskData[idx + 2] = 0; // B: vệt ấm
        this.maskData[idx + 3] = 255;
      }
    }
  }

  _buildConstellationNodes() {
    // Tạo hình mẫu ngôi sao / trái tim cân đối trong UV [0.16..0.84]
    const n = this.cfg.starCount;
    const layouts = {
      6: [
        [0.5, 0.78], [0.24, 0.56], [0.3, 0.24],
        [0.7, 0.24], [0.76, 0.56], [0.5, 0.44]
      ],
      8: [
        [0.5, 0.68], [0.3, 0.8], [0.18, 0.62], [0.26, 0.36],
        [0.5, 0.18], [0.74, 0.36], [0.82, 0.62], [0.7, 0.8]
      ],
      10: [
        [0.5, 0.84], [0.38, 0.62], [0.18, 0.62], [0.32, 0.46],
        [0.22, 0.2], [0.5, 0.34], [0.78, 0.2], [0.68, 0.46],
        [0.82, 0.62], [0.62, 0.62]
      ]
    };

    const pts = layouts[n] || layouts[6];
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);

    for (let i = 0; i < pts.length; i += 1) {
      const [u, v] = pts[i];
      const wx = (u - 0.5) * this.paneW;
      const wy = (v - 0.5) * this.paneH;

      const mat = new THREE.MeshStandardMaterial({
        color: '#ffe5a3',
        emissive: '#ffb952',
        emissiveIntensity: 1.5,
        roughness: 0.2
      });
      const mesh = new THREE.Mesh(starGeo, mat);
      mesh.position.set(wx, wy, -0.18);
      this.scene.add(mesh);

      const badgeTex = createNumberBadgeTexture(i + 1);
      const badgeMat = new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const badge = new THREE.Sprite(badgeMat);
      badge.position.set(wx, wy + 0.2, -0.06);
      badge.scale.set(0.32, 0.32, 1);
      this.scene.add(badge);

      this.stars.push({
        index: i,
        u,
        v,
        wx,
        wy,
        mesh,
        mat,
        badge,
        badgeMat,
        badgeTex,
        connected: false
      });
    }

    // Đường nối chòm sao phát sáng
    const lineGeo = new THREE.BufferGeometry();
    const maxPts = new Float32Array(n * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(maxPts, 3));
    lineGeo.setDrawRange(0, 0);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#ffe18c',
      transparent: true,
      opacity: 0.92
    });
    this.traceLine = new THREE.Line(lineGeo, lineMat);
    this.traceLine.position.z = -0.08;
    this.scene.add(this.traceLine);

    // Tạo đường nứt băng di động 3D ở Mức II–III
    const crackGeo = new THREE.PlaneGeometry(0.18 * this.paneW, 0.045);
    for (let i = 0; i < this.frostGrid.cracks.length; i += 1) {
      const cMat = new THREE.MeshBasicMaterial({
        color: '#96e6ff',
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const cMesh = new THREE.Mesh(crackGeo, cMat);
      cMesh.position.z = 0.06;
      cMesh.renderOrder = 6;
      this.scene.add(cMesh);
      this.crackMeshes.push(cMesh);
    }
  }

  _mountCustomHud() {
    if (!this.hud) return;
    this.hud.setHeader({
      title: 'Cửa Sổ Sương Giá',
      levelLabel: this.cfg.label,
      metricLabel: `0/${this.stars.length} sao`
    });

    this.hud.setCustomSlotHtml(`
      <div class="frost-dock glass-panel">
        <div class="frost-stat">
          <span class="frost-stat-lbl">Thời gian</span>
          <span class="frost-stat-val" data-role="timer">${this.timeLeft}s</span>
        </div>
        <div class="wind-indicator" data-role="wind-pill">
          <span class="wind-arrow" data-role="wind-arrow">→</span>
          <span data-role="wind-text">Gió êm</span>
        </div>
        <div class="frost-stat" style="text-align:right;">
          <span class="frost-stat-lbl">Sai nhịp</span>
          <span class="frost-stat-val" data-role="mistakes">0 / ${this.cfg.maxMistakes}</span>
        </div>
      </div>
    `);
  }

  async enter() {
    if (this.context.engine) {
      this.context.engine.setFocusTarget(0.5, 0.42);
    }

    if (this.hud) {
      this.hud.showTutorial({
        badge: `TRÒ CHƠI I · ${this.cfg.label.toUpperCase()}`,
        title: 'Cửa Sổ Sương Giá',
        steps: [
          'Miết ngón tay lên mặt kính băng để lau sương mờ và tìm các vì sao ẩn.',
          `Nối liền các sao theo đúng thứ tự từ 1 đến ${this.stars.length} trước khi sương đóng băng trở lại.`,
          'Cẩn thận các đợt gió đông: gió sẽ làm lệch nét tay, hãy giữ tay ngược chiều mũi tên gió!'
        ],
        ctaLabel: 'Bắt đầu lau sương',
        onStart: () => {
          this.phase = 'playing';
        }
      });
    } else {
      this.phase = 'playing';
    }
  }

  _getFrostAtUv(u, v) {
    const ix = clamp(Math.floor(u * (this.texW - 1)), 0, this.texW - 1);
    const iy = clamp(Math.floor(v * (this.texH - 1)), 0, this.texH - 1);
    return this.maskData[(iy * this.texW + ix) * 4] / 255;
  }

  _paintFrostClear(u, v, radiusUv = 0.085) {
    const cx = Math.floor(u * this.texW);
    const cy = Math.floor(v * this.texH);
    const rx = Math.ceil(radiusUv * this.texW);
    const ry = Math.ceil(radiusUv * this.texH * (this.paneW / this.paneH));

    for (let dy = -ry; dy <= ry; dy += 1) {
      const py = cy + dy;
      if (py < 0 || py >= this.texH) continue;
      for (let dx = -rx; dx <= rx; dx += 1) {
        const px = cx + dx;
        if (px < 0 || px >= this.texW) continue;
        const dist = Math.hypot(dx / rx, dy / ry);
        if (dist > 1.0) continue;

        const falloff = Math.pow(1.0 - dist, 1.5);
        const idx = (py * this.texW + px) * 4;
        const nextFrost = Math.max(0, this.maskData[idx] - falloff * 185);
        this.maskData[idx] = nextFrost;
        this.maskData[idx + 2] = Math.min(255, this.maskData[idx + 2] + falloff * 145);
      }
    }
    this.maskTexture.needsUpdate = true;
  }

  _screenToPaneUv(clientX, clientY) {
    const canvas = this.context.engine?.canvas;
    if (!canvas || !this.frostPane) return null;
    const rect = canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.frostPane, false);
    if (hits.length === 0 || !hits[0].uv) return null;
    return hits[0].uv;
  }

  _onPointerDown(e) {
    if (this.phase !== 'playing') return;
    const uv = this._screenToPaneUv(e.clientX, e.clientY);
    if (!uv) return;
    this.pointerDown = true;
    this.brushUv.copy(uv);
    this._applyBrushAt(this.brushUv);
  }

  _onPointerMove(e) {
    if (!this.pointerDown || this.phase !== 'playing') return;
    const uv = this._screenToPaneUv(e.clientX, e.clientY);
    if (!uv) return;
    // Nội suy mượt từ vị trí cũ + giữ lại độ lệch gió đang tác động
    this.brushUv.x = clamp(uv.x + this.windDir * this.windStrength * 0.045, 0.02, 0.98);
    this.brushUv.y = clamp(uv.y, 0.02, 0.98);
    this._applyBrushAt(this.brushUv);
  }

  _onPointerUp() {
    this.pointerDown = false;
    if (this.cursorSpark) this.cursorSpark.visible = false;
  }

  _applyBrushAt(uv) {
    this._paintFrostClear(uv.x, uv.y, 0.09);
    if (this.sfx) this.sfx.playFrostWipe();

    if (this.cursorSpark) {
      this.cursorSpark.visible = true;
      this.cursorSpark.position.set(
        (uv.x - 0.5) * this.paneW,
        (uv.y - 0.5) * this.paneH,
        0.08
      );
    }

    // Kiểm tra va vào vết nứt sương sắc lạnh ở Mức II–III
    const crackCheck = this.frostGrid.checkCrackCollision(uv.x, uv.y);
    if (crackCheck.hit) {
      this.mistakes += 1;
      Haptics.blizzard();
      if (this.sfx) this.sfx.playError();
      if (this.hud) {
        this.hud.pulseScreenEdge('danger');
        this.hud.spawnCallout('VẾT NỨT BĂNG!', 'danger');
        this.hud.showToast('Chạm phải vết nứt băng sắc lạnh! Né vệt xanh nhé', true);
      }
      if (this.mistakes >= this.cfg.maxMistakes) {
        this._triggerLose('Ô kính rạn vỡ vì chạm quá nhiều vết nứt băng giá.');
        return;
      }
    }

    // Kiểm tra chạm ngôi sao
    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      if (s.connected) continue;
      const d = Math.hypot(uv.x - s.u, uv.y - s.v);
      if (d > 0.092) continue;

      const frost = this._getFrostAtUv(s.u, s.v);
      if (frost > 0.62) continue;

      if (i === this.nextStarIdx) {
        s.connected = true;
        s.mat.emissiveIntensity = 3.4;
        this.nextStarIdx += 1;
        this._updateTraceLine();

        const { combo, timeBonus } = this.frostGrid.registerStarConnect(this.elapsedPlay);
        if (timeBonus > 0) {
          this.timeLeft = Math.min(this.cfg.timeLimit + 10, this.timeLeft + timeBonus);
        }

        Haptics.lantern();
        if (this.sfx) this.sfx.playStarConnect(i);
        if (this.hud) {
          if (combo >= 2 && timeBonus > 0) {
            this.hud.spawnCallout(`CHUỖI ×${combo} · +${timeBonus.toFixed(1)} giây`, 'gold');
          } else {
            this.hud.spawnCallout(`SAO #${this.nextStarIdx}`, 'mint');
          }
          this.hud.setHeader({
            title: 'Cửa Sổ Sương Giá',
            levelLabel: this.cfg.label,
            metricLabel: `${this.nextStarIdx}/${this.stars.length} sao`
          });
        }

        if (this.nextStarIdx >= this.stars.length) {
          this._triggerFinaleWin();
        }
      } else if (i > this.nextStarIdx && !s.cooldown) {
        // Chạm nhầm thứ tự
        s.cooldown = true;
        this._schedule(() => {
          s.cooldown = false;
        }, 700);

        this.mistakes += 1;
        Haptics.medium();
        if (this.sfx) this.sfx.playError();
        if (this.hud) {
          this.hud.showToast(`Sai thứ tự! Cần nối sao số ${this.nextStarIdx + 1}`, true);
        }

        if (this.mistakes >= this.cfg.maxMistakes) {
          this._triggerLose('Kính đã rạn sương vì nối sai quá số lần cho phép.');
        }
      }
      break;
    }
  }

  _updateTraceLine() {
    if (!this.traceLine) return;
    const attr = this.traceLine.geometry.attributes.position;
    let count = 0;
    for (let i = 0; i < this.nextStarIdx; i += 1) {
      const s = this.stars[i];
      attr.setXYZ(i, s.wx, s.wy, 0);
      count += 1;
    }
    attr.needsUpdate = true;
    this.traceLine.geometry.setDrawRange(0, count);
  }

  _triggerFinaleWin() {
    this.phase = 'finale';
    this.pointerDown = false;
    if (this.cursorSpark) this.cursorSpark.visible = false;

    const timeRatio = this.timeLeft / this.cfg.timeLimit;
    const starsEarned =
      this.mistakes === 0 && timeRatio >= 0.36 ? 3 : this.mistakes <= 1 && timeRatio >= 0.16 ? 2 : 1;

    if (this.sfx) this.sfx.playVictory(starsEarned);
    Haptics.lantern();

    if (this.hud) {
      this.hud.setCustomSlotHtml(
        `<div class="frost-finale-banner glass-panel">✦ Trái tim &amp; tên ${CONFIG.NAME} khắc trên sương ✦</div>`
      );
    }

    gsap.to(this.frostMat.uniforms.uReveal, {
      value: 1.0,
      duration: 1.8,
      ease: 'power2.out'
    });

    this._schedule(() => {
      if (this.phase === 'ended') return;
      this.phase = 'ended';
      const score = Math.round(this.timeLeft * 100 + (this.cfg.maxMistakes - this.mistakes) * 250);
      if (typeof this.onCompleteResult === 'function') {
        this.onCompleteResult({
          won: true,
          stars: starsEarned,
          score,
          headline: 'Bức Tranh Sương Giá Rạng Rỡ',
          subtitle: `Em đã nối trọn chòm sao và khắc tên ${CONFIG.NAME} trên ô cửa kính đêm đông.`,
          stats: [
            { label: 'Thời gian còn', value: `${Math.ceil(this.timeLeft)}s` },
            { label: 'Số lần sai', value: `${this.mistakes}` }
          ]
        });
      }
    }, 2600);
  }

  _triggerLose(reason) {
    if (this.phase === 'ended' || this.phase === 'finale') return;
    this.phase = 'ended';
    this.pointerDown = false;
    if (this.sfx) this.sfx.playDefeat();

    if (typeof this.onCompleteResult === 'function') {
      this.onCompleteResult({
        won: false,
        stars: 0,
        score: 0,
        headline: 'Ô Kính Đã Đóng Băng',
        subtitle: reason,
        stats: [
          { label: 'Sao đã nối', value: `${this.nextStarIdx}/${this.stars.length}` },
          { label: 'Số lần sai', value: `${this.mistakes}` }
        ]
      });
    }
  }

  update(dt, elapsed) {
    if (this.starMat) this.starMat.uniforms.uTime.value = elapsed;
    if (this.auroraMat) this.auroraMat.uniforms.uTime.value = elapsed;
    if (this.frostMat) this.frostMat.uniforms.uTime.value = elapsed;

    // Xoay nhẹ các ngôi sao
    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      s.mesh.rotation.y = elapsed * 1.4 + i;
      const frost = this._getFrostAtUv(s.u, s.v);
      const badgeTarget = s.connected ? 0.95 : frost < 0.6 ? 0.92 : 0.0;
      s.badgeMat.opacity = damp(s.badgeMat.opacity, badgeTarget, 7.0, dt);
    }

    if (this.phase !== 'playing') return;

    this.elapsedPlay += dt;
    this.frostGrid.updateCracks(dt, elapsed);
    for (let i = 0; i < this.crackMeshes.length; i += 1) {
      const c = this.frostGrid.cracks[i];
      const cm = this.crackMeshes[i];
      cm.position.set((c.u - 0.5) * this.paneW, (c.v - 0.5) * this.paneH, 0.06);
      cm.rotation.z = c.angle;
      cm.material.opacity = c.warmedTimer > 0 ? 0.16 : 0.72 + Math.sin(elapsed * 6.0 + i) * 0.18;
    }

    // Đếm ngược thời gian
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this._triggerLose('Hơi ấm đã tan trước khi nối kịp chòm sao cuối cùng.');
      return;
    }

    // Sương đóng băng bất đẳng hướng (Cellular Automata + Khuếch tán nhiệt)
    const dirty = this.frostGrid.stepRegrowth(this.maskData, this.cfg.refreezeRate, dt, elapsed);
    if (dirty) this.maskTexture.needsUpdate = true;

    // Gió đông theo chu kỳ (có cảnh báo trước 1.2s + xoáy gió Curl Noise 2D)
    if (this.windDuration > 0) {
      this.windDuration -= dt;
      this.windStrength = damp(this.windStrength, this.cfg.windForce, 5.0, dt);
      if (this.pointerDown) {
        const eddy = this.curlWind.sample(this.brushUv.x, this.brushUv.y, elapsed);
        this.brushUv.x = clamp(
          this.brushUv.x + (this.windDir * 0.65 + eddy.vx * 0.55) * this.windStrength * dt,
          0.02,
          0.98
        );
        this.brushUv.y = clamp(this.brushUv.y + eddy.vy * this.windStrength * 0.38 * dt, 0.02, 0.98);
        this._applyBrushAt(this.brushUv);
      }
    } else {
      this.windStrength = damp(this.windStrength, 0, 4.0, dt);
      this.windTimer -= dt;
      if (this.windTimer <= 1.2 && !this.windWarningShown) {
        this.windWarningShown = true;
        this.windDir = Math.random() < 0.5 ? -1 : 1;
        if (this.hud) {
          this.hud.showToast(
            this.windDir > 0 ? 'Sắp có gió thổi sang PHẢI →' : 'Sắp có gió thổi sang TRÁI ←'
          );
        }
      }
      if (this.windTimer <= 0) {
        this.windDuration = 2.6;
        this.windTimer = this.cfg.windInterval;
        this.windWarningShown = false;
        if (this.sfx) this.sfx.playWindGust();
      }
    }

    if (this.frostMat) {
      this.frostMat.uniforms.uWindDir.value = this.windDir;
      this.frostMat.uniforms.uWindStrength.value = clamp(this.windStrength * 5.0, 0, 1);
    }

    // Cập nhật HUD
    if (this.hud) {
      const slot = this.hud.getCustomSlotElement();
      if (slot) {
        const timerEl = slot.querySelector('[data-role="timer"]');
        const mistEl = slot.querySelector('[data-role="mistakes"]');
        const arrowEl = slot.querySelector('[data-role="wind-arrow"]');
        const windTextEl = slot.querySelector('[data-role="wind-text"]');
        if (timerEl) timerEl.textContent = `${Math.ceil(this.timeLeft)}s`;
        if (mistEl) mistEl.textContent = `${this.mistakes} / ${this.cfg.maxMistakes}`;
        if (arrowEl) arrowEl.style.transform = this.windDir > 0 ? 'rotate(0deg)' : 'rotate(180deg)';
        if (windTextEl) {
          windTextEl.textContent =
            this.windDuration > 0 ? 'Gió giật!' : this.windWarningShown ? 'Sắp có gió' : 'Gió êm';
        }
      }
    }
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

    if (this.maskTexture) this.maskTexture.dispose();
    this.stars.forEach((s) => {
      if (s.badgeTex) s.badgeTex.dispose();
    });
    super.dispose();
  }
}

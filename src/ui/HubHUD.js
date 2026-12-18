import gsap from 'gsap';
import { CONFIG } from '../config.js';
import { getLanternGamePreview } from '../games/LockedPreviewScene.js';
import { normalizeNameForStars } from '../utils/constellationBuilder.js';
import { Haptics } from './Haptics.js';

function formatShortDate(isoDate) {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '24.12';
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return '24.12';
  }
}

export class HubHUD {
  constructor(
    root,
    {
      storage,
      audio,
      qualityManager,
      onToggleSky,
      onBlizzard,
      onSelectLantern,
      onPlayGame,
      onOpenFeature,
      onOpenMastery
    }
  ) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    this.qualityManager = qualityManager;
    this.onToggleSky = onToggleSky;
    this.onBlizzard = onBlizzard;
    this.onSelectLantern = onSelectLantern;
    this.onPlayGame = onPlayGame;
    this.onOpenFeature = onOpenFeature;
    this.onOpenMastery = onOpenMastery;

    this.el = null;
    this.skyInspect = false;
    this.activeLanternId = null;
    this.selectedLevel = 1;
    this.toastTimer = null;
    this.fpsInterval = null;
  }

  mount() {
    const dateLabel = formatShortDate(CONFIG.ANNIVERSARY_DATE);
    const nameStars = normalizeNameForStars(CONFIG.NAME);
    const totalStars = this.storage && this.storage.getTotalStars ? this.storage.getTotalStars() : 0;
    const starPct = Math.min(100, Math.round((totalStars / 18) * 100));
    const state = this.storage ? this.storage.getState() : {};
    const adventOpened = Array.isArray(state.openedAdventDays) ? state.openedAdventDays.length : 0;
    const quizSolved = Boolean(state.quizSolved);
    const isMuted = this.audio ? this.audio.isMuted() : false;

    this.el = document.createElement('div');
    this.el.className = 'hub-hud';
    this.el.innerHTML = `
      <header class="hud-top">
        <button
          type="button"
          class="celestial-badge glass-panel celestial-badge-btn"
          data-action="open-mastery"
          aria-label="Mở bảng hành trình kỷ niệm và huy hiệu"
        >
          <span class="celestial-badge-row">
            <span class="celestial-badge-title">Bầu Trời ${dateLabel} · <span class="star-total-pill">★ ${totalStars}/18</span></span>
            <span class="celestial-badge-cta">Hành trình ›</span>
          </span>
          <span class="celestial-badge-sub">Chòm sao ${nameStars} · ${CONFIG.LOCATION.label}</span>
          <span class="celestial-progress-track">
            <span class="celestial-progress-fill" style="width:${starPct}%;"></span>
          </span>
        </button>

        <div class="hud-top-actions">
          <button
            type="button"
            class="icon-btn glass-panel boss-hub-btn"
            data-action="open-boss"
            aria-label="Đối đầu Trùm cuối Bóng Đêm Giáng Sinh"
            title="Trùm cuối: Bóng Đêm Giáng Sinh"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2 9.5 8.5 3 9.2l5 4.4L6.5 20l5.5-3.4L17.5 20 16 13.6l5-4.4-6.5-.7Z"/>
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn glass-panel"
            data-action="toggle-sky"
            aria-label="Ngắm bầu trời sao kỷ niệm"
            title="Ngắm bầu trời sao"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z"/>
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn glass-panel"
            data-action="toggle-mute"
            aria-label="Bật hoặc tắt âm thanh"
            title="Âm thanh"
          >
            ${this._renderVolumeSvg(isMuted)}
          </button>
        </div>
      </header>

      <div class="quality-pill" data-role="quality-pill">60 khung/giây · Rất nét</div>
      <div class="toast-pill glass-panel" data-role="toast"></div>
      <div class="moon-charge-pill glass-panel" data-role="moon-charge">✦ Đang lắng nghe mặt trăng...</div>

      <footer class="hud-bottom">
        <div class="sky-banner glass-panel" data-role="sky-banner">
          <span>✦ Đang ngắm bầu trời đêm ${dateLabel} &amp; chòm sao ${nameStars}</span>
        </div>

        <nav class="lantern-dock glass-panel" aria-label="5 chiếc đèn lồng kỷ niệm">
          <div class="lantern-pearls" data-role="pearls">
            ${CONFIG.LANTERNS.map(
              (l) => `
                <button
                  type="button"
                  class="lantern-pearl-btn"
                  data-lantern-id="${l.id}"
                  aria-label="Đèn lồng ${l.roman}: ${l.title}"
                >
                  <span class="lantern-orb">${l.roman}</span>
                  <span class="lantern-pearl-lock" data-role="lock-label">Khóa</span>
                </button>
              `
            ).join('')}
          </div>

          <span class="dock-divider" aria-hidden="true"></span>

          <button
            type="button"
            class="icon-btn"
            data-action="open-keepsakes"
            aria-label="Mở hộp quà kỷ niệm và lịch đếm ngược"
            title="Quà tặng & Lịch Đếm Ngược"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="20 12 20 22 4 22 4 12"/>
              <rect x="2" y="7" width="20" height="5"/>
              <line x1="12" y1="22" x2="12" y2="7"/>
              <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/>
              <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn"
            data-action="blizzard"
            aria-label="Tạo cơn bão tuyết"
            title="Gọi bão tuyết"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="12" y1="2" x2="12" y2="22"/>
              <line x1="3.34" y1="7" x2="20.66" y2="17"/>
              <line x1="20.66" y1="7" x2="3.34" y2="17"/>
              <path d="M9 4.5 12 7l3-2.5"/>
              <path d="M9 19.5 12 17l3 2.5"/>
            </svg>
          </button>
        </nav>

        <p class="hud-hint" data-role="hint">
          Chạm đèn lồng · Mở Hộp Quà 🎁 · Giữ 5 giây lên mặt trăng để tìm bí mật
        </p>
      </footer>

      <div class="drawer-backdrop" data-role="backdrop"></div>
      <aside class="lantern-drawer glass-panel" data-role="drawer" aria-hidden="true">
        <div class="drawer-handle"></div>
        <div class="drawer-head">
          <div>
            <p class="drawer-kicker" data-role="drawer-kicker">ĐÈN LỒNG I</p>
            <h2 class="drawer-title" data-role="drawer-title">Khúc Nhạc Đêm Đông</h2>
            <p class="drawer-location" data-role="drawer-location">Bờ hồ băng</p>
          </div>
          <button
            type="button"
            class="icon-btn glass-panel"
            data-action="close-drawer"
            aria-label="Đóng thẻ đèn lồng"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="drawer-lock-chip" data-role="drawer-lock-chip">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          <span>Chưa mở khóa · Sắp ra mắt</span>
        </div>

        <p class="drawer-teaser" data-role="drawer-teaser"></p>

        <div class="drawer-level-section" data-role="drawer-levels" style="display:none;">
          <span class="drawer-section-label">Chọn mức độ thử thách</span>
          <div class="level-grid" data-role="level-grid"></div>
          <button type="button" class="btn-gold drawer-play-btn" data-action="play-game">
            Bắt đầu thử thách
          </button>
        </div>

        <div class="drawer-footer">
          <span class="drawer-status-note" data-role="drawer-note">0 / 5 đèn lồng đã mở khóa</span>
          <button type="button" class="btn-ghost" data-action="close-drawer">Đóng lại</button>
        </div>
      </aside>

      <aside class="keepsakes-sheet glass-panel" data-role="keepsakes-sheet" aria-hidden="true">
        <div class="drawer-handle"></div>
        <div class="drawer-head">
          <div>
            <p class="drawer-kicker">GÓC KỶ NIỆM CỦA HAI TA</p>
            <h2 class="drawer-title" style="font-size:1.38rem;">Quà Tặng Giáng Sinh</h2>
          </div>
          <button type="button" class="icon-btn glass-panel" data-action="close-keepsakes" aria-label="Đóng góc kỷ niệm">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="keepsake-grid">
          <button type="button" class="keepsake-tile" data-feature="advent">
            <span class="keepsake-micro-tag ${adventOpened > 0 ? 'is-complete' : ''}">${adventOpened}/24 ô</span>
            <span class="keepsake-tile-title">Lịch Đếm Ngược 24 Ngày</span>
            <span class="keepsake-tile-sub">Mở quà theo ngày thật &amp; đếm ngược 24/12</span>
          </button>
          <button type="button" class="keepsake-tile" data-feature="tree">
            <span class="keepsake-micro-tag">${CONFIG.PHOTOS.length} ảnh 3D</span>
            <span class="keepsake-tile-title">Cây Thông Ảnh 3D</span>
            <span class="keepsake-tile-sub">Chạm quả châu phóng to ảnh kỷ niệm</span>
          </button>
          <button type="button" class="keepsake-tile" data-feature="card">
            <span class="keepsake-micro-tag">Thiệp nổi 3D</span>
            <span class="keepsake-tile-title">Thiệp Sách Nổi 3D</span>
            <span class="keepsake-tile-sub">Chữ viết tay &amp; lưu thiệp thành ảnh</span>
          </button>
          <button type="button" class="keepsake-tile" data-feature="voice">
            <span class="keepsake-micro-tag">Sóng cực quang</span>
            <span class="keepsake-tile-title">Hộp Quà Giọng Nói</span>
            <span class="keepsake-tile-sub">Giữ tay mở quà, sóng âm cực quang</span>
          </button>
          <button type="button" class="keepsake-tile" data-feature="quiz">
            <span class="keepsake-micro-tag ${quizSolved ? 'is-complete' : ''}">${quizSolved ? 'Đã mở bí mật' : '3 câu hỏi'}</span>
            <span class="keepsake-tile-title">Câu Đố Tình Yêu</span>
            <span class="keepsake-tile-sub">Trả lời 3 câu hỏi mở quà bí mật</span>
          </button>
          <button type="button" class="keepsake-tile" data-feature="mastery">
            <span class="keepsake-micro-tag is-complete">★ ${totalStars}/18</span>
            <span class="keepsake-tile-title">Hành Trình &amp; Huy Hiệu</span>
            <span class="keepsake-tile-sub">Xem xếp hạng, huy hiệu &amp; tiến độ sao</span>
          </button>
          <button type="button" class="keepsake-tile" data-feature="finale" style="grid-column:span 2;">
            <span class="keepsake-micro-tag">✦ Màn kết</span>
            <span class="keepsake-tile-title">Màn Kết Bầu Trời Của Hai Ta</span>
            <span class="keepsake-tile-sub">Trái tim hóa chòm sao bay lên bầu trời kỷ niệm</span>
          </button>
        </div>

        <div class="reduced-fx-row">
          <span>Tắt / giảm hiệu ứng (mượt pin)</span>
          <button
            type="button"
            class="switch-pill ${this.qualityManager?.isReducedEffects() ? 'is-on' : ''}"
            data-action="toggle-reduced-fx"
          >
            ${this.qualityManager?.isReducedEffects() ? 'Bật' : 'Tắt'}
          </button>
        </div>
      </aside>
    `;

    this.root.appendChild(this.el);

    this.skyBtn = this.el.querySelector('[data-action="toggle-sky"]');
    this.bossBtn = this.el.querySelector('[data-action="open-boss"]');
    this.muteBtn = this.el.querySelector('[data-action="toggle-mute"]');
    this.blizzardBtn = this.el.querySelector('[data-action="blizzard"]');
    this.qualityPill = this.el.querySelector('[data-role="quality-pill"]');
    this.toastEl = this.el.querySelector('[data-role="toast"]');
    this.skyBanner = this.el.querySelector('[data-role="sky-banner"]');
    this.backdrop = this.el.querySelector('[data-role="backdrop"]');
    this.drawer = this.el.querySelector('[data-role="drawer"]');
    this.keepsakesSheet = this.el.querySelector('[data-role="keepsakes-sheet"]');
    this.moonChargeEl = this.el.querySelector('[data-role="moon-charge"]');

    const masteryBtn = this.el.querySelector('[data-action="open-mastery"]');
    if (masteryBtn) {
      masteryBtn.addEventListener('click', () => {
        Haptics.light();
        if (this.audio) this.audio.playTap();
        if (typeof this.onOpenMastery === 'function') this.onOpenMastery();
      });
    }

    const keepsakesBtn = this.el.querySelector('[data-action="open-keepsakes"]');
    if (keepsakesBtn) {
      keepsakesBtn.addEventListener('click', () => {
        Haptics.light();
        if (this.audio) this.audio.playTap();
        this.openKeepsakesSheet();
      });
    }

    const closeKeepsakesBtn = this.el.querySelector('[data-action="close-keepsakes"]');
    if (closeKeepsakesBtn) {
      closeKeepsakesBtn.addEventListener('click', () => {
        Haptics.light();
        this.closeKeepsakesSheet();
      });
    }

    this.el.querySelectorAll('[data-feature]').forEach((tile) => {
      tile.addEventListener('click', () => {
        const feat = tile.getAttribute('data-feature');
        Haptics.medium();
        if (this.audio) this.audio.playTap();
        this.closeKeepsakesSheet();
        if (typeof this.onOpenFeature === 'function') {
          this.onOpenFeature(feat);
        }
      });
    });

    const reducedBtn = this.el.querySelector('[data-action="toggle-reduced-fx"]');
    if (reducedBtn && this.qualityManager) {
      reducedBtn.addEventListener('click', () => {
        Haptics.light();
        const next = !this.qualityManager.isReducedEffects();
        this.qualityManager.setReducedEffects(next);
        if (this.storage && typeof this.storage.setReducedEffects === 'function') {
          this.storage.setReducedEffects(next);
        }
        reducedBtn.classList.toggle('is-on', next);
        reducedBtn.textContent = next ? 'Bật' : 'Tắt';
        this._updateQualityLabel();
        this.showToast(next ? 'Đã bật chế độ giảm hiệu ứng' : 'Đã khôi phục hiệu ứng đầy đủ');
      });
    }

    if (this.bossBtn) {
      this.bossBtn.addEventListener('click', () => {
        Haptics.medium();
        if (this.audio) this.audio.playTap();
        this.openLanternDrawer('final_boss');
      });
    }

    this.skyBtn.addEventListener('click', () => {
      Haptics.light();
      if (this.audio) this.audio.playTap();
      this.skyInspect = !this.skyInspect;
      this.skyBtn.classList.toggle('is-active', this.skyInspect);
      this.skyBanner.classList.toggle('is-visible', this.skyInspect);
      if (this.skyInspect) {
        this.closeLanternDrawer();
      }
      if (typeof this.onToggleSky === 'function') {
        this.onToggleSky(this.skyInspect);
      }
    });

    this.muteBtn.addEventListener('click', () => {
      Haptics.light();
      if (!this.audio) return;
      const muted = this.audio.toggleMute();
      this.muteBtn.innerHTML = this._renderVolumeSvg(muted);
      this.showToast(muted ? 'Đã tắt âm thanh' : 'Đã bật âm thanh mùa đông');
    });

    this.blizzardBtn.addEventListener('click', () => {
      Haptics.blizzard();
      if (typeof this.onBlizzard === 'function') {
        this.onBlizzard(false);
      }
    });

    this.el.querySelectorAll('.lantern-pearl-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-lantern-id');
        if (this.skyInspect) {
          this.skyInspect = false;
          this.skyBtn.classList.remove('is-active');
          this.skyBanner.classList.remove('is-visible');
          if (typeof this.onToggleSky === 'function') this.onToggleSky(false);
        }
        if (typeof this.onSelectLantern === 'function') {
          this.onSelectLantern(id);
        }
      });
    });

    this.backdrop.addEventListener('click', () => {
      this.closeLanternDrawer();
      this.closeKeepsakesSheet();
    });
    this.el.querySelectorAll('[data-action="close-drawer"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Haptics.light();
        this.closeLanternDrawer();
      });
    });

    const playBtn = this.el.querySelector('[data-action="play-game"]');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (!this.activeLanternId) return;
        Haptics.medium();
        if (this.audio) this.audio.playTap();
        const targetId = this.activeLanternId;
        const level = this.selectedLevel || 1;
        if (typeof this.onPlayGame === 'function') {
          this.onPlayGame(targetId, level);
        }
      });
    }

    this.refreshDockStates();
    this._updateQualityLabel();
    this.fpsInterval = window.setInterval(() => this._updateQualityLabel(), 1400);

    gsap.fromTo(
      this.el,
      { opacity: 0 },
      { opacity: 1, duration: 0.9, ease: 'power2.out' }
    );
  }

  _renderVolumeSvg(muted) {
    if (muted) {
      return `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <line x1="23" y1="9" x2="17" y2="15"/>
          <line x1="17" y1="9" x2="23" y2="15"/>
        </svg>
      `;
    }
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
      </svg>
    `;
  }

  _updateQualityLabel() {
    if (!this.qualityPill || !this.qualityManager) return;
    const fps = this.qualityManager.getFps();
    const label = this.qualityManager.getSettings().label;
    this.qualityPill.textContent = `${fps} khung/giây · ${label}`;
  }

  refreshDockStates() {
    if (!this.el || !this.storage) return;
    this.el.querySelectorAll('.lantern-pearl-btn').forEach((btn) => {
      const id = btn.getAttribute('data-lantern-id');
      const preview = getLanternGamePreview(id, this.storage);
      const visited = this.storage.isLanternVisited(id);
      const unlocked = preview ? preview.playable || this.storage.isLanternUnlocked(id) : false;
      const progress = preview && this.storage.getGameProgress ? this.storage.getGameProgress(preview.id) : { bestStars: 0 };

      btn.classList.toggle('is-visited', visited || (progress.bestStars || 0) > 0);
      btn.classList.toggle('is-selected', id === this.activeLanternId);
      const lockLabel = btn.querySelector('[data-role="lock-label"]');
      if (lockLabel) {
        if (progress.bestStars > 0) {
          lockLabel.textContent = `${progress.bestStars}★`;
        } else {
          lockLabel.textContent = unlocked ? 'Mở' : visited ? 'Đã xem' : 'Khóa';
        }
      }
    });
  }

  openLanternDrawer(lanternId) {
    const preview = getLanternGamePreview(lanternId, this.storage);
    if (!preview || !this.drawer) return;

    this.activeLanternId = lanternId;
    this.refreshDockStates();

    this.el.querySelector('[data-role="drawer-kicker"]').textContent =
      preview.id === 'final_boss'
        ? `TRÙM CUỐI · ${preview.subtitle.toUpperCase()}`
        : `ĐÈN LỒNG ${preview.roman} · ${preview.subtitle.toUpperCase()}`;
    this.el.querySelector('[data-role="drawer-title"]').textContent = preview.title;
    this.el.querySelector('[data-role="drawer-location"]').textContent = preview.locationLabel;
    this.el.querySelector('[data-role="drawer-teaser"]').textContent = preview.teaser;

    const lockChip = this.el.querySelector('[data-role="drawer-lock-chip"]');
    const levelSection = this.el.querySelector('[data-role="drawer-levels"]');
    const levelGrid = this.el.querySelector('[data-role="level-grid"]');

    if (preview.playable && preview.levels && preview.levels.length > 0) {
      if (lockChip) lockChip.style.display = 'none';
      if (levelSection) levelSection.style.display = 'flex';

      const prog = this.storage?.getGameProgress ? this.storage.getGameProgress(preview.id) : { levels: {} };
      this.selectedLevel = 1;
      for (let i = 1; i <= 3; i += 1) {
        if ((prog.levels?.[String(i)]?.stars || 0) > 0 && i < 3) {
          this.selectedLevel = i + 1;
        }
      }

      if (levelGrid) {
        levelGrid.innerHTML = preview.levels
          .map((lv) => {
            const lvData = prog.levels?.[String(lv.level)] || {};
            const stars = lvData.stars || 0;
            const bestScore = lvData.score || 0;
            const rankTag = lvData.rank ? `${lvData.rank} · ` : '';
            const starsHtml = [1, 2, 3]
              .map((n) => `<span class="${n <= stars ? 'is-earned' : ''}">★</span>`)
              .join('');
            return `
              <button
                type="button"
                class="level-pill ${lv.level === this.selectedLevel ? 'is-selected' : ''}"
                data-level="${lv.level}"
              >
                <span class="level-pill-title">${lv.label}</span>
                <span class="level-pill-sub">${lv.sub}</span>
                <span class="level-pill-stars">${starsHtml}</span>
                ${bestScore > 0 ? `<span class="level-pill-meta">${rankTag}${bestScore}đ</span>` : ''}
              </button>
            `;
          })
          .join('');

        levelGrid.querySelectorAll('.level-pill').forEach((pill) => {
          pill.addEventListener('click', () => {
            Haptics.light();
            if (this.audio) this.audio.playTap();
            this.selectedLevel = Number(pill.getAttribute('data-level')) || 1;
            levelGrid.querySelectorAll('.level-pill').forEach((p) => {
              p.classList.toggle('is-selected', p === pill);
            });
          });
        });
      }
    } else {
      if (lockChip) lockChip.style.display = 'inline-flex';
      if (levelSection) levelSection.style.display = 'none';
    }

    const summary = this.storage ? this.storage.getProgressSummary() : { unlockedCount: 5, totalLanterns: 5, completedCount: 0 };
    this.el.querySelector('[data-role="drawer-note"]').textContent =
      `${summary.unlockedCount} / ${summary.totalLanterns} trò chơi đã mở khóa · Hoàn thành ${summary.completedCount}/5`;

    this.backdrop.classList.add('is-open');
    this.drawer.setAttribute('aria-hidden', 'false');

    gsap.to(this.drawer, {
      y: 0,
      duration: 0.42,
      ease: 'power3.out'
    });
  }

  closeLanternDrawer() {
    if (!this.drawer) return;
    this.activeLanternId = null;
    this.refreshDockStates();
    this.backdrop.classList.remove('is-open');
    this.drawer.setAttribute('aria-hidden', 'true');

    gsap.to(this.drawer, {
      y: '105%',
      duration: 0.32,
      ease: 'power2.in'
    });

    if (typeof this.onSelectLantern === 'function') {
      this.onSelectLantern(null, true);
    }
  }

  openKeepsakesSheet() {
    if (!this.keepsakesSheet) return;
    this.closeLanternDrawer();
    this.backdrop.classList.add('is-open');
    this.keepsakesSheet.setAttribute('aria-hidden', 'false');
    gsap.to(this.keepsakesSheet, { y: 0, duration: 0.4, ease: 'power3.out' });
  }

  closeKeepsakesSheet() {
    if (!this.keepsakesSheet) return;
    this.backdrop.classList.remove('is-open');
    this.keepsakesSheet.setAttribute('aria-hidden', 'true');
    gsap.to(this.keepsakesSheet, { y: '105%', duration: 0.3, ease: 'power2.in' });
  }

  setMoonCharge(progress) {
    if (!this.moonChargeEl) return;
    if (progress <= 0.02) {
      this.moonChargeEl.classList.remove('is-visible');
      return;
    }
    this.moonChargeEl.classList.add('is-visible');
    const secLeft = Math.max(0, Math.ceil((1 - progress) * 5));
    this.moonChargeEl.textContent = `✦ Đang chạm vào mặt trăng... (${secLeft} giây)`;
  }

  showMoonSecretModal() {
    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="game-modal-card glass-panel">
        <span class="tutorial-badge">${CONFIG.MOON_EASTER_EGG.badge}</span>
        <h2 class="tutorial-title gold-text">${CONFIG.MOON_EASTER_EGG.title}</h2>
        <p class="drawer-teaser" style="text-align:center;">${CONFIG.MOON_EASTER_EGG.message}</p>
        <button type="button" class="btn-gold" data-action="close-moon">Cất giữ bí mật</button>
      </div>
    `;
    this.root.appendChild(backdrop);
    backdrop.querySelector('[data-action="close-moon"]').addEventListener('click', () => {
      Haptics.light();
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    });
  }

  showToast(message) {
    if (!this.toastEl) return;
    if (this.toastTimer) window.clearTimeout(this.toastTimer);

    this.toastEl.textContent = message;
    gsap.killTweensOf(this.toastEl);
    gsap.fromTo(
      this.toastEl,
      { opacity: 0, y: -12 },
      { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
    );

    this.toastTimer = window.setTimeout(() => {
      gsap.to(this.toastEl, {
        opacity: 0,
        y: -10,
        duration: 0.4,
        ease: 'power2.in'
      });
    }, 2600);
  }

  unmount() {
    if (this.fpsInterval) {
      window.clearInterval(this.fpsInterval);
      this.fpsInterval = null;
    }
    if (this.toastTimer) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
  }
}

import gsap from 'gsap';
import { CONFIG } from '../config.js';
import { Haptics } from './Haptics.js';

export class AdventModal {
  constructor(root, { storage, audio, onOpenCard, onOpenTree, onLaunchGame, onClose }) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    this.onOpenCard = onOpenCard;
    this.onOpenTree = onOpenTree;
    this.onLaunchGame = onLaunchGame;
    this.onClose = onClose;

    this.el = null;
    this.timerId = null;
    this.previewMode = Boolean(storage?.getState().adventPreviewMode);
  }

  _getMaxUnlockedDay() {
    if (this.previewMode) return 24;
    const now = new Date();
    if (now.getMonth() === 11) {
      return Math.min(24, now.getDate());
    }
    return 0;
  }

  _getCountdownText() {
    const now = new Date();
    const year = now.getMonth() === 11 && now.getDate() > 24 ? now.getFullYear() + 1 : now.getFullYear();
    const target = new Date(year, 11, 24, 0, 0, 0);
    const diff = target.getTime() - now.getTime();

    if (now.getMonth() === 11 && now.getDate() >= 24) {
      return '✦ ĐÊM 24/12 ĐÃ ĐIỂM · THIỆP LỚN ĐÃ MỞ ✦';
    }
    const sec = Math.max(0, Math.floor(diff / 1000));
    const days = Math.floor(sec / 86400);
    const hrs = Math.floor((sec % 86400) / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return `${days} ngày · ${pad(hrs)}:${pad(mins)}:${pad(s)}`;
  }

  open() {
    this.close(false);

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="advent-modal glass-panel">
        <div class="drawer-head">
          <div>
            <p class="drawer-kicker">MÙA ĐÔNG CỦA HAI TA</p>
            <h2 class="drawer-title" style="font-size:1.4rem;">Lịch Đếm Ngược 24 Ngày</h2>
          </div>
          <button type="button" class="icon-btn glass-panel" data-action="close-advent" aria-label="Đóng lịch đếm ngược">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="advent-countdown">
          <div class="advent-countdown-lbl">Đếm ngược tới đêm 24/12</div>
          <div class="advent-countdown-val" data-role="countdown"></div>
        </div>

        <div class="reduced-fx-row">
          <span>Chế độ xem trước: Mở thử toàn bộ 24 ngày</span>
          <button type="button" class="switch-pill ${this.previewMode ? 'is-on' : ''}" data-action="toggle-preview">
            ${this.previewMode ? 'Đang bật' : 'Mở thử'}
          </button>
        </div>

        <div class="advent-grid" data-role="day-grid"></div>
        <div class="advent-detail-card" data-role="day-detail" style="display:none;"></div>
      </div>
    `;

    this.root.appendChild(backdrop);
    this.el = backdrop;

    const modalCard = backdrop.querySelector('.advent-modal');
    gsap.fromTo(modalCard, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: 'power3.out' });

    backdrop.querySelector('[data-action="close-advent"]').addEventListener('click', () => {
      Haptics.light();
      this.close(true);
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close(true);
    });

    const previewBtn = backdrop.querySelector('[data-action="toggle-preview"]');
    previewBtn.addEventListener('click', () => {
      Haptics.light();
      if (this.audio) this.audio.playTap();
      this.previewMode = !this.previewMode;
      if (this.storage) this.storage.setAdventPreviewMode(this.previewMode);
      previewBtn.classList.toggle('is-on', this.previewMode);
      previewBtn.textContent = this.previewMode ? 'Đang bật' : 'Mở thử';
      this._renderGrid();
    });

    this._updateCountdown();
    this.timerId = window.setInterval(() => this._updateCountdown(), 1000);
    this._renderGrid();
  }

  _updateCountdown() {
    if (!this.el) return;
    const el = this.el.querySelector('[data-role="countdown"]');
    if (el) el.textContent = this._getCountdownText();
  }

  _renderGrid() {
    if (!this.el) return;
    const grid = this.el.querySelector('[data-role="day-grid"]');
    const maxDay = this._getMaxUnlockedDay();

    grid.innerHTML = CONFIG.ADVENT_GIFTS.map((gift) => {
      const unlocked = gift.day <= maxDay;
      const opened = this.storage ? this.storage.isAdventDayOpened(gift.day) : false;
      const isGrand = gift.day === 24;
      const tag = isGrand
        ? unlocked
          ? 'Thiệp 3D'
          : 'Đêm 24/12'
        : unlocked
          ? opened
            ? 'Đã mở'
            : gift.type === 'photo'
              ? 'Ảnh'
              : gift.type === 'challenge'
                ? 'Thử thách'
                : 'Lời nhắn'
          : 'Khóa';

      return `
        <button
          type="button"
          class="advent-day-btn ${unlocked ? 'is-unlocked' : ''} ${opened ? 'is-opened' : ''} ${isGrand ? 'is-grand' : ''}"
          data-day="${gift.day}"
        >
          <span class="advent-day-num">${isGrand ? '✦ 24' : gift.day}</span>
          <span class="advent-day-tag">${tag}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.advent-day-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const day = Number(btn.getAttribute('data-day'));
        this._handleDayTap(day);
      });
    });
  }

  _handleDayTap(day) {
    const maxDay = this._getMaxUnlockedDay();
    const gift = CONFIG.ADVENT_GIFTS.find((g) => g.day === day);
    if (!gift) return;

    const detail = this.el.querySelector('[data-role="day-detail"]');
    if (day > maxDay) {
      Haptics.light();
      detail.style.display = 'flex';
      detail.innerHTML = `
        <strong style="color:var(--gold-light);font-family:var(--font-serif);font-size:1.05rem;">Ngày ${day} tháng 12 chưa tới</strong>
        <p style="font-size:0.82rem;color:var(--text-muted);line-height:1.45;">
          Hãy chờ đến đúng ngày ${day}/12 (hoặc bật nút <strong>"Mở thử"</strong> phía trên để xem trước).
        </p>
      `;
      return;
    }

    Haptics.lantern();
    if (this.audio) this.audio.playLanternChime(day % 5);
    if (this.storage) this.storage.markAdventDayOpened(day);
    this._renderGrid();

    if (gift.type === 'grand_card') {
      this.close(false);
      if (typeof this.onOpenCard === 'function') this.onOpenCard();
      return;
    }

    let actionHtml = '';
    if (gift.type === 'photo') {
      actionHtml = '<button type="button" class="btn-gold" data-action="go-tree">Ngắm Cây Thông Ảnh 3D</button>';
    } else if (gift.type === 'challenge' && gift.gameLanternId) {
      actionHtml = '<button type="button" class="btn-gold" data-action="go-game">Vào Thử Thách Hôm Nay</button>';
    }

    detail.style.display = 'flex';
    detail.innerHTML = `
      <strong style="color:var(--gold-light);font-family:var(--font-serif);font-size:1.14rem;">${gift.title}</strong>
      <p style="font-family:var(--font-serif);font-size:1.02rem;line-height:1.5;color:var(--text-primary);">${gift.content}</p>
      ${actionHtml}
    `;

    const treeBtn = detail.querySelector('[data-action="go-tree"]');
    if (treeBtn) {
      treeBtn.addEventListener('click', () => {
        this.close(false);
        if (typeof this.onOpenTree === 'function') this.onOpenTree();
      });
    }

    const gameBtn = detail.querySelector('[data-action="go-game"]');
    if (gameBtn) {
      gameBtn.addEventListener('click', () => {
        this.close(false);
        if (typeof this.onLaunchGame === 'function') this.onLaunchGame(gift.gameLanternId);
      });
    }
  }

  close(notify = true) {
    if (this.timerId) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
    if (notify && typeof this.onClose === 'function') this.onClose();
  }
}

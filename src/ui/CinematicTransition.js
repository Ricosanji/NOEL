import gsap from 'gsap';

const ROUTE_CHAPTERS = {
  hub: { kicker: 'BẦU TRỜI CỦA HAI TA', title: 'Quả Cầu Tuyết', sub: 'Ngôi làng đêm cực quang' },
  'game:frost_window': { kicker: 'CHƯƠNG I · ĐÈN LỒNG I', title: 'Cửa Sổ Sương Giá', sub: 'Lau sương tìm chòm sao ẩn' },
  'game:aurora_candle': { kicker: 'CHƯƠNG II · ĐÈN LỒNG II', title: 'Thổi Nến Cực Quang', sub: 'Dẫn ngọn lửa vượt gió bão' },
  'game:aurora_ski': { kicker: 'CHƯƠNG III · ĐÈN LỒNG III', title: 'Trượt Tuyết Cực Quang', sub: 'Đua nhịp điệu & thoát tuyết lở' },
  'game:sync_touch': { kicker: 'CHƯƠNG IV · ĐÈN LỒNG IV', title: 'Chạm Cùng Lúc', sub: 'Đồng nhịp hai trái tim trong 300ms' },
  'game:crystal_rhythm': { kicker: 'CHƯƠNG V · ĐÈN LỒNG V', title: 'Pha Lê Giai Điệu', sub: 'Hòa tấu khúc Giáng Sinh' },
  'game:final_boss': { kicker: 'CHƯƠNG CUỐI · BOSS', title: 'Bóng Đêm Giáng Sinh', sub: 'Đánh thức pháo hoa cực quang' },
  'feature:tree': { kicker: 'GÓC KỶ NIỆM', title: 'Cây Thông Ảnh 3D', sub: 'Những quả châu lưu giữ ánh sáng' },
  'feature:card': { kicker: 'ĐÊM 24 THÁNG 12', title: 'Thiệp Sách Pop-Up', sub: 'Nét chữ viết tay gửi người thương' },
  'feature:voice': { kicker: 'MÓN QUÀ ÂM THANH', title: 'Hộp Quà Giọng Nói', sub: 'Sóng âm hình dải cực quang' },
  'feature:finale': { kicker: 'HỒI KẾT', title: 'Bầu Trời Của Hai Ta', sub: 'Trái tim hóa thành chòm sao' }
};

/**
 * Điều phối hiệu ứng chuyển cảnh điện ảnh: Thanh letterbox anamorphic,
 * màn sương cực quang kèm tiêu đề chương (chapter card) và vệt sáng anamorphic.
 */
export class CinematicTransition {
  constructor({ qualityManager, cinemaSfx } = {}) {
    this.qualityManager = qualityManager;
    this.cinemaSfx = cinemaSfx;

    this.rootEl = null;
    this.barTop = null;
    this.barBottom = null;
    this.veil = null;
    this.card = null;
    this.flare = null;
    this.kickerEl = null;
    this.titleEl = null;
    this.subEl = null;
  }

  mount() {
    if (this.rootEl) return;
    const el = document.createElement('div');
    el.id = 'cinema-layer';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="cinema-bar cinema-bar-top"></div>
      <div class="cinema-veil">
        <div class="cinema-chapter-card">
          <span class="cinema-chapter-star">✦</span>
          <span class="cinema-chapter-kicker"></span>
          <h2 class="cinema-chapter-title"></h2>
          <span class="cinema-chapter-rule"></span>
          <p class="cinema-chapter-sub"></p>
        </div>
      </div>
      <div class="cinema-flare"></div>
      <div class="cinema-bar cinema-bar-bottom"></div>
    `;
    document.body.appendChild(el);

    this.rootEl = el;
    this.barTop = el.querySelector('.cinema-bar-top');
    this.barBottom = el.querySelector('.cinema-bar-bottom');
    this.veil = el.querySelector('.cinema-veil');
    this.card = el.querySelector('.cinema-chapter-card');
    this.flare = el.querySelector('.cinema-flare');
    this.kickerEl = el.querySelector('.cinema-chapter-kicker');
    this.titleEl = el.querySelector('.cinema-chapter-title');
    this.subEl = el.querySelector('.cinema-chapter-sub');
  }

  _isReduced() {
    return Boolean(this.qualityManager && this.qualityManager.isReducedEffects());
  }

  setLetterbox(enabled, duration = 0.7) {
    this.mount();
    const targetH = enabled && !this._isReduced() ? '6.6dvh' : '0px';
    gsap.to([this.barTop, this.barBottom], {
      height: targetH,
      duration: this._isReduced() ? 0.2 : duration,
      ease: 'power3.inOut'
    });
  }

  flashFlare() {
    this.mount();
    if (this._isReduced()) return;
    gsap.killTweensOf(this.flare);
    gsap.fromTo(
      this.flare,
      { opacity: 0, scaleX: 0.18, xPercent: -12 },
      {
        opacity: 0.95,
        scaleX: 1.05,
        xPercent: 8,
        duration: 0.45,
        ease: 'power2.out',
        onComplete: () => {
          gsap.to(this.flare, { opacity: 0, duration: 0.55, ease: 'power2.in' });
        }
      }
    );
  }

  async playOut(nextRoute, prevRoute = null) {
    this.mount();
    const reduced = this._isReduced();
    const chapter = ROUTE_CHAPTERS[nextRoute];

    if (chapter) {
      this.kickerEl.textContent = chapter.kicker;
      this.titleEl.textContent = chapter.title;
      this.subEl.textContent = chapter.sub;
    }

    if (!reduced && this.cinemaSfx) {
      if (prevRoute === 'intro' && nextRoute === 'hub') {
        this.cinemaSfx.playWarpDive();
      } else {
        this.cinemaSfx.playTransitionWhoosh();
      }
    }

    this.setLetterbox(true, reduced ? 0.18 : 0.45);
    if (!reduced) this.flashFlare();

    const tl = gsap.timeline();
    tl.to(this.veil, {
      opacity: 1,
      duration: reduced ? 0.2 : 0.46,
      ease: 'power2.inOut'
    });

    if (chapter && !reduced) {
      tl.fromTo(
        this.card,
        { opacity: 0, y: 12, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' },
        '-=0.18'
      );
    } else {
      gsap.set(this.card, { opacity: 0 });
    }

    await tl;
  }

  async playIn(routeName) {
    this.mount();
    const reduced = this._isReduced();
    const keepLetterbox = routeName === 'intro' || routeName === 'feature:finale';

    const tl = gsap.timeline();
    if (!reduced) {
      tl.to(this.card, {
        opacity: 0,
        y: -8,
        scale: 1.03,
        duration: 0.34,
        delay: 0.22,
        ease: 'power2.in'
      });
    }
    tl.to(
      this.veil,
      {
        opacity: 0,
        duration: reduced ? 0.22 : 0.62,
        ease: 'power2.out'
      },
      reduced ? 0 : '-=0.16'
    );

    if (!keepLetterbox) {
      this.setLetterbox(false, reduced ? 0.2 : 0.65);
    }
    await tl;
  }

  dispose() {
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.rootEl = null;
  }
}

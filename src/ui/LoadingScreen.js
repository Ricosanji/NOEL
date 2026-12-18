import gsap from 'gsap';

/**
 * Ẩn màn hình loading khởi động điện ảnh mượt mà sau khi WebGL2 sẵn sàng
 */
export function dismissBootLoader() {
  const loader = document.getElementById('boot-loader');
  if (!loader) return;

  const star = loader.querySelector('.boot-star');
  const tl = gsap.timeline({
    onComplete: () => {
      if (loader.parentNode) loader.parentNode.removeChild(loader);
    }
  });
  if (star) {
    tl.to(star, { scale: 1.85, opacity: 0, duration: 0.45, ease: 'power2.in' });
  }
  tl.to(loader, { opacity: 0, duration: 0.72, ease: 'power2.out' }, star ? '-=0.2' : 0);
}

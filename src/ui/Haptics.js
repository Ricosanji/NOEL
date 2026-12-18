/**
 * Phản hồi xúc giác nhẹ nhàng (haptic) an toàn trên iOS/Android/Desktop
 */
function vibrate(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Bỏ qua nếu trình duyệt không hỗ trợ
  }
}

export const Haptics = {
  light() {
    vibrate(10);
  },
  medium() {
    vibrate(22);
  },
  lantern() {
    vibrate([12, 32, 18]);
  },
  blizzard() {
    vibrate([18, 35, 32, 28, 18]);
  }
};

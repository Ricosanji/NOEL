import { getMiniGameByLanternId } from './registry.js';

/**
 * Bộ xử lý xem trước cho các đèn lồng chưa mở khóa mini-game ở Lượt 1.
 * Sẵn sàng thay thế bằng các Scene mini-game đầy đủ ở lượt sau.
 */
export function getLanternGamePreview(lanternId, storage) {
  const game = getMiniGameByLanternId(lanternId);
  if (!game) return null;

  const unlocked = storage ? storage.isLanternUnlocked(lanternId) : false;
  const visited = storage ? storage.isLanternVisited(lanternId) : false;

  return {
    ...game,
    unlocked,
    visited
  };
}

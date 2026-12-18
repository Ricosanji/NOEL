import { CONFIG } from '../config.js';

const GAME_DETAILS = {
  frost_window: {
    playable: true,
    route: 'game:frost_window',
    levels: [
      { level: 1, label: 'Mức I', sub: '6 sao' },
      { level: 2, label: 'Mức II', sub: '8 sao' },
      { level: 3, label: 'Mức III', sub: '10 sao' }
    ]
  },
  aurora_candle: {
    playable: true,
    route: 'game:aurora_candle',
    levels: [
      { level: 1, label: 'Mức I', sub: '3 đèn' },
      { level: 2, label: 'Mức II', sub: '4 đèn' },
      { level: 3, label: 'Mức III', sub: '5 đèn' }
    ]
  },
  aurora_ski: {
    playable: true,
    route: 'game:aurora_ski',
    levels: [
      { level: 1, label: 'Mức I', sub: '108 nhịp/phút' },
      { level: 2, label: 'Mức II', sub: '122 nhịp/phút' },
      { level: 3, label: 'Mức III', sub: '136 nhịp/phút' }
    ]
  },
  sync_touch: {
    playable: true,
    route: 'game:sync_touch',
    levels: [
      { level: 1, label: 'Mức I', sub: '6 nhịp' },
      { level: 2, label: 'Mức II', sub: '9 nhịp' },
      { level: 3, label: 'Mức III', sub: '12 nhịp' }
    ]
  },
  crystal_rhythm: {
    playable: true,
    route: 'game:crystal_rhythm',
    levels: [
      { level: 1, label: 'Mức I', sub: 'Đêm Thánh' },
      { level: 2, label: 'Mức II', sub: 'Chuông Ngân' },
      { level: 3, label: 'Mức III', sub: 'Chuông Tuyết' }
    ]
  }
};

export const FINAL_BOSS_SPEC = {
  id: CONFIG.FINAL_BOSS.id,
  lanternId: CONFIG.FINAL_BOSS.id,
  order: 6,
  roman: CONFIG.FINAL_BOSS.roman,
  title: CONFIG.FINAL_BOSS.title,
  subtitle: CONFIG.FINAL_BOSS.subtitle,
  locationLabel: CONFIG.FINAL_BOSS.locationLabel,
  teaser: CONFIG.FINAL_BOSS.teaser,
  playable: true,
  route: 'game:final_boss',
  levels: [
    { level: 1, label: 'Mức I', sub: 'Dịu êm' },
    { level: 2, label: 'Mức II', sub: 'Huyền ảo' },
    { level: 3, label: 'Mức III', sub: 'Huyền thoại' }
  ],
  status: 'unlocked',
  unlockHint: 'Sẵn sàng đối đầu Bóng Đêm Giáng Sinh.'
};

/**
 * Danh bạ 5 mini-game tương ứng với 5 chiếc đèn lồng trong quả cầu tuyết.
 * Lượt 2: Mở khóa 3 mini-game đầu tiên (mỗi game 3 mức độ, chấm 1-3 sao).
 */
export const MINI_GAMES_REGISTRY = CONFIG.LANTERNS.map((lantern, index) => {
  const detail = GAME_DETAILS[lantern.gameId] || { playable: false, route: null, levels: [] };
  return {
    id: lantern.gameId,
    lanternId: lantern.id,
    order: index + 1,
    roman: lantern.roman,
    title: lantern.title,
    subtitle: lantern.subtitle,
    locationLabel: lantern.locationLabel,
    teaser: lantern.teaser,
    playable: Boolean(detail.playable),
    route: detail.route,
    levels: detail.levels,
    status: detail.playable ? 'unlocked' : 'locked',
    unlockHint: detail.playable
      ? 'Chọn mức độ và bắt đầu thử thách.'
      : 'Mảnh ghép này sẽ được mở khóa ở chương tiếp theo.'
  };
});

export function getMiniGameByLanternId(lanternId) {
  if (lanternId === FINAL_BOSS_SPEC.lanternId) return FINAL_BOSS_SPEC;
  return MINI_GAMES_REGISTRY.find((g) => g.lanternId === lanternId) || null;
}

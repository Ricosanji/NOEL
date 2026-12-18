import { CONFIG } from '../config.js';

const STORAGE_KEY = 'aurora_noel_state_v1';
const DEFAULT_UNLOCKED_LANTERNS = ['lantern_1', 'lantern_2', 'lantern_3', 'lantern_4', 'lantern_5'];

function createDefaultState() {
  return {
    version: 1,
    muted: false,
    unlockedLanterns: [...DEFAULT_UNLOCKED_LANTERNS],
    visitedLanterns: [],
    completedGames: [],
    gameScores: {},
    openedAdventDays: [],
    adventPreviewMode: false,
    quizSolved: false,
    moonEasterEggFound: false,
    reducedEffects: false,
    blizzardCount: 0,
    introSeen: false,
    lastVisitedAt: null
  };
}

/**
 * Lưu tiến độ & tùy chọn người dùng vào localStorage (an toàn cho iOS Private Mode)
 */
export class StorageService {
  constructor() {
    this.state = this.load();
  }

  load() {
    const fallback = createDefaultState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      return {
        ...fallback,
        ...parsed,
        unlockedLanterns: Array.from(
          new Set([
            ...DEFAULT_UNLOCKED_LANTERNS,
            ...(Array.isArray(parsed.unlockedLanterns) ? parsed.unlockedLanterns : [])
          ])
        ),
        visitedLanterns: Array.isArray(parsed.visitedLanterns) ? parsed.visitedLanterns : [],
        completedGames: Array.isArray(parsed.completedGames) ? parsed.completedGames : [],
        gameScores: parsed.gameScores && typeof parsed.gameScores === 'object' ? parsed.gameScores : {},
        openedAdventDays: Array.isArray(parsed.openedAdventDays) ? parsed.openedAdventDays : [],
        adventPreviewMode: Boolean(parsed.adventPreviewMode),
        quizSolved: Boolean(parsed.quizSolved),
        moonEasterEggFound: Boolean(parsed.moonEasterEggFound),
        reducedEffects: Boolean(parsed.reducedEffects)
      };
    } catch {
      return fallback;
    }
  }

  save() {
    try {
      this.state.lastVisitedAt = new Date().toISOString();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Bỏ qua nếu bị chặn lưu trữ cục bộ
    }
  }

  getState() {
    return this.state;
  }

  markIntroSeen() {
    this.state.introSeen = true;
    this.save();
  }

  setMuted(muted) {
    this.state.muted = Boolean(muted);
    this.save();
  }

  isLanternUnlocked(lanternId) {
    return this.state.unlockedLanterns.includes(lanternId);
  }

  isLanternVisited(lanternId) {
    return this.state.visitedLanterns.includes(lanternId);
  }

  markLanternVisited(lanternId) {
    if (!this.state.visitedLanterns.includes(lanternId)) {
      this.state.visitedLanterns.push(lanternId);
      this.save();
      return true;
    }
    return false;
  }

  recordGameResult(gameId, level, stars, score = 0, rank = null) {
    if (!this.state.gameScores || typeof this.state.gameScores !== 'object') {
      this.state.gameScores = {};
    }
    const entry = this.state.gameScores[gameId] || { levels: {}, bestStars: 0, bestRank: null };
    const lvlKey = String(level);
    const prev = entry.levels[lvlKey] || { stars: 0, score: 0, rank: null };

    entry.levels[lvlKey] = {
      stars: Math.max(prev.stars || 0, stars),
      score: Math.max(prev.score || 0, score),
      rank: rank || prev.rank || null
    };
    entry.bestStars = Math.max(
      0,
      ...Object.values(entry.levels).map((v) => v.stars || 0)
    );
    if (rank) entry.bestRank = rank;
    this.state.gameScores[gameId] = entry;

    if (stars > 0 && !this.state.completedGames.includes(gameId)) {
      this.state.completedGames.push(gameId);
    }
    this.save();
    return entry;
  }

  getGameProgress(gameId) {
    return (this.state.gameScores && this.state.gameScores[gameId]) || { levels: {}, bestStars: 0 };
  }

  getTotalStars() {
    if (!this.state.gameScores || typeof this.state.gameScores !== 'object') return 0;
    return Object.values(this.state.gameScores).reduce((sum, g) => sum + (g.bestStars || 0), 0);
  }

  incrementBlizzard() {
    this.state.blizzardCount = (this.state.blizzardCount || 0) + 1;
    this.save();
    return this.state.blizzardCount;
  }

  markAdventDayOpened(day) {
    if (!Array.isArray(this.state.openedAdventDays)) this.state.openedAdventDays = [];
    if (!this.state.openedAdventDays.includes(day)) {
      this.state.openedAdventDays.push(day);
      this.save();
    }
  }

  isAdventDayOpened(day) {
    return Array.isArray(this.state.openedAdventDays) && this.state.openedAdventDays.includes(day);
  }

  setAdventPreviewMode(enabled) {
    this.state.adventPreviewMode = Boolean(enabled);
    this.save();
  }

  markQuizSolved() {
    this.state.quizSolved = true;
    this.save();
  }

  markMoonEasterEggFound() {
    this.state.moonEasterEggFound = true;
    this.save();
  }

  setReducedEffects(enabled) {
    this.state.reducedEffects = Boolean(enabled);
    this.save();
  }

  getProgressSummary() {
    const lanternGameIds = new Set(CONFIG.LANTERNS.map((l) => l.gameId));
    const lanternCompleted = this.state.completedGames.filter((id) => lanternGameIds.has(id)).length;
    return {
      totalLanterns: CONFIG.LANTERNS.length,
      unlockedCount: this.state.unlockedLanterns.length,
      visitedCount: this.state.visitedLanterns.length,
      completedCount: lanternCompleted,
      bossDefeated: this.state.completedGames.includes('final_boss'),
      blizzardCount: this.state.blizzardCount || 0
    };
  }

  reset() {
    this.state = createDefaultState();
    this.save();
  }
}

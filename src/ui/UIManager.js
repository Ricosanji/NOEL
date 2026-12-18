import { CONFIG } from '../config.js';
import { getMiniGameByLanternId } from '../games/registry.js';
import { getInviteRoomFromUrl } from '../net/RealtimeClient.js';
import { AchievementsModal } from './AchievementsModal.js';
import { AdventModal } from './AdventModal.js';
import { GameHUD } from './GameHUD.js';
import { Haptics } from './Haptics.js';
import { HubHUD } from './HubHUD.js';
import { IntroOverlay } from './IntroOverlay.js';
import { LoveQuizModal } from './LoveQuizModal.js';

export class UIManager {
  constructor(root, { router, audio, sfx, bossSfx, cinemaSfx, transition, sensors, storage, qualityManager, sync }) {
    this.root = root;
    this.router = router;
    this.audio = audio;
    this.sfx = sfx;
    this.bossSfx = bossSfx;
    this.cinemaSfx = cinemaSfx;
    this.transition = transition;
    this.sensors = sensors;
    this.storage = storage;
    this.qualityManager = qualityManager;
    this.sync = sync;

    this.introOverlay = null;
    this.hubHud = null;
    this.gameHud = null;
    this.activeModal = null;
  }

  showIntro() {
    this.clear();
    this.introOverlay = new IntroOverlay(this.root, {
      audio: this.audio,
      cinemaSfx: this.cinemaSfx,
      transition: this.transition,
      sensors: this.sensors,
      onStagePermissions: () => {
        const scene = this.router.getCurrentScene();
        if (scene && typeof scene.alignAstrolabe === 'function') {
          scene.alignAstrolabe();
        }
      },
      onComplete: async () => {
        if (this.storage) {
          this.storage.markIntroSeen();
        }
        await this.router.navigate('hub');
        this.showHub();
      }
    });
    this.introOverlay.mount();
  }

  showHub() {
    this.clear();
    this.hubHud = new HubHUD(this.root, {
      storage: this.storage,
      audio: this.audio,
      qualityManager: this.qualityManager,
      onToggleSky: (enabled) => {
        const scene = this.router.getCurrentScene();
        if (scene && typeof scene.setSkyInspectMode === 'function') {
          scene.setSkyInspectMode(enabled);
        }
      },
      onBlizzard: () => {
        const scene = this.router.getCurrentScene();
        if (scene && typeof scene.triggerBlizzard === 'function') {
          scene.triggerBlizzard(false);
        }
      },
      onSelectLantern: (lanternId, isClosingOnly = false) => {
        const scene = this.router.getCurrentScene();
        if (isClosingOnly) {
          if (scene && typeof scene.setSelectedLantern === 'function') {
            scene.setSelectedLantern(null);
          }
          return;
        }
        this.handleLanternSelect(lanternId);
      },
      onPlayGame: (lanternId, level) => {
        this.launchMiniGame(lanternId, level);
      },
      onOpenFeature: (feat) => {
        this.handleFeatureOpen(feat);
      },
      onOpenMastery: () => {
        this.handleFeatureOpen('mastery');
      }
    });
    this.hubHud.mount();

    const inviteRoom = getInviteRoomFromUrl();
    if (inviteRoom) {
      this.hubHud.showToast(`Có lời mời vào phòng ${inviteRoom} · Chạm Đèn Lồng IV để vào!`);
    }
  }

  handleFeatureOpen(feat) {
    if (feat === 'advent') {
      if (this.activeModal) this.activeModal.close(false);
      this.activeModal = new AdventModal(this.root, {
        storage: this.storage,
        audio: this.audio,
        onOpenCard: () => this.launchFeatureScene('feature:card'),
        onOpenTree: () => this.launchFeatureScene('feature:tree'),
        onLaunchGame: (lanternId) => this.launchMiniGame(lanternId, 1),
        onClose: () => {
          this.activeModal = null;
        }
      });
      this.activeModal.open();
      return;
    }

    if (feat === 'mastery') {
      if (this.activeModal) this.activeModal.close(false);
      this.activeModal = new AchievementsModal(this.root, {
        storage: this.storage,
        audio: this.audio,
        onPlayGame: (lanternId, level) => this.launchMiniGame(lanternId, level),
        onClose: () => {
          this.activeModal = null;
        }
      });
      this.activeModal.open();
      return;
    }

    if (feat === 'quiz') {
      if (this.activeModal) this.activeModal.close(false);
      this.activeModal = new LoveQuizModal(this.root, {
        storage: this.storage,
        audio: this.audio,
        onOpenFinale: () => this.launchFeatureScene('feature:finale'),
        onClose: () => {
          this.activeModal = null;
        }
      });
      this.activeModal.open();
      return;
    }

    const routeMap = {
      tree: 'feature:tree',
      card: 'feature:card',
      voice: 'feature:voice',
      finale: 'feature:finale'
    };
    if (routeMap[feat]) {
      this.launchFeatureScene(routeMap[feat]);
    }
  }

  async launchFeatureScene(routeName) {
    this.clear();
    this.gameHud = new GameHUD(this.root, {
      audio: this.audio,
      onBackHub: () => this.returnToHub(),
      onRestart: () => this.launchFeatureScene(routeName)
    });
    this.gameHud.mount();

    await this.router.navigate(routeName, {
      hud: this.gameHud,
      sfx: this.sfx,
      bossSfx: this.bossSfx,
      onBackHub: () => this.returnToHub(),
      onOpenCard: () => this.launchFeatureScene('feature:card')
    });
  }

  handleMoonCharge(progress) {
    if (this.hubHud && typeof this.hubHud.setMoonCharge === 'function') {
      this.hubHud.setMoonCharge(progress);
    }
  }

  handleMoonEasterEgg() {
    Haptics.lantern();
    if (this.bossSfx) this.bossSfx.playSyncHeartMerge();
    if (this.storage && typeof this.storage.markMoonEasterEggFound === 'function') {
      this.storage.markMoonEasterEggFound();
    }
    if (this.hubHud && typeof this.hubHud.showMoonSecretModal === 'function') {
      this.hubHud.showMoonSecretModal();
    }
  }

  async launchMiniGame(lanternId, level = 1) {
    const game = getMiniGameByLanternId(lanternId);
    if (!game || !game.playable || !game.route) return;

    this.clear();

    this.gameHud = new GameHUD(this.root, {
      audio: this.audio,
      onBackHub: () => this.returnToHub(),
      onRestart: () => this.launchMiniGame(lanternId, level)
    });
    this.gameHud.mount();

    await this.router.navigate(game.route, {
      level,
      hud: this.gameHud,
      sfx: this.sfx,
      bossSfx: this.bossSfx,
      onBackHub: () => this.returnToHub(),
      onCompleteResult: (result) => {
        if (result.won && this.storage && typeof this.storage.recordGameResult === 'function') {
          this.storage.recordGameResult(
            game.id,
            level,
            result.stars,
            result.score || 0,
            result.rank || null
          );
        }
        if (this.sync) {
          this.sync.recordEvent('game_finished', {
            gameId: game.id,
            level,
            won: result.won,
            stars: result.stars
          });
        }
        if (this.gameHud) {
          this.gameHud.showResult({
            ...result,
            canNextLevel: Boolean(result.won && level < 3),
            onRetry: () => this.launchMiniGame(lanternId, level),
            onNextLevel: () => this.launchMiniGame(lanternId, Math.min(3, level + 1)),
            onBackHub: () => this.returnToHub()
          });
        }
      }
    });
  }

  async returnToHub() {
    this.clear();
    await this.router.navigate('hub');
    this.showHub();
  }

  handleLanternSelect(lanternId) {
    if (!lanternId) return;
    const idx = CONFIG.LANTERNS.findIndex((l) => l.id === lanternId);
    Haptics.lantern();

    if (this.audio) {
      this.audio.playLanternChime(idx >= 0 ? idx : 0);
    }

    if (this.storage) {
      this.storage.markLanternVisited(lanternId);
    }
    if (this.sync) {
      this.sync.recordEvent('lantern_visited', { lanternId });
    }

    const scene = this.router.getCurrentScene();
    if (scene && typeof scene.setSelectedLantern === 'function') {
      scene.setSelectedLantern(lanternId);
    }

    if (this.hubHud) {
      this.hubHud.openLanternDrawer(lanternId);
    }
  }

  handleBlizzardNotice(fromShake) {
    Haptics.blizzard();
    if (this.sync) {
      this.sync.recordEvent('blizzard_triggered', { fromShake });
    }
    if (this.hubHud) {
      this.hubHud.showToast(
        fromShake
          ? 'Cơn bão tuyết pha lê đang cuộn xoáy...'
          : 'Gọi cơn bão tuyết mùa đông...'
      );
    }
  }

  handleSantaTap() {
    Haptics.lantern();
    if (this.sfx) this.sfx.playSkiBoost();
    if (this.audio) this.audio.playBlizzardSwell();
    if (this.hubHud) {
      this.hubHud.showToast('Ông Già Noel vừa rắc bụi sao chúc điều ước hai ta thành hiện thực!');
    }
  }

  handleVillageToyTap(toyType) {
    Haptics.light();
    if (toyType === 'chapel' && this.audio) {
      this.audio.playLanternChime(4);
    } else if (this.sfx) {
      this.sfx.playStarConnect(toyType === 'train' ? 3 : 1);
    } else if (this.audio) {
      this.audio.playTap();
    }

    const messages = {
      train: 'Chuyến tàu Giáng Sinh vừa kéo còi tăng tốc quanh làng tuyết!',
      snowman: 'Hai chú người tuyết đang nhảy múa chúc mừng Giáng Sinh!',
      windmill: 'Cối xay gió Bắc Âu quay tít trong làn gió cực quang!',
      chapel: 'Tiếng chuông tháp cổ ngân vang cầu bình yên cho hai ta.',
      village_tree: 'Cây thông giữa quảng trường vừa thắp sóng ánh sao vàng!',
      lake: 'Hai vũ công băng xoay vòng duyên dáng trên mặt hồ phản chiếu!'
    };
    if (this.hubHud && messages[toyType]) {
      this.hubHud.showToast(messages[toyType]);
    }
  }

  clear() {
    if (this.activeModal) {
      this.activeModal.close(false);
      this.activeModal = null;
    }
    if (this.introOverlay) {
      this.introOverlay.unmount();
      this.introOverlay = null;
    }
    if (this.hubHud) {
      this.hubHud.unmount();
      this.hubHud = null;
    }
    if (this.gameHud) {
      this.gameHud.unmount();
      this.gameHud = null;
    }
  }
}

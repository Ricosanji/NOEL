import './styles/main.css';
import './styles/games.css';
import './styles/games_extra.css';
import './styles/keepsakes.css';
import './styles/cinema.css';
import './styles/luxury_ui.css';
import './styles/detail_ui.css';
import { AudioManager } from './audio/AudioManager.js';
import { BossSFX } from './audio/bossSounds.js';
import { CinemaSFX } from './audio/cinemaSounds.js';
import { GameSFX } from './audio/gameSounds.js';
import { Engine } from './core/Engine.js';
import { QualityManager } from './core/QualityManager.js';
import { Router } from './core/Router.js';
import { AuroraCandleGame } from './games/AuroraCandleGame.js';
import { AuroraSkiGame } from './games/AuroraSkiGame.js';
import { CrystalRhythmGame } from './games/CrystalRhythmGame.js';
import { FinalBossGame } from './games/FinalBossGame.js';
import { FrostWindowGame } from './games/FrostWindowGame.js';
import { SyncTouchGame } from './games/SyncTouchGame.js';
import { StorageService } from './net/StorageService.js';
import { SyncClient } from './net/SyncClient.js';
import { ChristmasTreeScene } from './scenes/ChristmasTreeScene.js';
import { FinaleScene } from './scenes/FinaleScene.js';
import { HubScene } from './scenes/HubScene.js';
import { IntroScene } from './scenes/IntroScene.js';
import { PopupCardScene } from './scenes/PopupCardScene.js';
import { VoiceGiftScene } from './scenes/VoiceGiftScene.js';
import { CinematicTransition } from './ui/CinematicTransition.js';
import { dismissBootLoader } from './ui/LoadingScreen.js';
import { TouchSparkles } from './ui/TouchSparkles.js';
import { UIManager } from './ui/UIManager.js';
import { SensorManager } from './utils/sensors.js';

function bootstrap() {
  const canvas = document.getElementById('webgl-canvas');
  const uiRoot = document.getElementById('ui-root');
  if (!canvas || !uiRoot) return;

  const storage = new StorageService();
  const sync = new SyncClient(storage);
  const qualityManager = new QualityManager();
  if (storage.getState().reducedEffects) {
    qualityManager.setReducedEffects(true);
  }
  const audio = new AudioManager(storage);
  const sfx = new GameSFX();
  const bossSfx = new BossSFX();
  const cinemaSfx = new CinemaSFX();
  const transition = new CinematicTransition({ qualityManager, cinemaSfx });
  const touchSparkles = new TouchSparkles(qualityManager);
  touchSparkles.mount();
  const sensors = new SensorManager();
  sensors.attachPointerTarget(canvas);

  let engine;
  try {
    engine = new Engine(canvas, qualityManager);
    transition.setEngine(engine);
  } catch (err) {
    dismissBootLoader();
    uiRoot.innerHTML = `
      <div class="intro-overlay">
        <div class="intro-dedication glass-panel" style="opacity:1;max-width:360px;">
          <h2 class="intro-recipient">Không thể khởi tạo WebGL</h2>
          <p class="intro-message">Thiết bị hoặc trình duyệt hiện tại chưa bật tăng tốc phần cứng 3D.</p>
        </div>
      </div>
    `;
    console.error('WebGL initialization error:', err);
    return;
  }

  const router = new Router(engine, transition);
  const ui = new UIManager(uiRoot, {
    router,
    audio,
    sfx,
    bossSfx,
    cinemaSfx,
    transition,
    sensors,
    storage,
    qualityManager,
    sync
  });

  router.register(
    'intro',
    () =>
      new IntroScene({
        engine,
        sensors,
        audio,
        storage
      })
  );

  router.register(
    'hub',
    () =>
      new HubScene({
        engine,
        sensors,
        audio,
        storage,
        onLanternSelect: (lanternId) => ui.handleLanternSelect(lanternId),
        onBlizzard: (fromShake) => ui.handleBlizzardNotice(fromShake),
        onMoonCharge: (progress) => ui.handleMoonCharge(progress),
        onMoonEasterEgg: () => ui.handleMoonEasterEgg(),
        onSantaTap: () => ui.handleSantaTap(),
        onVillageToyTap: (toyType) => ui.handleVillageToyTap(toyType)
      })
  );

  router.register(
    'game:frost_window',
    (params) =>
      new FrostWindowGame({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'game:aurora_candle',
    (params) =>
      new AuroraCandleGame({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'game:aurora_ski',
    (params) =>
      new AuroraSkiGame({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'game:sync_touch',
    (params) =>
      new SyncTouchGame({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'game:crystal_rhythm',
    (params) =>
      new CrystalRhythmGame({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'game:final_boss',
    (params) =>
      new FinalBossGame({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'feature:tree',
    (params) =>
      new ChristmasTreeScene({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'feature:card',
    (params) =>
      new PopupCardScene({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'feature:voice',
    (params) =>
      new VoiceGiftScene({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  router.register(
    'feature:finale',
    (params) =>
      new FinaleScene({
        engine,
        sensors,
        audio,
        storage,
        ...params
      })
  );

  document.addEventListener('visibilitychange', () => {
    audio.setBackgroundActive(!document.hidden);
  });

  engine.start();
  router.navigate('intro').then(() => {
    dismissBootLoader();
    ui.showIntro();
  });
}

bootstrap();

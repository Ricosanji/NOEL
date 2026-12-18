import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CinematicPostShader } from '../shaders/cinematicPostShader.js';
import { createNordicEnvMap } from '../utils/envMapGenerator.js';
import { damp } from '../utils/math.js';

/**
 * WebGL2 Engine + Post-processing pipeline (Bloom, DOF nhẹ, Vignette, Grain, Color Grading)
 */
export class Engine {
  constructor(canvas, qualityManager) {
    this.canvas = canvas;
    this.qualityManager = qualityManager;

    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);

    // Khởi tạo WebGL2 context ưu tiên
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false
    });

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: context || undefined,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.envMap = createNordicEnvMap(this.renderer);

    const settings = this.qualityManager.getSettings();
    const initialDpr = Math.min(window.devicePixelRatio || 1, settings.maxPixelRatio, 2);
    this.renderer.setPixelRatio(initialDpr);
    this.renderer.setSize(this.width, this.height, false);

    // RenderTarget HalfFloat nếu GPU hỗ trợ
    const rtType = this.renderer.capabilities.isWebGL2
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;
    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(this.width * initialDpr)),
      Math.max(1, Math.floor(this.height * initialDpr)),
      { type: rtType }
    );

    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.composer.setPixelRatio(initialDpr);
    this.composer.setSize(this.width, this.height);

    this.dummyScene = new THREE.Scene();
    this.dummyCamera = new THREE.PerspectiveCamera(45, this.width / this.height, 0.1, 200);

    this.renderPass = new RenderPass(this.dummyScene, this.dummyCamera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      settings.bloomStrength,
      settings.bloomRadius,
      settings.bloomThreshold
    );
    this.bloomPass.enabled = settings.bloomEnabled;
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.cinematicPass = new ShaderPass(CinematicPostShader);
    this.cinematicPass.uniforms.uResolution.value.set(this.width, this.height);
    this.cinematicPass.uniforms.uDofStrength.value = settings.dofStrength;
    this.cinematicPass.uniforms.uSharpness.value = settings.sharpness ?? 0.28;
    this.cinematicPass.uniforms.uGrainAmount.value = settings.grainAmount;
    this.composer.addPass(this.cinematicPass);

    this.activeSceneHandler = null;
    this.targetFocusY = 0.48;
    this.targetFocusRadius = 0.28;
    this.blizzardFlash = 0;

    this.running = false;
    this.rafId = 0;
    this.lastTime = performance.now();
    this.elapsed = 0;

    this._onResize = this._onResize.bind(this);
    this._loop = this._loop.bind(this);

    window.addEventListener('resize', this._onResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this._onResize);
    }

    this._unsubQuality = this.qualityManager.subscribe((nextSettings) => {
      this._applyQualitySettings(nextSettings);
    });
  }

  _applyQualitySettings(settings) {
    const dpr = Math.min(window.devicePixelRatio || 1, settings.maxPixelRatio, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);

    this.bloomPass.enabled = settings.bloomEnabled;
    this.bloomPass.strength = settings.bloomStrength;
    this.bloomPass.radius = settings.bloomRadius;
    this.bloomPass.threshold = settings.bloomThreshold;

    this.cinematicPass.uniforms.uDofStrength.value = settings.dofStrength;
    this.cinematicPass.uniforms.uSharpness.value = settings.sharpness ?? 0.28;
    this.cinematicPass.uniforms.uGrainAmount.value = settings.grainAmount;

    if (this.activeSceneHandler && typeof this.activeSceneHandler.onQualityChange === 'function') {
      this.activeSceneHandler.onQualityChange(settings, dpr);
    }
  }

  _onResize() {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);

    const settings = this.qualityManager.getSettings();
    const dpr = Math.min(window.devicePixelRatio || 1, settings.maxPixelRatio, 2);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);
    this.bloomPass.setSize(this.width, this.height);
    this.cinematicPass.uniforms.uResolution.value.set(this.width, this.height);

    if (this.activeSceneHandler && typeof this.activeSceneHandler.resize === 'function') {
      this.activeSceneHandler.resize(this.width, this.height, dpr);
    }
  }

  setActiveScene(sceneHandler) {
    this.activeSceneHandler = sceneHandler;
    if (sceneHandler && sceneHandler.scene && sceneHandler.camera) {
      this.renderPass.scene = sceneHandler.scene;
      this.renderPass.camera = sceneHandler.camera;
      const dpr = this.renderer.getPixelRatio();
      if (typeof sceneHandler.resize === 'function') {
        sceneHandler.resize(this.width, this.height, dpr);
      }
      if (typeof sceneHandler.onQualityChange === 'function') {
        sceneHandler.onQualityChange(this.qualityManager.getSettings(), dpr);
      }
    }
  }

  setFocusTarget(y = 0.48, radius = 0.28) {
    this.targetFocusY = y;
    this.targetFocusRadius = radius;
  }

  setBlizzardFlash(val) {
    this.blizzardFlash = val;
  }

  setTransitionState({ progress = 0, mode = 0 } = {}) {
    if (!this.cinematicPass || !this.cinematicPass.uniforms) return;
    this.cinematicPass.uniforms.uTransition.value = Math.max(0, Math.min(1, progress));
    this.cinematicPass.uniforms.uTransitionMode.value = mode;
  }

  getPixelRatio() {
    return this.renderer.getPixelRatio();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  _loop(now) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this._loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    this.qualityManager.tick(rawDt);

    if (this.activeSceneHandler && typeof this.activeSceneHandler.update === 'function') {
      this.activeSceneHandler.update(dt, this.elapsed);
    }

    const postUniforms = this.cinematicPass.uniforms;
    postUniforms.uTime.value = this.elapsed;
    postUniforms.uFocusY.value = damp(postUniforms.uFocusY.value, this.targetFocusY, 4.5, dt);
    postUniforms.uFocusRadius.value = damp(
      postUniforms.uFocusRadius.value,
      this.targetFocusRadius,
      4.5,
      dt
    );
    this.blizzardFlash = damp(this.blizzardFlash, 0, 3.2, dt);
    postUniforms.uBlizzardFlash.value = this.blizzardFlash;

    this.composer.render();
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this._onResize);
    }
    if (this._unsubQuality) this._unsubQuality();
    if (this.envMap) this.envMap.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}

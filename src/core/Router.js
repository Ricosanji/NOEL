/**
 * Bộ điều hướng giữa các Scene (Intro -> Hub -> Mini-games về sau)
 */
export class Router {
  constructor(engine, transition = null) {
    this.engine = engine;
    this.transition = transition;
    this.factories = new Map();
    this.currentRoute = null;
    this.currentScene = null;
    this.isTransitioning = false;
  }

  register(name, factory) {
    this.factories.set(name, factory);
  }

  getCurrentRoute() {
    return this.currentRoute;
  }

  getCurrentScene() {
    return this.currentScene;
  }

  async navigate(name, params = {}) {
    if (this.isTransitioning) return null;
    const factory = this.factories.get(name);
    if (!factory) {
      throw new Error(`Route "${name}" chưa được đăng ký.`);
    }

    this.isTransitioning = true;
    const prevRoute = this.currentRoute;
    const hasPrev = Boolean(this.currentScene);
    try {
      if (hasPrev && this.transition) {
        await this.transition.playOut(name, prevRoute);
      }

      if (this.currentScene) {
        if (typeof this.currentScene.exit === 'function') {
          await this.currentScene.exit();
        }
        if (typeof this.currentScene.dispose === 'function') {
          this.currentScene.dispose();
        }
        this.currentScene = null;
      }

      const nextScene = factory(params);
      if (typeof nextScene.init === 'function') {
        await nextScene.init(params);
      }

      this.currentScene = nextScene;
      this.currentRoute = name;
      this.engine.setActiveScene(nextScene);

      const enterPromise =
        typeof nextScene.enter === 'function' ? nextScene.enter(params) : Promise.resolve();
      const transitionInPromise =
        hasPrev && this.transition ? this.transition.playIn(name) : Promise.resolve();

      await Promise.all([enterPromise, transitionInPromise]);

      return nextScene;
    } catch (err) {
      if (this.transition) {
        this.transition.playIn(name).catch(() => {});
      }
      throw err;
    } finally {
      this.isTransitioning = false;
    }
  }
}

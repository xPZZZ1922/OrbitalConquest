import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Scene } from "@babylonjs/core/scene";

const key = "orbitalConquest.batterySaver";
export const batterySaver = () => localStorage.getItem(key) === "1";
export function toggleSaver() {
  localStorage.setItem(key, batterySaver() ? "0" : "1");
  window.dispatchEvent(new Event("oc-battery"));
}

/** Cap the Babylon loop itself so its delta time still includes every skipped frame. */
export function installSaver(engine: Engine) {
  const originalFPS = engine.maxFPS;
  const previous = new WeakMap<Scene, () => void>();
  function apply(scene: Scene) {
    if (!batterySaver()) {
      previous.get(scene)?.();
      previous.delete(scene);
    } else if (!previous.has(scene)) {
      const { particlesEnabled, shadowsEnabled } = scene;
      const layers = (scene.effectLayers ?? []).filter(layer => layer.isEnabled);
      previous.set(scene, () => {
        scene.particlesEnabled = particlesEnabled;
        scene.shadowsEnabled = shadowsEnabled;
        layers.forEach(layer => layer.isEnabled = true);
      });
      scene.shadowsEnabled = false;
      scene.particlesEnabled = false;
      layers.forEach(layer => layer.isEnabled = false);
    }
  }
  const reload = () => {
    engine.maxFPS = batterySaver() ? 30 : originalFPS;
    engine.scenes.forEach(apply);
  };
  reload();
  engine.onNewSceneAddedObservable.add(scene => scene.onBeforeRenderObservable.addOnce(() => apply(scene)));
  window.addEventListener("oc-battery", reload);
  engine.onDisposeObservable.addOnce(() => window.removeEventListener("oc-battery", reload));
}

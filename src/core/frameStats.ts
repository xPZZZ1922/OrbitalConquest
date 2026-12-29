import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Scene } from "@babylonjs/core/scene";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";

/** Register only a key listener until F3 is pressed. */
export function installFrameStats(engine: Engine, activeScene: () => Scene | null) {
  let stop: (() => void) | undefined;
  function toggle(event: KeyboardEvent) {
    if (event.key !== "F3" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (stop) {
      stop();
      stop = undefined;
      return;
    }

    const panel = document.createElement("div");
    panel.style.cssText =
      "position:fixed;bottom:8px;left:50%;transform:translateX(-50%);pointer-events:none;" +
      "padding:4px 8px;border-radius:4px;background:#05070fcd;color:#c8ecff;font:12px monospace;white-space:nowrap";
    document.body.appendChild(panel);
    let stats: SceneInstrumentation | undefined;
    let nextUpdate = 0;
    const observer = engine.onEndFrameObservable.add(() => {
      const scene = activeScene();
      if (scene !== (stats?.scene ?? null)) {
        stats?.dispose();
        stats = scene ? new SceneInstrumentation(scene) : undefined;
        // The draw counter starts with the first full frame after attachment.
        return;
      }
      if (!scene || !stats) return;
      const now = performance.now();
      if (now < nextUpdate) return;
      nextUpdate = now + 500;
      const fps = engine.getFps();
      const frameMs = fps > 0 ? 1000 / fps : engine.getDeltaTime();
      panel.textContent = `${fps.toFixed(0)} FPS · ${frameMs.toFixed(1)} ms · ` +
        `${scene.getActiveMeshes().length} meshes · ${stats.drawCallsCounter.current} draws`;
    });
    stop = () => {
      engine.onEndFrameObservable.remove(observer);
      stats?.dispose();
      panel.remove();
    };
  }
  window.addEventListener("keydown", toggle);
  engine.onDisposeObservable.addOnce(() => {
    window.removeEventListener("keydown", toggle);
    stop?.();
  });
}

// Mission assets can weigh tens of megabytes: this counts them, and covers the screen until they are in.
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { Scene } from "@babylonjs/core/scene";
import { tr } from "../core/language";

interface Progress {
  pending: number;
  /** Bytes received and expected, per file. */
  files: Map<string, [number, number]>;
}

const scenes = new WeakMap<Scene, Progress>();
/** Quiet frames in a row before the mission counts as loaded, so that chained loads are not missed. */
const SETTLED_FRAMES = 15;
/** A stuck file must not lock the player out: the simple figures stand in for it. */
const GIVE_UP_MS = 60_000;

function progressOf(scene: Scene): Progress {
  let progress = scenes.get(scene);
  if (!progress) scenes.set(scene, (progress = { pending: 0, files: new Map() }));
  return progress;
}

export function loadModel(url: string, scene: Scene): Promise<AssetContainer> {
  const progress = progressOf(scene);
  progress.pending++;
  return LoadAssetContainerAsync(url, scene, {
    onProgress: (event) => {
      if (event.lengthComputable) progress.files.set(url, [event.loaded, event.total]);
    },
  }).finally(() => progress.pending--);
}

/** Shows the progress bar over the mission; `ready` is called once, when it can be played. */
export function showLoadingScreen(scene: Scene, ready: () => void) {
  const root = document.createElement("div");
  root.style.cssText =
    "position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
    "gap:14px;background:#05070f;color:#e8eef7;font:16px sans-serif;";
  const label = document.createElement("div");
  label.textContent = tr("Chargement de la mission…");
  const track = document.createElement("div");
  track.style.cssText = "width:min(320px,70vw);height:10px;border-radius:5px;background:#1b2740;overflow:hidden;";
  const bar = document.createElement("div");
  bar.style.cssText = "width:0;height:100%;background:#5aa8d8;transition:width 0.2s;";
  const percent = document.createElement("div");
  percent.style.cssText = "font-size:13px;color:#8a9bb8;";
  track.appendChild(bar);
  root.append(label, track, percent);
  document.body.appendChild(root);

  const started = performance.now();
  let quiet = 0;
  let shown = 0;
  let frame = 0;
  const step = () => {
    const progress = progressOf(scene);
    let loaded = 0;
    let total = 0;
    for (const [part, whole] of progress.files.values()) {
      loaded += part;
      total += whole;
    }
    const waiting = progress.pending + scene.getWaitingItemsCount();
    quiet = waiting === 0 ? quiet + 1 : 0;
    // More files appear as the first ones arrive: the bar only moves forward.
    shown = Math.max(shown, Math.min(waiting ? 0.97 : 1, total ? loaded / total : 0));
    bar.style.width = `${Math.round(shown * 100)}%`;
    percent.textContent = `${Math.round(shown * 100)} %`;
    if (quiet < SETTLED_FRAMES && performance.now() - started < GIVE_UP_MS) {
      frame = requestAnimationFrame(step);
      return;
    }
    root.remove();
    ready();
  };
  frame = requestAnimationFrame(step);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      root.remove();
    },
  };
}

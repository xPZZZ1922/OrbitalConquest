/// <reference types="vite/client" />
import { startMusic } from "./core/music";
import { offerInstall } from "./core/install";
import { installSaver } from "./core/eco";
import { installLanguage } from "./core/language";
import { installFrameStats } from "./core/frameStats";
import { Engine } from "@babylonjs/core/Engines/engine";
// Side effects the deep imports rely on: pointer picking and GUI textures.
import "@babylonjs/core/Culling/ray";
// Register the scene extension before either lazy mission bundle can run.
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";

import type { IGameScene } from "./core/SceneManager";
import { createStrategicScene } from "./strategic/StrategicScene";
import { BIOMES } from "./strategic/biomes";
import type { MissionContext, MissionResult } from "./mission/missions";
import { isPlayerHull, type PlayerHull } from "./mission/playerHulls";
import type { showLoadingScreen } from "./mission/loading";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
installSaver(engine);
installLanguage();

// Local development grant, consumed once before the campaign is loaded.
const resourceGrant = Number(new URLSearchParams(location.search).get("resources"));
if (import.meta.env.DEV && [99999, 999999].includes(resourceGrant)) {
  const key = "orbitalConquest.save.v1";
  const raw = localStorage.getItem(key);
  if (raw) {
    const data = JSON.parse(raw);
    localStorage.setItem(key + ".beforeGrant", raw);
    for (const port of [data.home, ...(data.planets ?? []).filter((p: {colonized?:boolean})=>p.colonized)]) {
      port.storage = { minerals:resourceGrant, energy:resourceGrant, tools:resourceGrant, alloys:resourceGrant };
      port.capacity = Math.max(port.capacity ?? 0, resourceGrant);
    }
    if (data.frontiers) data.frontiers.credits = resourceGrant;
    localStorage.setItem(key, JSON.stringify(data));
  }
  history.replaceState(null, "", location.pathname);
}

const strategic = createStrategicScene(engine, launchMission);
if (!new URLSearchParams(location.search).has("mission")) offerInstall();
let mission: (IGameScene & { showAlert(message: string): void }) | null = null;
/** Set while the mission's models arrive: it is not played until they are in. */
let loading: ReturnType<typeof showLoadingScreen> | null = null;
installFrameStats(engine, () => loading ? null : mission?.scene ?? strategic.scene);
strategic.setMissionAlertListener((message) => mission?.showAlert(message));
startMusic(() => ({ era: strategic.eraIndex(), mission: mission !== null }));

async function launchMission(context: MissionContext) {
  // Suspended first, so a second click can't start another mission while the code loads.
  strategic.setSuspended(true);
  try {
    // The on-foot phase is only downloaded the first time it is played.
    const create =
      context.kind === "space" || context.kind === "incursion"
        ? (await import("./mission/SpaceMissionScene")).createSpaceMissionScene
        : (await import("./mission/MissionScene")).createMissionScene;
    const { showLoadingScreen } = await import("./mission/loading");
    mission = create(engine, context, endMission);
    loading = showLoadingScreen(mission.scene, () => (loading = null));
    return true;
  } catch (err) {
    console.error("[Mission] Failed to start.", err);
    returnToMap();
    return false;
  }
}

function returnToMap() {
  // Release the render loop before Babylon starts removing the active camera.
  const previous = mission;
  const screen = loading;
  mission = null;
  loading = null;
  try {
    screen?.dispose();
  } catch (error) {
    console.error("[Mission] Loading screen cleanup failed", error);
  }
  try {
    previous?.dispose();
  } catch (error) {
    console.error("[Mission] Scene cleanup failed", error);
  } finally {
    strategic.setSuspended(false);
  }
}

function endMission(result: MissionResult) {
  returnToMap();
  strategic.finishMission(result);
}

// Development only: ?mission=expedition|incursion|assault|space goes straight into a mission.
// (&goal=escort|mothership|mining for a space sortie). No reward is paid, as the map never asked for it.
const trial = import.meta.env.DEV ? new URLSearchParams(location.search).get("mission") : null;
if (trial === "expedition" || trial === "incursion" || trial === "assault" || trial === "sabotage" || trial === "infiltration" || trial === "space") {
  const params = new URLSearchParams(location.search);
  const goal = params.get("goal") as MissionContext["goal"];
  const biome = BIOMES.find((b) => b.id === params.get("biome"))?.id;
  launchMission({ planetName: "Essai", specialization: "balanced", eraIndex: 4, kind: trial, biome, goal: goal ?? undefined, hull: isPlayerHull(params.get("hull")) ? (params.get("hull") as PlayerHull) : undefined });
}

// Installable and playable offline, only from a published build.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) => console.warn("[Offline] Not available.", err));
}

engine.runRenderLoop(() => {
  if (!mission) {
    strategic.render();
    return;
  }
  // The map keeps living while the player is on foot.
  strategic.update(engine.getDeltaTime() / 1000);
  if (!loading) mission.scene.render();
});

window.addEventListener("resize", () => {
  engine.resize();
});

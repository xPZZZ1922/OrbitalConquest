import { Engine } from "@babylonjs/core";

import { SceneManager } from "./core/SceneManager";
import { createStrategicScene } from "./strategic/StrategicScene";
import { applyMissionRewardToSave } from "./strategic/save";
import { createMissionScene } from "./mission/MissionScene";
import type { MissionContext, MissionResult } from "./mission/missions";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);

const sceneManager = new SceneManager(engine);

function goStrategic() {
  sceneManager.switchTo(createStrategicScene(engine, goMission));
}

function goMission(context: MissionContext) {
  sceneManager.switchTo(createMissionScene(engine, context, onMissionEnd));
}

function onMissionEnd(result: MissionResult) {
  applyMissionRewardToSave(result.reward);
  goStrategic();
}

goStrategic();

engine.runRenderLoop(() => {
  sceneManager.render();
});

window.addEventListener("resize", () => {
  engine.resize();
});

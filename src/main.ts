import { Engine } from "@babylonjs/core";

import { SceneManager } from "./core/SceneManager";
import { applyMissionRewardToSave, createStrategicScene } from "./strategic/StrategicScene";
import { createMissionScene, MissionResult } from "./mission/MissionScene";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);

const sceneManager = new SceneManager(engine);

function goStrategic() {
  sceneManager.switchTo(createStrategicScene(engine, goMission));
}

function goMission() {
  sceneManager.switchTo(createMissionScene(engine, onMissionEnd));
}

function onMissionEnd(result: MissionResult) {
  applyMissionRewardToSave(result.mineralsReward, result.energyReward);
  goStrategic();
}

goStrategic();

engine.runRenderLoop(() => {
  sceneManager.render();
});

window.addEventListener("resize", () => {
  engine.resize();
});

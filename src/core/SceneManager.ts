import type { Scene } from "@babylonjs/core/scene";

export interface IGameScene {
  scene: Scene;
  dispose(): void;
}

import { Engine, Scene } from "@babylonjs/core";

export interface IGameScene {
  scene: Scene;
  dispose(): void;
}

export class SceneManager {
  private current: IGameScene | null = null;
  constructor(_engine: Engine) {}

  switchTo(gameScene: IGameScene) {
    this.current?.dispose();
    this.current = gameScene;
  }

  render() { this.current?.scene.render(); }
}

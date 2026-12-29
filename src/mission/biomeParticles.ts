import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import "@babylonjs/core/Particles/particleSystemComponent";
import type { Scene } from "@babylonjs/core/scene";
import type { BiomeId } from "../strategic/biomes";

interface Atmosphere {
  update(intensity: number, paused: boolean): void;
  dispose(): void;
}

/** One camera-centred emitter. Particles already in flight stay in world space. */
export function createBiomeParticles(scene: Scene, biome: BiomeId | undefined, lowQuality: boolean): Atmosphere {
  if (!biome) return { update() {}, dispose() {} };

  const texture = new DynamicTexture("weather", 32, scene, false);
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  const fade = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, "white");
  fade.addColorStop(biome === "desert" ? 0.1 : 0.45, "rgba(255,255,255,0.8)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 32, 32);
  texture.hasAlpha = true;
  texture.update();

  const capacity = lowQuality ? 100 : 400;
  const system = new ParticleSystem(`weather-${biome}`, capacity, scene);
  const origin = Vector3.Zero();
  system.emitter = origin;
  system.particleTexture = texture;
  system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  system.minEmitPower = system.maxEmitPower = 1;
  system.emitRate = 0;
  const radius = lowQuality ? 8 : 12;
  switch (biome) {
    case "volcanic":
      // Hot ash rises from the ground, losing its glow on the way up.
      system.createBoxEmitter(new Vector3(0.4, 0.6, -0.6), new Vector3(1.8, 2.2, 0.6),
        new Vector3(-radius, 0.1, -radius), new Vector3(radius, 1.5, radius));
      system.color1 = new Color4(1, 0.35, 0.06, 0.95);
      system.color2 = new Color4(0.35, 0.26, 0.2, 0.8);
      system.colorDead = new Color4(0.12, 0.1, 0.1, 0);
      system.minLifeTime = 1.2;
      system.maxLifeTime = 3.2;
      system.minSize = 0.04;
      system.maxSize = 0.14;
      break;
    case "oceanic":
      system.createBoxEmitter(new Vector3(-2, -17, 0), new Vector3(-1, -14, 0.4),
        new Vector3(-radius, 6, -radius), new Vector3(radius, 9, radius));
      system.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
      system.minScaleY = 12;
      system.maxScaleY = 20;
      system.color1 = new Color4(0.5, 0.8, 1, 0.7);
      system.color2 = new Color4(0.85, 0.95, 1, 0.5);
      system.colorDead = new Color4(0.6, 0.84, 1, 0.18);
      system.minLifeTime = 0.48;
      system.maxLifeTime = 0.65;
      system.minSize = 0.02;
      system.maxSize = 0.04;
      break;
    case "glacial":
      system.createBoxEmitter(new Vector3(-1.4, -2.2, -0.7), new Vector3(0.3, -1.1, 0.7),
        new Vector3(-radius, 3, -radius), new Vector3(radius, 7, radius));
      system.color1 = new Color4(1, 1, 1, 0.95);
      system.color2 = new Color4(0.72, 0.88, 1, 0.85);
      system.colorDead = new Color4(0.9, 0.95, 1, 0);
      system.minLifeTime = 2.5;
      system.maxLifeTime = 5;
      system.minSize = 0.055;
      system.maxSize = 0.16;
      break;
    case "desert":
      // Emit upwind so the dust blows across the play area at ankle height.
      system.createBoxEmitter(new Vector3(6, 0, -1), new Vector3(11, 0.8, 1),
        new Vector3(-radius - 6, 0.15, -radius), new Vector3(radius - 6, 1.4, radius));
      system.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
      system.minScaleY = 2;
      system.maxScaleY = 5;
      system.color1 = new Color4(1, 0.76, 0.39, 0.48);
      system.color2 = new Color4(0.85, 0.49, 0.2, 0.25);
      system.colorDead = new Color4(0.95, 0.7, 0.42, 0);
      system.minLifeTime = 0.7;
      system.maxLifeTime = 1.7;
      system.minSize = 0.06;
      system.maxSize = 0.32;
      break;
  }

  const forward = Vector3.Forward(scene.useRightHandedSystem);
  const maxRate = capacity * 2 / (system.minLifeTime + system.maxLifeTime);
  let running = false;
  return {
    update(intensity, paused) {
      const camera = scene.activeCamera;
      if (paused || !camera) {
        system.updateSpeed = 0;
        return;
      }
      if (!(intensity > 0)) {
        if (running) {
          system.stop();
          system.reset();
          running = false;
        }
        return;
      }
      camera.getDirectionToRef(forward, origin);
      origin.scaleInPlace(radius * 0.55).addInPlace(camera.globalPosition);
      origin.y = 0;
      system.emitRate = maxRate * Math.min(1, intensity);
      system.updateSpeed = 1 / 60; // Babylon scales this by the frame duration relative to 60 Hz.
      if (!running) {
        system.start();
        running = true;
      }
    },
    dispose() {
      system.dispose(true);
    },
  };
}

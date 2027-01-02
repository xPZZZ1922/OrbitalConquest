// Particle effects shared by the ground and space missions.
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import "@babylonjs/core/Particles/particleSystemComponent";
import type { Scene } from "@babylonjs/core/scene";

/** Fireballs, sparks, smoke and spinning wreckage. */
export function createExplosions(scene: Scene) {
  const spark = new DynamicTexture("spark", { width: 64, height: 64 }, scene, false);
  const ctx = spark.getContext() as CanvasRenderingContext2D;
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.4, "rgba(255,255,255,0.7)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  spark.hasAlpha = true;
  spark.update();

  /** Runs `step` every frame with the age in seconds, for `seconds`. */
  const during = (seconds: number, step: (age: number, dt: number) => void, done: () => void) => {
    let age = 0;
    const observer = scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(50, scene.getEngine().getDeltaTime()) / 1000;
      age += dt;
      step(age, dt);
      if (age < seconds) return;
      scene.onBeforeRenderObservable.remove(observer);
      done();
    });
  };

  function burst(at: Vector3, count: number, size: number, speed: number, seconds: number) {
    const system = new ParticleSystem("burst", count, scene);
    system.particleTexture = spark;
    system.emitter = at.clone();
    system.createSphereEmitter(0.4 * size);
    system.color1 = new Color4(1, 0.85, 0.4, 1);
    system.color2 = new Color4(1, 0.35, 0.08, 1);
    system.colorDead = new Color4(0.25, 0.05, 0.02, 0);
    system.minSize = 0.2 * size;
    system.maxSize = 1.4 * size;
    system.minLifeTime = seconds * 0.4;
    system.maxLifeTime = seconds;
    system.minEmitPower = speed * 0.3;
    system.maxEmitPower = speed;
    system.blendMode = ParticleSystem.BLENDMODE_ONEONE;
    system.manualEmitCount = count;
    system.start();
    // The texture is shared, so it stays.
    during(seconds + 0.2, () => {}, () => system.dispose(false));
  }

  function glowing(color: Color3) {
    const material = new StandardMaterial("blast", scene);
    material.emissiveColor = color;
    material.disableLighting = true;
    return material;
  }

  return {
    /** A shot striking home. */
    hit: (at: Vector3, size = 0.5, speed = 9) => burst(at, 24, size, speed, 0.35),

    /** A trail of smoke left behind `at`, which is followed as it moves. */
    smoke(at: Vector3) {
      const system = new ParticleSystem("smoke", 120, scene);
      system.particleTexture = spark;
      system.emitter = at;
      system.createSphereEmitter(0.3);
      system.color1 = new Color4(0.45, 0.42, 0.4, 0.55);
      system.color2 = new Color4(0.25, 0.22, 0.22, 0.45);
      system.colorDead = new Color4(0.1, 0.1, 0.1, 0);
      system.minSize = 0.4;
      system.maxSize = 1.3;
      system.minLifeTime = 0.5;
      system.maxLifeTime = 1.1;
      system.minEmitPower = 0.2;
      system.maxEmitPower = 1;
      system.emitRate = 45;
      system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      system.start();
      return {
        stop() {
          system.stop();
          during(1.2, () => {}, () => system.dispose(false));
        },
      };
    },

    fire(at: Vector3) {
      const system = new ParticleSystem("hullFire",36,scene);
      system.particleTexture = spark;
      system.emitter = at;
      system.createSphereEmitter(.33);
      system.color1 = new Color4(1,.54,.05,1);
      system.color2 = new Color4(1,.17,.02,.94);
      system.colorDead = new Color4(.28,.025,.01,0);
      system.minSize = .33;
      system.maxSize = .9;
      system.minLifeTime = .08;
      system.maxLifeTime = .22;
      system.emitRate = 88;
      system.blendMode = ParticleSystem.BLENDMODE_ONEONE;
      system.start();
      return {stop:()=>system.dispose(false)};
    },

    shedPlate(at: Vector3, hull: PBRMaterial) {
      const piece = MeshBuilder.CreateBox("plate",{width:.58,height:.06,depth:.47},scene);
      piece.material = hull;
      piece.position.copyFrom(at);
      piece.isPickable = false;
      const velocity = new Vector3(Math.random()<.5?-6:6,2,-4);
      during(1.2,(age,dt)=>{
        piece.position.addInPlace(velocity.scale(dt));
        piece.rotation.z += 5*dt;
        piece.rotation.y += 3*dt;
        piece.visibility = Math.min(1,(1.2-age)*3);
      },()=>piece.dispose());
    },

    destroy(at: Vector3, hull: PBRMaterial) {
      burst(at, 260, 1.8, 16, 1.1);
      const flash = MeshBuilder.CreateSphere("flash", { diameter: 2.5, segments: 12 }, scene);
      flash.position.copyFrom(at);
      flash.material = glowing(new Color3(1, 0.7, 0.3));
      during(0.35, (age) => {
        flash.scaling.setAll(1 + age * 9);
        flash.visibility = Math.max(0, 0.9 - age * 2.6);
      }, () => flash.dispose(false, true));

      const pieces: Array<{ mesh: Mesh; velocity: Vector3; spin: Vector3 }> = Array.from({ length: 14 }, () => {
        const mesh = MeshBuilder.CreateBox("wreck", { width: 0.15 + Math.random() * 0.8, height: 0.08, depth: 0.2 + Math.random() * 0.5 }, scene);
        mesh.position.copyFrom(at);
        mesh.material = hull;
        const random = () => Math.random() * 2 - 1;
        return {
          mesh,
          velocity: new Vector3(random(), random(), random()).normalize().scale(5 + Math.random() * 9),
          spin: new Vector3(random(), random(), random()).scale(8),
        };
      });
      during(
        1.8,
        (age, dt) => {
          for (const piece of pieces) {
            piece.mesh.position.addInPlace(piece.velocity.scale(dt));
            piece.mesh.rotation.addInPlace(piece.spin.scale(dt));
            piece.mesh.visibility = Math.min(1, (1.8 - age) / 0.6);
          }
        },
        () => pieces.forEach((piece) => piece.mesh.dispose())
      );
    },
  };
}

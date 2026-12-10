// Detailed ship models (Grab3D, CC0 — see public/assets/realistic/CREDITS.md), engine trails and explosions.
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TrailMesh } from "@babylonjs/core/Meshes/trailMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import "@babylonjs/core/Particles/particleSystemComponent";
import type { Scene } from "@babylonjs/core/scene";

const ROOT = "/assets/realistic/ships/";
/** From nose to tail, once in the game. */
const SHIP_LENGTH = 4.2;
/** Where the two engines of the model end, from the ship's centre. */
const ENGINES = [-0.66, 0.66].map((x) => new Vector3(x, -0.15, -1.6));

/** Replaces the shape-built figures by the model once it has arrived; phones get the light one. */
export function createShipyard(scene: Scene, light: boolean) {
  let model: Promise<AssetContainer> | null = null;

  return function dress(ship: TransformNode, flame: StandardMaterial, tint: Color3 | null) {
    const shapes = ship.getChildMeshes(true);
    const flames = shapes.filter((mesh) => mesh.name.endsWith("-flame"));

    // ---- Engine trails ----
    const trailMaterial = new StandardMaterial(`${ship.name}-trailGlow`, scene);
    trailMaterial.emissiveColor = flame.emissiveColor;
    trailMaterial.disableLighting = true;
    trailMaterial.alpha = 0.35;
    const trails = ENGINES.map((position, i) => {
      const nozzle = new TransformNode(`${ship.name}-nozzle${i}`, scene);
      nozzle.parent = ship;
      nozzle.position.copyFrom(position);
      nozzle.computeWorldMatrix(true);
      const trail = new TrailMesh(`${ship.name}-trail${i}`, nozzle, scene, { diameter: 0.14, length: 22 });
      trail.material = trailMaterial;
      trail.isPickable = false;
      trail.alwaysSelectAsActiveMesh = true;
      return trail;
    });
    ship.onDisposeObservable.add(() => {
      for (const trail of trails) trail.dispose();
      trailMaterial.dispose();
    });

    model ??= LoadAssetContainerAsync(`${ROOT}${light ? "low-poly-spaceship" : "spaceship"}.glb`, scene);
    model
      .then((container) => {
        if (scene.isDisposed || ship.isDisposed()) return;
        const copy = container.instantiateModelsToScene((name) => `${ship.name}-${name}`, false, { doNotInstantiate: true });
        const holder = new TransformNode(`${ship.name}-model`, scene);
        for (const node of copy.rootNodes) node.parent = holder;
        const meshes = holder.getChildMeshes();
        holder.computeWorldMatrix(true);
        for (const mesh of meshes) mesh.computeWorldMatrix(true);
        const { min, max } = holder.getHierarchyBoundingVectors(true);
        const scale = SHIP_LENGTH / Math.max(0.001, max.x - min.x);
        // The model is built nose along x; the game flies along z.
        const turned = new TransformNode(`${ship.name}-turned`, scene);
        holder.parent = turned;
        holder.position = min.add(max).scale(-0.5);
        turned.scaling.setAll(scale);
        turned.rotation.y = -Math.PI / 2;
        turned.parent = ship;

        const original = meshes.find((m) => m.material)?.material;
        if (tint && original instanceof PBRMaterial) {
          const painted = original.clone(`${ship.name}-paint`);
          painted.albedoColor = tint;
          painted.emissiveColor = tint.scale(0.04);
          for (const mesh of meshes) if (mesh.material) mesh.material = painted;
        }
        for (const mesh of meshes) mesh.isPickable = false;
        for (const mesh of shapes) if (!flames.includes(mesh)) mesh.setEnabled(false);
        flames.forEach((mesh, i) => mesh.position.copyFrom(ENGINES[i % ENGINES.length]));
      })
      .catch((error: unknown) => console.warn("[space] ship model failed to load", error));
  };
}

/** Fireballs, sparks and spinning wreckage. */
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
    /** A laser striking a hull. */
    hit: (at: Vector3) => burst(at, 24, 0.5, 9, 0.35),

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

// Detailed ship models (Grab3D, CC0 — see public/assets/realistic/CREDITS.md), and engine trails.
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TrailMesh } from "@babylonjs/core/Meshes/trailMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { loadModel } from "./loading";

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

    model ??= loadModel(`${ROOT}${light ? "low-poly-spaceship" : "spaceship"}.glb`, scene);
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

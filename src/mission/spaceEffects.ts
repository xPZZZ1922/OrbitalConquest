// Detailed ship models (Grab3D, CC0 — see public/assets/realistic/CREDITS.md), and engine trails.
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { paintPanel, readLivery } from "./livery";
import { buildHull } from "./shipHulls";
import type { SpaceFoe } from "./missions";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TrailMesh } from "@babylonjs/core/Meshes/trailMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { loadModel } from "./loading";

const ROOT = "assets/realistic/ships/";
/** From nose to tail, once in the game. */
const SHIP_LENGTH = 4.2;
/** Where the two engines of the model end, from the ship's centre. */
const ENGINES = [-0.66, 0.66].map((x) => new Vector3(x, -0.15, -1.6));

/** Replaces the shape-built figures by the model once it has arrived; phones get the light one. */
export function createShipyard(scene: Scene, light: boolean) {
  const models = new Map<string, Promise<AssetContainer>>();
  const titanium = new StandardMaterial("gunmetal", scene);
  titanium.diffuseColor = new Color3(0.19, 0.26, 0.36);
  titanium.specularColor = new Color3(0.68, 0.79, 0.93);

  return function dress(ship: TransformNode, flame: StandardMaterial, tint: Color3 | null,
    role: SpaceFoe | "player" | "cargo" | "mothership") {
    const shapes = ship.getChildMeshes(true);
    const flames = shapes.filter((mesh) => mesh.name.endsWith("-flame"));
    const custom = role !== "player" && role !== "fighter";
    if (custom) {
      for (const mesh of shapes) if (!flames.includes(mesh)) mesh.dispose();
      buildHull(ship, role, tint ?? Color3.White(), light);
      flames.forEach((mesh, i) => mesh.position.copyFrom(ENGINES[i]));
    }
    // Matched wing cannons and illuminated exhaust collars on the command fighter.
    if (role === "player") {
      const paint = new DynamicTexture("wingPanels",128,scene,true);
      paintPanel(paint.getContext() as CanvasRenderingContext2D,readLivery());
      paint.update();
      const decal = new StandardMaterial("wingLivery",scene);
      decal.diffuseTexture = paint;
      decal.emissiveTexture = paint;
      decal.emissiveColor.set(.34,.34,.34);
      for (const side of [-1, 1]) {
        // The rail supports the panel on both the low-poly and detailed hulls.
        const brace = MeshBuilder.CreateBox("railBrace",{width:.94,height:.12,depth:.39},scene);
        brace.parent = ship;
        brace.position.set(side*1.03,-.065,-.82);
        brace.material = titanium;
        brace.isPickable = false;
        const panel = MeshBuilder.CreateBox("wingPanel",{width:.49,height:.075,depth:.53},scene);
        panel.material = decal;
        panel.parent = ship;
        panel.position.set(side*1.25,.025,-.84);
        panel.rotation.x = -.2;
        panel.isPickable = false;
        const tube = (id: string, x: number, y: number, z: number, length: number, diameter: number, glow = false) => {
          const mesh = MeshBuilder.CreateCylinder(id, { height: length, diameter, tessellation: 12 }, scene);
          mesh.parent = ship;
          mesh.position.set(side * x, y, z);
          mesh.rotation.x = Math.PI / 2;
          mesh.material = glow ? flame : titanium;
          mesh.isPickable = false;
        };
        tube("rail", 1.45, -0.16, -0.23, 1.55, 0.16);
        tube("cannon", 1.45, -0.16, 0.85, 0.78, 0.09);
        tube("railLight", 1.45, -0.16, -1.02, 0.06, 0.13, true);
        tube("exhaust", 0.66, -0.15, -1.78, 0.6, 0.39);
        tube("collar", 0.66, -0.15, -2.09, 0.04, 0.32, true);
      }
    }

    // ---- Engine trails ----
    const trailMaterial = new StandardMaterial(`${ship.name}-trailGlow`, scene);
    trailMaterial.emissiveColor = flame.emissiveColor;
    trailMaterial.disableLighting = true;
    trailMaterial.alpha = 0.35;
    const trails = ENGINES.map((position, i) => {
      const nozzle = new TransformNode(`${ship.name}-nozzle${i}`, scene);
      nozzle.parent = ship;
      nozzle.position.copyFrom(position);
      if (role === "player") nozzle.position.z = -2.12;
      nozzle.computeWorldMatrix(true);
      const trail = new TrailMesh(`${ship.name}-trail${i}`, nozzle, scene, { diameter: role === "mothership" ? 0.85 : 0.14, length: light ? 10 : 22 });
      trail.material = trailMaterial;
      trail.isPickable = false;
      trail.alwaysSelectAsActiveMesh = true;
      return trail;
    });
    ship.onDisposeObservable.add(() => {
      for (const trail of trails) trail.dispose();
      trailMaterial.dispose();
    });

    if (custom) return;
    // Keep the dense model for the player's close chase camera.
    const url = `${ROOT}${light || role === "fighter" ? "low-poly-spaceship" : "spaceship"}.glb`;
    const model = models.get(url) ?? loadModel(url, scene);
    models.set(url, model);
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
        if (role==="player" && tint) {
          // Keep the individual model textures, particularly the cockpit glass.
          const clones = new Map<PBRMaterial,PBRMaterial>();
          for (const mesh of meshes) {
            const mat = mesh.material;
            if (!(mat instanceof PBRMaterial) || mat.alpha < 1) continue;
            if (!clones.has(mat)) {
              const colored = mat.clone(mat.name+"-livery");
              colored.albedoColor = mat.albedoColor.multiply(tint);
              clones.set(mat,colored);
            }
            mesh.material = clones.get(mat)!;
          }
        } else if (tint && original instanceof PBRMaterial) {
          const painted = original.clone(`${ship.name}-paint`);
          ship.onDisposeObservable.addOnce(() => painted.dispose());
          painted.albedoColor = tint;
          painted.emissiveColor = tint.scale(0.04);
          for (const mesh of meshes) if (mesh.material) mesh.material = painted;
        }
        for (const mesh of meshes) mesh.isPickable = false;
        for (const mesh of shapes) if (!flames.includes(mesh)) mesh.dispose();
        if (role === "fighter") flames.forEach((mesh, i) => mesh.position.copyFrom(ENGINES[i]));
      })
      .catch((error: unknown) => console.warn("[space] ship model failed to load", error));

    if (role === "player") {
      let power = 0.25;
      return (throttle: number, dt: number) => {
        power += (throttle - power) * (1 - Math.exp(-9 * dt));
        trailMaterial.alpha = 0.15 + power * 0.42;
        for (let i = 0; i < flames.length; i++) {
          const jet = flames[i];
          jet.scaling.z = 1 + power * 4;
          jet.position.set(ENGINES[i].x, -0.15, -2.09 - 0.13 * jet.scaling.z);
        }
      };
    }
  };
}

// Dresses a character as a scanned-looking astronaut (Grab3D, CC0 — see public/assets/realistic/CREDITS.md).
// The primitive figure stays underneath until the model has arrived, and if it never does.
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Animations/animatable";
import type { Character } from "./characters";

const FILE = "/assets/realistic/astronaut/astronaut.glb";
/** The hitbox is 2 units tall and centred. */
const HEIGHT = 2;

export interface Suit {
  /** Multiplies the suit's own colours. */
  tint: Color3;
  /** Ring on the ground, so that friend and foe stay readable at a distance. */
  ring: Color3;
}

export const SUITS = {
  player: { tint: new Color3(1, 1, 1), ring: new Color3(0.1, 0.85, 1) },
  melee: { tint: new Color3(0.62, 0.05, 0.04), ring: new Color3(1, 0.25, 0.1) },
  ranged: { tint: new Color3(0.26, 0.07, 0.55), ring: new Color3(0.8, 0.3, 1) },
  boss: { tint: new Color3(0.22, 0.15, 0.03), ring: new Color3(1, 0.75, 0.1) },
} satisfies Record<string, Suit>;

export function createWardrobe(scene: Scene, shadows: ShadowGenerator) {
  let model: Promise<AssetContainer> | null = null;

  return function dress(character: Character, suit: Suit, armed: boolean) {
    const { hitbox } = character;
    const primitives = hitbox.getChildMeshes();
    const name = `astronaut-${hitbox.name}`;
    model ??= LoadAssetContainerAsync(FILE, scene);
    model
      .then((container) => {
        if (scene.isDisposed || hitbox.isDisposed()) return;
        const copy = container.instantiateModelsToScene((node) => `${name}-${node}`, false);
        const holder = new TransformNode(name, scene);
        for (const node of copy.rootNodes) node.parent = holder;

        const meshes = holder.getChildMeshes();
        holder.computeWorldMatrix(true);
        const bounds = holder.getHierarchyBoundingVectors(true);
        const scale = HEIGHT / Math.max(0.001, bounds.max.y - bounds.min.y);
        holder.scaling.setAll(scale);
        holder.position.y = -HEIGHT / 2 - bounds.min.y * scale;
        holder.parent = hitbox;

        const material = (meshes.find((m) => m.material)?.material as PBRMaterial | undefined)?.clone(`${name}-suit`);
        if (material) {
          material.albedoColor = suit.tint;
          // A faint glow of the uniform colour, so that dark suits stay visible at night.
          if (suit !== SUITS.player) material.emissiveColor = suit.tint.scale(0.12);
        }
        for (const mesh of meshes) {
          if (material && mesh.material) mesh.material = material;
          mesh.isPickable = false;
          mesh.receiveShadows = true;
          // Skinned bounds don't follow the pose, which would make limbs vanish at the screen's edge.
          mesh.alwaysSelectAsActiveMesh = true;
          shadows.addShadowCaster(mesh);
        }
        for (const mesh of primitives) mesh.setEnabled(false);

        const ring = MeshBuilder.CreateTorus(`${name}-ring`, { diameter: 1.3, thickness: 0.05, tessellation: 32 }, scene);
        const glow = new StandardMaterial(`${name}-ringGlow`, scene);
        glow.emissiveColor = suit.ring;
        glow.disableLighting = true;
        ring.material = glow;
        ring.isPickable = false;
        ring.parent = hitbox;
        ring.position.y = -HEIGHT / 2 + 0.04;

        if (armed) {
          const gun = MeshBuilder.CreateBox(`${name}-gun`, { width: 0.1, height: 0.14, depth: 0.7 }, scene);
          const metal = new PBRMaterial(`${name}-gunMetal`, scene);
          metal.albedoColor = new Color3(0.08, 0.09, 0.1);
          metal.metallic = 0.9;
          metal.roughness = 0.35;
          gun.material = metal;
          gun.isPickable = false;
          gun.parent = hitbox;
          gun.position.set(0.36, 0.05, 0.32);
        }

        const clip = (wanted: string) => copy.animationGroups.find((g) => g.name.endsWith(wanted));
        const gait = clip(suit === SUITS.player ? "run" : "walk");
        for (const group of copy.animationGroups) group.stop();
        // Standing still is the first stride, frozen.
        gait?.start(true);
        gait?.pause();
        let moving = false;
        character.animate = (_dt, walking) => {
          if (!gait || walking === moving) return;
          moving = walking;
          if (walking) gait.play(true);
          else gait.pause();
        };
        hitbox.onDisposeObservable.add(() => {
          for (const group of copy.animationGroups) group.dispose();
        });
      })
      .catch((error: unknown) => console.warn("[astronaut] model failed to load", error));
  };
}

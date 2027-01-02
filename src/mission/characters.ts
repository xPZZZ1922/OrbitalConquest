import type { Material } from "@babylonjs/core/Materials/material";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

export interface CharacterLook {
  armor: PBRMaterial;
  glow: StandardMaterial;
}

export function createLook(scene: Scene, name: string, armor: Color3, glow: Color3): CharacterLook {
  const armorMat = new PBRMaterial(`${name}Armor`, scene);
  armorMat.albedoColor = armor;
  armorMat.metallic = 0.35;
  armorMat.roughness = 0.5;
  armorMat.emissiveColor = armor.scale(0.1);

  const glowMat = new StandardMaterial(`${name}Glow`, scene);
  glowMat.diffuseColor = Color3.Black();
  glowMat.specularColor = Color3.Black();
  glowMat.emissiveColor = glow;
  glowMat.disableLighting = true;
  return { armor: armorMat, glow: glowMat };
}

export interface Character {
  /** Invisible capsule, 2 units tall and centred: move it, aim at it, scale it. */
  hitbox: Mesh;
  /** Swings arms and legs while walking and settles them when standing. */
  animate(dtSeconds: number, walking: boolean): void;
  /** Recoil and muzzle flash, when the figure holds a modelled weapon. */
  fire?(): void;
  /** World position of that weapon's muzzle. */
  muzzle?(): Vector3;
  /** Time into the current blade swing; negative or absent while at rest. */
  swingMs?: number;
  /** Held while the figure sits or lies down. */
  pose?: "sit" | "lie" | "work";
  /** How far the back is raised while lying, in radians; the legs stay flat. */
  recline?: number;
  /** Moves the hands while seated, as over a console. */
  typing?: boolean;
  /** Puts the legs back in the standing pose. */
  rest?(): void;
  /** Where the hand holds the blade, relative to the hitbox. */
  grip?(): Vector3;
}

/** A small articulated low-poly humanoid built from primitives. */
export function createCharacter(scene: Scene, name: string, look: CharacterLook, armed: boolean): Character {
  const hitbox = MeshBuilder.CreateCapsule(name, { height: 2, radius: 0.5 }, scene);
  hitbox.isVisible = false;

  const box = (part: string, size: [number, number, number], position: [number, number, number], parent: TransformNode, material: Material = look.armor) => {
    const mesh = MeshBuilder.CreateBox(`${name}-${part}`, { width: size[0], height: size[1], depth: size[2] }, scene);
    mesh.position.set(...position);
    mesh.material = material;
    mesh.parent = parent;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    return mesh;
  };

  box("torso", [0.62, 0.7, 0.36], [0, 0.2, 0], hitbox);
  box("hips", [0.5, 0.2, 0.3], [0, -0.2, 0], hitbox);
  box("pack", [0.4, 0.5, 0.18], [0, 0.25, -0.27], hitbox);
  box("chestLight", [0.2, 0.08, 0.02], [0, 0.32, 0.19], hitbox, look.glow);

  const head = MeshBuilder.CreateSphere(`${name}-head`, { diameter: 0.46, segments: 6 }, scene);
  head.position.set(0, 0.76, 0);
  head.material = look.armor;
  head.parent = hitbox;
  head.isPickable = false;
  box("visor", [0.3, 0.1, 0.06], [0, 0.78, 0.21], hitbox, look.glow);

  // Each limb hangs from a pivot at the shoulder or hip so rotating the pivot swings it.
  const limb = (part: string, x: number, y: number, length: number, width: number) => {
    const pivot = new TransformNode(`${name}-${part}Pivot`, scene);
    pivot.parent = hitbox;
    pivot.position.set(x, y, 0);
    box(part, [width, length, width], [0, -length / 2, 0], pivot);
    return pivot;
  };
  const leftLeg = limb("leftLeg", -0.15, -0.2, 0.8, 0.2);
  const rightLeg = limb("rightLeg", 0.15, -0.2, 0.8, 0.2);
  const leftArm = limb("leftArm", -0.42, 0.48, 0.66, 0.16);
  const rightArm = limb("rightArm", 0.42, 0.48, 0.66, 0.16);
  if (armed) {
    rightArm.rotation.x = -Math.PI / 2.2; // holds the weapon forward
    box("gun", [0.12, 0.62, 0.14], [0, -0.82, 0], rightArm);
    box("muzzle", [0.08, 0.06, 0.08], [0, -1.15, 0], rightArm, look.glow);
  }

  let phase = 0;
  let swing = 0;
  return {
    hitbox,
    animate(dtSeconds, walking) {
      phase += dtSeconds * 9;
      swing += ((walking ? 0.7 : 0) - swing) * Math.min(1, dtSeconds * 10);
      const angle = Math.sin(phase) * swing;
      leftLeg.rotation.x = angle;
      rightLeg.rotation.x = -angle;
      leftArm.rotation.x = -angle;
      if (!armed) rightArm.rotation.x = angle;
    },
  };
}

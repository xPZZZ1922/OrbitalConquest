// Dresses a character as a scanned-looking astronaut (Grab3D, CC0 — see public/assets/realistic/CREDITS.md).
// The primitive figure stays underneath until the model has arrived, and if it never does.
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Animations/animatable";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import type { Character } from "./characters";

const FILE = "/assets/realistic/astronaut/astronaut.glb";
const BLASTER = "/assets/realistic/blaster/blaster.glb";
const BLASTER_LENGTH = 0.8;
/** The right glove in its bone's own space, as printed by scripts/curl-fingers.mjs: where a handle sits, and its axes. */
const GRIP = new Vector3(2.6186, 11.5668, -7.4);
const FINGERS = new Vector3(0.3834, 0.8945, 0.2298);
const PALM = new Vector3(-0.1069, 0.2902, -0.951);
/** Where each bone should point to hold the weapon: x towards that arm's own side, y up, z ahead. */
const AIM_POSE: Array<[string, string, [number, number, number]]> = [
  ["RightArm", "RightForeArm", [0.55, -0.65, 0.55]],
  ["RightForeArm", "RightHand", [0.05, 0.1, 1]],
  ["LeftArm", "LeftForeArm", [-0.15, -0.6, 0.75]],
  ["LeftForeArm", "LeftHand", [-0.95, 0.15, 0.55]],
];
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
  let weapons: Promise<AssetContainer> | null = null;
  let reflections: HDRCubeTexture | null = null;

  /** Without a photographic sky around them, the suits and weapons need something of their own to reflect. */
  function light(material: PBRMaterial) {
    if (scene.environmentTexture) return;
    reflections ??= new HDRCubeTexture("/assets/realistic/sky_night_2k.hdr", scene, 128, false, true, false, true);
    material.reflectionTexture = reflections;
    material.environmentIntensity = 0.6;
  }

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
          light(material);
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
          weapons ??= LoadAssetContainerAsync(BLASTER, scene);
          weapons.then((blaster) => {
            for (const surface of blaster.materials) if (surface instanceof PBRMaterial) light(surface);
            if (!scene.isDisposed && !hitbox.isDisposed()) equip(scene, character, holder, name, blaster, shadows);
          }).catch((error: unknown) => console.warn("[astronaut] blaster failed to load", error));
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

/** Puts the blaster in the right hand and holds both arms in a firing pose, over the walk cycle. */
function equip(scene: Scene, character: Character, body: TransformNode, name: string, blaster: AssetContainer, shadows: ShadowGenerator) {
  const { hitbox } = character;
  const bones = new Map<string, TransformNode>();
  for (const node of body.getDescendants(false)) {
    if (node instanceof TransformNode) bones.set(node.name.slice(name.length + 1), node);
  }
  const hand = bones.get("RightHand");
  const left = bones.get("LeftArm");
  const right = bones.get("RightArm");
  if (!hand || !left || !right) return;

  const gun = new TransformNode(`${name}-blaster`, scene);
  gun.parent = hitbox;
  const model = new TransformNode(`${name}-blasterModel`, scene);
  const copy = blaster.instantiateModelsToScene((node) => `${name}-gun-${node}`, false);
  for (const node of copy.rootNodes) node.parent = model;
  const meshes = model.getChildMeshes();

  // The model's own axes are unknown: the muzzle tells where forward is, and the handle, which sticks out
  // further from the barrel than the sights do, tells where down is.
  const boundsOf = () => {
    model.computeWorldMatrix(true);
    for (const mesh of meshes) mesh.computeWorldMatrix(true);
    return model.getHierarchyBoundingVectors(true);
  };
  const whole = boundsOf();
  const centre = whole.min.add(whole.max).scale(0.5);
  const tip = meshes.find((m) => m.name.includes("muzzle"))?.getBoundingInfo().boundingBox.centerWorld.clone() ?? centre.add(new Vector3(1, 0, 0));
  const axes = ["x", "y", "z"] as const;
  const towards = tip.subtract(centre);
  const along = axes.reduce((a, b) => (Math.abs(towards[b]) > Math.abs(towards[a]) ? b : a));
  const [first, second] = axes.filter((axis) => axis !== along);
  const upright = whole.max[first] - whole.min[first] > whole.max[second] - whole.min[second] ? first : second;
  const handleSide = whole.max[upright] - tip[upright] > tip[upright] - whole.min[upright] ? 1 : -1;
  const forward = Vector3.Zero();
  forward[along] = Math.sign(towards[along]) || 1;
  const up = Vector3.Zero();
  up[upright] = -handleSide;
  // The inverse of a look rotation sends its direction to -z, hence the negation.
  const turn = Quaternion.Inverse(Quaternion.FromLookDirectionLH(forward.scale(-1), up));

  const length = Math.max(whole.max[along] - whole.min[along], 0.001);
  const scale = BLASTER_LENGTH / length;
  const placed = (point: Vector3) => {
    const result = Vector3.Zero();
    point.subtract(centre).scale(scale).rotateByQuaternionToRef(turn, result);
    return result;
  };
  model.scaling.setAll(scale);
  model.rotationQuaternion = turn;
  const offset = Vector3.Zero();
  centre.scale(-scale).rotateByQuaternionToRef(turn, offset);
  model.position = offset;
  // The handle is the lowest part: measured before parenting, while model space is the weapon's own.
  boundsOf();
  const points: Vector3[] = [];
  for (const mesh of meshes) {
    const data = mesh.getVerticesData("position") ?? [];
    for (let i = 0; i < data.length; i += 3) {
      points.push(Vector3.TransformCoordinates(new Vector3(data[i], data[i + 1], data[i + 2]), mesh.getWorldMatrix()));
    }
  }
  const lowest = Math.min(...points.map((v) => v.y));
  const height = Math.max(...points.map((v) => v.y)) - lowest;
  const low = points.filter((v) => v.y < lowest + height * 0.3);
  const handle = low.reduce((sum, v) => sum.addInPlace(v), Vector3.Zero()).scaleInPlace(1 / Math.max(1, low.length));
  handle.y = lowest + height * 0.28;
  model.parent = gun;
  for (const mesh of meshes) {
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    shadows.addShadowCaster(mesh);
  }

  const muzzle = new TransformNode(`${name}-muzzle`, scene);
  muzzle.parent = gun;
  muzzle.position = placed(tip);
  muzzle.position.z += 0.06;
  const flash = MeshBuilder.CreateSphere(`${name}-flash`, { diameter: 0.3, segments: 6 }, scene);
  const flashGlow = new StandardMaterial(`${name}-flashGlow`, scene);
  flashGlow.emissiveColor = new Color3(0.55, 0.95, 1);
  flashGlow.disableLighting = true;
  flash.material = flashGlow;
  flash.parent = muzzle;
  flash.isPickable = false;
  flash.isVisible = false;

  let kick = 0;
  character.fire = () => {
    kick = 1;
    flash.rotation.z = Math.random() * Math.PI;
    flash.scaling.set(0.7 + Math.random() * 0.6, 0.7 + Math.random() * 0.6, 1.6);
  };
  character.muzzle = () => {
    muzzle.computeWorldMatrix(true);
    return muzzle.getAbsolutePosition().clone();
  };

  // Which side of the body each arm is on, as the loader may mirror the model.
  hitbox.computeWorldMatrix(true);
  const toBody = Matrix.Invert(hitbox.getWorldMatrix());
  const sideX = (node: TransformNode) => Vector3.TransformCoordinates(node.computeWorldMatrix(true).getTranslation(), toBody).x;
  const rightSide = Math.sign(sideX(right) - sideX(left)) || 1;

  const observer = scene.onAfterAnimationsObservable.add(() => {
    const frame = hitbox.getWorldMatrix();
    for (const [boneName, childName, [x, y, z]] of AIM_POSE) {
      const bone = bones.get(boneName);
      const child = bones.get(childName);
      if (!bone?.parent || !child || !bone.rotationQuaternion) continue;
      const side = boneName.startsWith("Right") ? rightSide : -rightSide;
      bone.computeWorldMatrix(true);
      child.computeWorldMatrix(true);
      // Both directions in the parent's own space, where a plain rotation takes one to the other.
      const toParent = Matrix.Invert((bone.parent as TransformNode).computeWorldMatrix(true));
      const current = Vector3.TransformNormal(child.getAbsolutePosition().subtract(bone.getAbsolutePosition()), toParent).normalize();
      const wanted = Vector3.TransformNormal(Vector3.TransformNormal(new Vector3(x * side, y, z), frame), toParent).normalize();
      const swing = Quaternion.Identity();
      Quaternion.FromUnitVectorsToRef(current, wanted, swing);
      swing.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion);
      bone.computeWorldMatrix(true);
    }
    // Wrist: fingers ahead first, then a roll around them so the palm closes on the handle from the side.
    if (hand.rotationQuaternion && hand.parent) {
      const toParent = Matrix.Invert((hand.parent as TransformNode).computeWorldMatrix(true));
      for (const [axis, [x, y, z]] of [[FINGERS, [0, 0.1, 1]], [PALM, [-rightSide, 0, 0]], [FINGERS, [0, 0.1, 1]]] as const) {
        const world = hand.computeWorldMatrix(true);
        const current = Vector3.TransformNormal(Vector3.TransformNormal(axis, world), toParent).normalize();
        const wanted = Vector3.TransformNormal(Vector3.TransformNormal(new Vector3(x, y, z), frame), toParent).normalize();
        const swing = Quaternion.Identity();
        Quaternion.FromUnitVectorsToRef(current, wanted, swing);
        swing.multiplyToRef(hand.rotationQuaternion, hand.rotationQuaternion);
      }
    }
    hand.computeWorldMatrix(true);
    kick = Math.max(0, kick - scene.getEngine().getDeltaTime() / 130);
    const grip = Vector3.TransformCoordinates(Vector3.TransformCoordinates(GRIP, hand.getWorldMatrix()), Matrix.Invert(frame));
    gun.position.set(grip.x - handle.x, grip.y - handle.y, grip.z - handle.z - kick * 0.14);
    gun.rotation.x = -kick * 0.22;
    flash.isVisible = kick > 0.55;
  });
  hitbox.onDisposeObservable.add(() => scene.onAfterAnimationsObservable.remove(observer));
}

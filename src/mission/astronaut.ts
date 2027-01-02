import { barrel, weaponModel, type WeaponId } from "./weaponModel";
// Dresses a character as a scanned-looking astronaut (Grab3D, CC0 — see public/assets/realistic/CREDITS.md).
// The primitive figure stays underneath until the model has arrived, and if it never does.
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
import { loadModel } from "./loading";
import { flightSuitTint } from "./flightSuit";
import { blend, swingPose } from "./blade";
import "@babylonjs/core/Animations/animatable";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import type { Character } from "./characters";

const FILE = "assets/realistic/astronaut/astronaut.glb";
const BLASTER = "assets/realistic/blaster/blaster.glb";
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
  ally: { tint: new Color3(0.2, 0.75, 0.85), ring: new Color3(0.2, 1, 0.95) },
  player: { tint: new Color3(1, 1, 1), ring: new Color3(0.1, 0.85, 1) },
  melee: { tint: new Color3(0.62, 0.05, 0.04), ring: new Color3(1, 0.25, 0.1) },
  ranged: { tint: new Color3(0.26, 0.07, 0.55), ring: new Color3(0.8, 0.3, 1) },
  shield: { tint: new Color3(0.05, 0.14, 0.5), ring: new Color3(0.2, 0.5, 1) },
  bomber: { tint: new Color3(0.75, 0.32, 0.02), ring: new Color3(1, 0.6, 0) },
  sniper: { tint: new Color3(0.03, 0.3, 0.12), ring: new Color3(0.2, 1, 0.45) },
  boss: { tint: new Color3(0.22, 0.15, 0.03), ring: new Color3(1, 0.75, 0.1) },
} satisfies Record<string, Suit>;

export function createWardrobe(scene: Scene, shadows: ShadowGenerator, prefilter = true) {
  let model: Promise<AssetContainer> | null = null;
  let weapons: Promise<AssetContainer> | null = null;
  let reflections: HDRCubeTexture | null = null;

  /** Without a photographic sky around them, the suits and weapons need something of their own to reflect. */
  function light(material: PBRMaterial) {
    if (scene.environmentTexture) return;
    reflections ??= new HDRCubeTexture("assets/realistic/sky_night_2k.hdr", scene, 128, false, true, false, prefilter);
    material.reflectionTexture = reflections;
    material.environmentIntensity = 0.6;
  }

  return function dress(character: Character, suit: Suit, armed: boolean, selected?: () => WeaponId) {
    const { hitbox } = character;
    const primitives = hitbox.getChildMeshes();
    const name = `astronaut-${hitbox.name}`;
    // The loader starts the walk clip on the source: stop it there, or figures dressed later would copy a mid-stride pose.
    model ??= loadModel(FILE, scene).then((container) => {
      for (const group of container.animationGroups) group.stop();
      return container;
    });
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
          material.albedoColor = suit === SUITS.player ? flightSuitTint() : suit.tint;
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

        if (armed && selected) {
          equip(scene, character, holder, name, undefined, shadows, selected);
        } else if (armed) {
          weapons ??= loadModel(BLASTER, scene);
          weapons.then((blaster) => {
            for (const surface of blaster.materials) if (surface instanceof PBRMaterial) light(surface);
            if (!scene.isDisposed && !hitbox.isDisposed()) equip(scene, character, holder, name, blaster, shadows);
          }).catch((error: unknown) => console.warn("[astronaut] blaster failed to load", error));
        }

        if (suit === SUITS.melee || suit === SUITS.shield || suit === SUITS.boss) wield(scene, character, holder, name);

        const clip = (wanted: string) => copy.animationGroups.find((g) => g.name.endsWith(wanted));
        const gait = clip(suit === SUITS.player ? "run" : "walk");
        for (const group of copy.animationGroups) group.stop();
        // The model has only locomotion clips. Keep its planted bind pose for idle.
        const legs = [...bonesOf(holder, name)]
          .filter(([key]) => /^(Hips|Spine.*|(Left|Right)(UpLeg|Leg|Foot|Toe.*))$/.test(key))
          .map(([, bone]) => ({bone, position: bone.position.clone(), rotation: bone.rotationQuaternion?.clone()}));
        function stand() {
          gait?.goToFrame(gait.from);
          gait?.pause();
          for (const {bone, position, rotation} of legs) {
            bone.position.copyFrom(position);
            if (rotation) bone.rotationQuaternion?.copyFrom(rotation);
          }
        }
        gait?.start(true);
        stand();
        character.rest = stand;
        settle(scene, character, holder, name);
        let moving = false;
        character.animate = (_dt, walking) => {
          if (!gait || walking === moving) return;
          moving = walking;
          if (walking) gait.play(true);
          else stand();
        };
        hitbox.onDisposeObservable.add(() => {
          for (const group of copy.animationGroups) group.dispose();
        });
      })
      .catch((error: unknown) => console.warn("[astronaut] model failed to load", error));
  };
}

/** Arms and legs of a figure sitting or lying down, over whatever the weapon pose asked for. */
function settle(scene: Scene, character: Character, body: TransformNode, name: string) {
  const { hitbox } = character;
  const bones = bonesOf(body, name);
  const right = bones.get("RightArm"), left = bones.get("LeftArm");
  if (!right || !left) return;
  const side = rightSideOf(hitbox, right, left);
  const observer = scene.onAfterAnimationsObservable.add(() => {
    const ring = scene.getMeshByName(`${name}-ring`);
    if (ring) ring.isVisible = !character.pose;
    if (!character.pose) return;
    const frame = hitbox.getWorldMatrix();
    const sitting = character.pose === "sit";
    // Hands forward at a seat or a console, tapping away.
    const busy = sitting || character.pose === "work";
    const tap = (phase: number) => (character.pose === "work" || character.typing ? 0.09 * Math.sin(performance.now() / 130 + phase) : 0);
    for (const [prefix, sign] of [["Right", side], ["Left", -side]] as const) {
      const point = (from: string, to: string, x: number, y: number, z: number) => {
        const bone = bones.get(prefix + from), child = bones.get(prefix + to);
        if (bone && child) pointBone(bone, child, new Vector3(x * sign, y, z), frame);
      };
      point("Arm", "ForeArm", 0.22, -1, 0.05);
      point("ForeArm", "Hand", busy ? -0.12 : 0, busy ? -0.45 + tap(sign * 1.7) : -1, busy ? 0.9 : 0.02);
      const raised = sitting ? 0 : character.recline ?? 0;
      if (sitting) {
        point("UpLeg", "Leg", 0.14, -0.08, 1);
        point("Leg", "Foot", 0.04, -1, 0.05);
      } else if (raised) {
        // Bent at the hips: level legs under a raised back.
        for (const [from, to] of [["UpLeg", "Leg"], ["Leg", "Foot"]] as const)
          point(from, to, 0.05, -Math.cos(raised), Math.sin(raised));
      }
    }
  });
  hitbox.onDisposeObservable.add(() => scene.onAfterAnimationsObservable.remove(observer));
}

/** Points a bone at `direction` (in the body's frame), on top of whatever its animation did. */
function pointBone(bone: TransformNode, child: TransformNode, direction: Vector3, frame: Matrix) {
  if (!bone.parent || !bone.rotationQuaternion) return;
  bone.computeWorldMatrix(true);
  child.computeWorldMatrix(true);
  // Both directions in the parent's own space, where a plain rotation takes one to the other.
  const toParent = Matrix.Invert((bone.parent as TransformNode).computeWorldMatrix(true));
  const current = Vector3.TransformNormal(child.getAbsolutePosition().subtract(bone.getAbsolutePosition()), toParent).normalize();
  const wanted = Vector3.TransformNormal(Vector3.TransformNormal(direction, frame), toParent).normalize();
  const swing = Quaternion.Identity();
  Quaternion.FromUnitVectorsToRef(current, wanted, swing);
  swing.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion);
  bone.computeWorldMatrix(true);
}

function bonesOf(body: TransformNode, name: string) {
  const bones = new Map<string, TransformNode>();
  for (const node of body.getDescendants(false)) {
    if (node instanceof TransformNode) bones.set(node.name.slice(name.length + 1), node);
  }
  return bones;
}

/** +1 when the right arm lies towards the body's +x, as the loader may mirror the model. */
function rightSideOf(hitbox: TransformNode, right: TransformNode, left: TransformNode) {
  hitbox.computeWorldMatrix(true);
  const toBody = Matrix.Invert(hitbox.getWorldMatrix());
  const sideX = (node: TransformNode) => Vector3.TransformCoordinates(node.computeWorldMatrix(true).getTranslation(), toBody).x;
  return Math.sign(sideX(right) - sideX(left)) || 1;
}

/** The blade arm of a melee fighter: it follows the swing the mission times. */
function wield(scene: Scene, character: Character, body: TransformNode, name: string) {
  const { hitbox } = character;
  const bones = bonesOf(body, name);
  const [arm, fore, hand, left] = ["RightArm", "RightForeArm", "RightHand", "LeftArm"].map((bone) => bones.get(bone));
  if (!arm || !fore || !hand || !left) return;
  const side = rightSideOf(hitbox, arm, left);
  const held = new Vector3(0.45, -0.1, 0.3);
  character.grip = () => held;

  const observer = scene.onAfterAnimationsObservable.add(() => {
    const frame = hitbox.getWorldMatrix();
    const pose = swingPose(character.swingMs);
    const upper = blend(pose, [0.45, 0.55, -0.15], [0.35, -0.75, 0.4], [0.1, -0.25, 0.95]);
    const lower = blend(pose, [0, 0.9, -0.4], [0, -0.1, 1], [-0.4, -0.4, 0.85]);
    pointBone(arm, fore, new Vector3(upper[0] * side, upper[1], upper[2]), frame);
    pointBone(fore, hand, new Vector3(lower[0] * side, lower[1], lower[2]), frame);
    hand.computeWorldMatrix(true);
    Vector3.TransformCoordinatesToRef(Vector3.TransformCoordinates(GRIP, hand.getWorldMatrix()), Matrix.Invert(frame), held);
  });
  hitbox.onDisposeObservable.add(() => scene.onAfterAnimationsObservable.remove(observer));
}

/** Puts the blaster in the right hand and holds both arms in a firing pose, over the walk cycle. */
function equip(scene: Scene, character: Character, body: TransformNode, name: string, blaster: AssetContainer | undefined, shadows: ShadowGenerator, selected?: () => WeaponId) {
  const { hitbox } = character;
  const bones = bonesOf(body, name);
  const hand = bones.get("RightHand");
  const left = bones.get("LeftArm");
  const right = bones.get("RightArm");
  if (!hand || !left || !right) return;

  const gun = new TransformNode(`${name}-blaster`, scene);
  gun.parent = hitbox;
  const handle = Vector3.Zero();
  let current: WeaponId | undefined;
  const models = new Map<WeaponId, TransformNode>();
  const muzzle = new TransformNode(`${name}-muzzle`, scene);
  muzzle.parent = gun;
  if (blaster) {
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
    const gripOffset = low.reduce((sum, v) => sum.addInPlace(v), Vector3.Zero()).scaleInPlace(1 / Math.max(1, low.length));
    handle.copyFrom(gripOffset);
    handle.y = lowest + height * 0.28;
    model.parent = gun;
    for (const mesh of meshes) {
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      shadows.addShadowCaster(mesh);
    }

    muzzle.position = placed(tip);
    muzzle.position.z += 0.06;
  }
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

  const rightSide = rightSideOf(hitbox, right, left);

  const observer = scene.onAfterAnimationsObservable.add(() => {
    const id = selected?.();
    if (id && id !== current) {
      if (current) models.get(current)?.setEnabled(false);
      let held = models.get(id);
      if (!held) {
        held = weaponModel(scene, id);
        held.parent = gun;
        for (const mesh of held.getChildMeshes()) shadows.addShadowCaster(mesh);
        models.set(id, held);
      }
      held.setEnabled(true);
      muzzle.position.set(0, .134, barrel[id]);
      current = id;
    }
    // The weapon is put away while sitting or lying.
    gun.setEnabled(!character.pose);
    if (character.pose) return;
    const frame = hitbox.getWorldMatrix();
    for (const [boneName, childName, [x, y, z]] of AIM_POSE) {
      const bone = bones.get(boneName);
      const child = bones.get(childName);
      const side = boneName.startsWith("Right") ? rightSide : -rightSide;
      if (bone && child) pointBone(bone, child, new Vector3(x * side, y, z), frame);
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

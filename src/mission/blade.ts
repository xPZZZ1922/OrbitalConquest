// The melee fighters' energy blade, and the shape of their swing: raised, brought down, recovered.
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { Character } from "./characters";

const WINDUP_MS = 480;
const STRIKE_MS = 140;
const RECOVER_MS = 300;
export const SWING_MS = WINDUP_MS + STRIKE_MS + RECOVER_MS;
/** When the blade reaches whoever is still in front of it. */
export const IMPACT_MS = WINDUP_MS + 90;

/** -1 fully raised, 0 at rest, 1 fully struck. */
export function swingPose(ms: number | undefined): number {
  if (ms === undefined || ms < 0 || ms >= SWING_MS) return 0;
  if (ms < WINDUP_MS) return -Math.sin((ms / WINDUP_MS) * (Math.PI / 2));
  if (ms < WINDUP_MS + STRIKE_MS) return -1 + (2 * (ms - WINDUP_MS)) / STRIKE_MS;
  return 1 - (ms - WINDUP_MS - STRIKE_MS) / RECOVER_MS;
}

type Direction = readonly [number, number, number];

/** The direction held at a given point of the swing. */
export function blend(pose: number, raised: Direction, rest: Direction, struck: Direction): [number, number, number] {
  const to = pose < 0 ? raised : struck;
  const amount = Math.abs(pose);
  return [0, 1, 2].map((i) => rest[i] + (to[i] - rest[i]) * amount) as [number, number, number];
}

export function attachBlade(scene: Scene, character: Character, length = 1) {
  const { hitbox } = character;
  const name = `blade-${hitbox.name}`;
  const blade = new TransformNode(name, scene);
  blade.parent = hitbox;
  blade.rotationQuaternion = Quaternion.Identity();

  const glow = new StandardMaterial(`${name}-glow`, scene);
  glow.disableLighting = true;
  const grip = MeshBuilder.CreateCylinder(`${name}-grip`, { height: 0.26, diameter: 0.08 }, scene);
  grip.rotation.x = Math.PI / 2;
  const edge = MeshBuilder.CreateBox(`${name}-edge`, { width: 0.035, height: 0.11, depth: 0.95 }, scene);
  edge.position.z = 0.12 + 0.48 * length;
  edge.scaling.set(length, length, length);
  for (const mesh of [grip, edge]) {
    mesh.parent = blade;
    mesh.isPickable = false;
    mesh.material = glow;
  }

  const observer = scene.onAfterAnimationsObservable.add(() => {
    const pose = swingPose(character.swingMs);
    blade.position.copyFrom(character.grip?.() ?? new Vector3(0.48, -0.05, 0.3));
    const [x, y, z] = blend(pose, [0.1, 0.75, -0.65], [0.1, 0.5, 0.85], [-0.35, -0.55, 0.75]);
    Quaternion.FromUnitVectorsToRef(Vector3.Forward(), new Vector3(x, y, z).normalize(), blade.rotationQuaternion!);
    // Whitens as it is raised: the warning to step back.
    const warning = Math.max(0, -pose);
    glow.emissiveColor.set(1, 0.18 + 0.7 * warning, 0.1 + 0.6 * warning);
  });
  hitbox.onDisposeObservable.add(() => {
    scene.onAfterAnimationsObservable.remove(observer);
    glow.dispose();
  });
}

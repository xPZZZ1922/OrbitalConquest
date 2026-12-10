// The objectives of a space sortie: what else is in the field, and when it is won or lost.
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import type { createExplosions } from "./effects";
import { playSfx } from "../core/AudioManager";
import { Asteroid, CARGO_END, CARGO_START, MOTHERSHIP_AT, ORE_SPOTS, Point, SpaceGoal } from "./spaceRules";

const CARGO_HULL = 180;
const CARGO_SPEED = 2.5;
const MOTHERSHIP_HULL = 430;
const MOTHERSHIP_RANGE = 90;
const MOTHERSHIP_FIRE_MS = 2600;
const ORE_HEALTH = 60;

/** Something other than a fighter that shots can hit. */
export interface Target {
  position: Vector3;
  radius: number;
  health: number;
  hit(damage: number): void;
}

export interface Goal {
  /** What the player's guns can damage. */
  targets: Target[];
  /** What the enemy also goes after. */
  ward?: Target;
  /** Solid bodies ships bounce off. */
  solids: Asteroid[];
  update(dtMs: number, player: Vector3): void;
  /** Extra part of the status line. */
  status(): string;
  /** True once won, false once lost, null while it goes on. */
  outcome(fightersLeft: number): boolean | null;
}

interface Tools {
  scene: Scene;
  ui: AdvancedDynamicTexture;
  explosions: ReturnType<typeof createExplosions>;
  hull: PBRMaterial;
  /** A ship of the player's or the enemy's make, with its detailed model. */
  ship(name: string, enemy: boolean, tint: Color3): TransformNode;
  enemyShot(from: Vector3, direction: Vector3): void;
}

const vector = (p: Point) => new Vector3(p.x, p.y, p.z);

function marker(ui: AdvancedDynamicTexture, name: string, color: string, node: TransformNode) {
  const diamond = new Rectangle(name);
  diamond.widthInPixels = diamond.heightInPixels = 30;
  diamond.thickness = 2;
  diamond.color = color;
  diamond.rotation = Math.PI / 4;
  ui.addControl(diamond);
  diamond.linkWithMesh(node);
  return diamond;
}

export function createGoal(kind: SpaceGoal, tools: Tools): Goal {
  const { scene, ui, explosions, hull } = tools;
  const goal: Goal = { targets: [], solids: [], update: () => {}, status: () => "", outcome: (left) => (left === 0 ? true : null) };

  if (kind === "escort") {
    const cargo = tools.ship("cargo", false, new Color3(0.4, 0.65, 0.9));
    cargo.position.copyFrom(vector(CARGO_START));
    cargo.scaling.setAll(2.2);
    const sign = marker(ui, "cargoMarker", "#4ae2a0", cargo);
    const ward: Target = {
      position: cargo.position,
      radius: 4,
      health: CARGO_HULL,
      hit(damage) {
        ward.health -= damage;
        explosions.hit(cargo.position, 1, 10);
        if (ward.health > 0) return;
        explosions.destroy(cargo.position, hull);
        playSfx("explosion");
        sign.dispose();
        cargo.dispose();
      },
    };
    const length = CARGO_END.z - CARGO_START.z;
    const travelled = () => Math.min(1, (ward.position.z - CARGO_START.z) / length);
    goal.ward = ward;
    goal.update = (dtMs) => {
      if (ward.health > 0) cargo.position.z += (CARGO_SPEED * dtMs) / 1000;
    };
    goal.status = () => `Cargo : ${Math.max(0, Math.ceil((ward.health / CARGO_HULL) * 100))} % · Trajet : ${Math.floor(travelled() * 100)} %`;
    // Arrived, or nothing left to threaten it.
    goal.outcome = (left) => (ward.health <= 0 ? false : travelled() >= 1 || left === 0 ? true : null);
  } else if (kind === "mothership") {
    const mother = tools.ship("mothership", true, new Color3(0.45, 0.06, 0.1));
    mother.position.copyFrom(vector(MOTHERSHIP_AT));
    mother.scaling.setAll(7);
    mother.rotation.y = Math.PI;
    const sign = marker(ui, "motherMarker", "#ff3a2a", mother);
    const target: Target = {
      position: mother.position,
      radius: 11,
      health: MOTHERSHIP_HULL,
      hit(damage) {
        if (target.health <= 0) return;
        target.health -= damage;
        if (target.health > 0) return;
        for (const offset of [new Vector3(0, 0, 0), new Vector3(7, 1, 4), new Vector3(-7, -1, -3)]) {
          explosions.destroy(mother.position.add(offset), hull);
        }
        sign.dispose();
        mother.dispose();
        playSfx("explosion");
        goal.solids.length = 0;
      },
    };
    goal.targets.push(target);
    goal.solids.push({ ...MOTHERSHIP_AT, radius: 8 });
    let reloadMs = 3000;
    goal.update = (dtMs, player) => {
      if (target.health <= 0 || (reloadMs -= dtMs) > 0) return;
      const towards = player.subtract(target.position);
      if (towards.length() > MOTHERSHIP_RANGE) return;
      reloadMs = MOTHERSHIP_FIRE_MS;
      // A spread of three, from outside its own hull.
      for (const spread of [-0.09, 0, 0.09]) {
        const aim = towards.normalizeToNew();
        aim.x += spread;
        aim.normalize();
        tools.enemyShot(target.position.add(aim.scale(12)), aim);
      }
    };
    goal.status = () => `Vaisseau-mère : ${Math.max(0, Math.ceil((target.health / MOTHERSHIP_HULL) * 100))} %`;
    goal.outcome = () => (target.health <= 0 ? true : null);
  } else if (kind === "mining") {
    const crystal = new StandardMaterial("ore", scene);
    crystal.emissiveColor = new Color3(0.08, 0.45, 0.24);
    crystal.disableLighting = true;
    ORE_SPOTS.forEach((spot, i) => {
      const ore = MeshBuilder.CreatePolyhedron(`ore${i}`, { type: 1, size: 2.2 }, scene);
      ore.position.copyFrom(vector(spot));
      ore.rotation.set(i, i * 2, 0);
      ore.material = crystal;
      const sign = marker(ui, `oreMarker${i}`, "#4ae2a0", ore);
      const target: Target = {
        position: ore.position,
        radius: 3,
        health: ORE_HEALTH,
        hit(damage) {
          if (target.health <= 0) return;
          target.health -= damage;
          explosions.hit(ore.position, 0.8, 8);
          if (target.health > 0) return;
          explosions.hit(ore.position, 2, 14);
          playSfx("explosion");
          sign.dispose();
          ore.dispose();
        },
      };
      goal.targets.push(target);
    });
    const mined = () => goal.targets.filter((target) => target.health <= 0).length;
    goal.status = () => `Gisements : ${mined()}/${ORE_SPOTS.length}`;
    goal.outcome = () => (mined() === ORE_SPOTS.length ? true : null);
  }
  return goal;
}

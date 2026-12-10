// Geometry of the asteroid-field dogfight. Pure, so `node --test` can load it.

export interface Point {
  x: number;
  y: number;
  z: number;
}

export interface Asteroid extends Point {
  radius: number;
}

/** Beyond this distance from the centre, ships are turned back. */
export const FIELD_RADIUS = 130;
/** No rock this close to where the player starts. */
export const CLEAR_RADIUS = 18;

export function createField(count: number, random: () => number = Math.random): Asteroid[] {
  const field: Asteroid[] = [];
  while (field.length < count) {
    const x = (random() * 2 - 1) * FIELD_RADIUS;
    // The field is a thick disc rather than a ball.
    const y = (random() * 2 - 1) * FIELD_RADIUS * 0.35;
    const z = (random() * 2 - 1) * FIELD_RADIUS;
    const radius = 2 + random() * random() * 9;
    if (Math.hypot(x, y, z) < CLEAR_RADIUS + radius) continue;
    field.push({ x, y, z, radius });
  }
  return field;
}

/** The unit vector a ship flies along; a positive pitch points the nose down, as in Babylon. */
export function heading(yaw: number, pitch: number): Point {
  return { x: Math.cos(pitch) * Math.sin(yaw), y: -Math.sin(pitch), z: Math.cos(pitch) * Math.cos(yaw) };
}

/** Whether the straight path from `from` to `to` passes within `radius` of `centre`. */
export function segmentHits(from: Point, to: Point, centre: Point, radius: number): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const length = dx * dx + dy * dy + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((centre.x - from.x) * dx + (centre.y - from.y) * dy + (centre.z - from.z) * dz) / length));
  return Math.hypot(from.x + dx * t - centre.x, from.y + dy * t - centre.y, from.z + dz * t - centre.z) < radius;
}

/** Moves a ship out of any rock it flew into; `hit` tells whether it did. */
export function bounceOff(position: Point, radius: number, field: Asteroid[]): Point & { hit: boolean } {
  let { x, y, z } = position;
  let hit = false;
  for (const rock of field) {
    const reach = rock.radius + radius;
    const distance = Math.hypot(x - rock.x, y - rock.y, z - rock.z);
    if (distance >= reach) continue;
    hit = true;
    const push = reach / (distance || 1);
    x = rock.x + (x - rock.x) * push;
    y = rock.y + (y - rock.y) * push || reach;
    z = rock.z + (z - rock.z) * push;
  }
  return { x, y, z, hit };
}

/** Turns an angle towards another by at most `step`, the short way round. */
export function turnTowards(angle: number, target: number, step: number): number {
  const difference = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  return angle + Math.max(-step, Math.min(step, difference));
}

/** What a space sortie asks for, beyond staying alive. */
export const SPACE_GOALS = ["fighters", "escort", "mothership", "mining"] as const;
export type SpaceGoal = (typeof SPACE_GOALS)[number];

export const CARGO_START: Point = { x: 10, y: -4, z: 18 };
export const CARGO_END: Point = { x: 10, y: -4, z: 118 };
export const MOTHERSHIP_AT: Point = { x: 0, y: 6, z: 115 };
export const ORE_SPOTS: Point[] = [
  { x: 6, y: 2, z: 48 },
  { x: 52, y: -6, z: 22 },
  { x: 30, y: 8, z: -50 },
  { x: -44, y: -4, z: -30 },
  { x: -48, y: 6, z: 36 },
];

/** The field without the rocks that would sit in the way of the goal. */
export function clearFor(goal: SpaceGoal, field: Asteroid[]): Asteroid[] {
  const away = (from: Point, to: Point, margin: number) => (rock: Asteroid) => !segmentHits(from, to, rock, rock.radius + margin);
  if (goal === "escort") return field.filter(away(CARGO_START, CARGO_END, 8));
  if (goal === "mothership") return field.filter(away(MOTHERSHIP_AT, MOTHERSHIP_AT, 22));
  if (goal === "mining") return ORE_SPOTS.reduce((rocks, spot) => rocks.filter(away(spot, spot, 7)), field);
  return field;
}

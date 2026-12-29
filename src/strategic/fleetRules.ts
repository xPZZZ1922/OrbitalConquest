// What the specialised map ships do. Pure, so `node --test` can load it.

/** A frigate counts for this many fighters when it defends or attacks. */
export const FRIGATE_WEIGHT = 3;
export const FRIGATE_MAX_HP = 75;
/** Map units a repair ship covers around itself. */
export const REPAIR_RANGE = 2.5;
export const REPAIR_HP_PER_TICK = 6;
/** How close a drill ship must sit to a deposit, and what it brings home each passive tick. */
export const DRILL_RANGE = 1.5;
export const DRILL_YIELD = 5;
/** What a saboteur does to the base it reaches before being lost with it. */
export const SABOTAGE_DELAY_MS = 60_000;
export const SABOTAGE_POWER_CUT = 10;

/** A scout reveals the map this far around itself, and keeps watch on an enemy base this close. */
export const SCOUT_SCAN_RANGE = 7;
export const SCOUT_WATCH_RANGE = 6;
/** Each passive tick near a base renews the watch for this long. */
export const SCOUT_INTEL_MS = 15_000;
/** Troops this close to the base an assault targets support it. */
export const TROOP_RANGE = 3;
export const TROOP_DAMAGE_FACTOR = 0.7;
export const TROOP_LOOT_FACTOR = 1.25;

export const SUPPORT_ROLES = ["repair", "drill", "saboteur", "scout", "troop"] as const;
export type SupportRole = (typeof SUPPORT_ROLES)[number];

interface Spot {
  x: number;
  z: number;
}

export const isSupportRole = (value: unknown): value is SupportRole => SUPPORT_ROLES.includes(value as SupportRole);

/** The hull points a fighter or a frigate starts with, and heals back up to. */
export const maxHpOf = (ship: { frigate?: boolean }, fighterHp: number) => (ship.frigate ? FRIGATE_MAX_HP : fighterHp);

/** How many fighters a group is worth. */
export const fightingWeight = (ships: Array<{ frigate?: boolean }>) =>
  ships.reduce((sum, ship) => sum + (ship.frigate ? FRIGATE_WEIGHT : 1), 0);

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Each repair ship patches up the most damaged ship within its range, once per tick.
 * Returns the total hull points restored.
 */
export function repairFleet<T extends { mapPosition: Spot; hp: number; frigate?: boolean }>(ships: T[], healers: Spot[], fighterHp: number): number {
  let restored = 0;
  for (const healer of healers) {
    let patient: T | undefined;
    let worst = 1;
    for (const ship of ships) {
      const ratio = ship.hp / maxHpOf(ship, fighterHp);
      if (ratio < worst && distance(ship.mapPosition, healer) <= REPAIR_RANGE) {
        worst = ratio;
        patient = ship;
      }
    }
    if (!patient) continue;
    const mended = Math.min(REPAIR_HP_PER_TICK, maxHpOf(patient, fighterHp) - patient.hp);
    patient.hp += mended;
    restored += mended;
  }
  return restored;
}

/** The deposits a drill ship is working: the discovered, mineable ones it sits next to. */
export function drilledDeposits<B extends { pos: Spot; mineable: boolean }>(drills: Spot[], bodies: B[], discovered: boolean[]): B[] {
  const worked: B[] = [];
  for (const drill of drills) {
    const index = bodies.findIndex((body, i) => body.mineable && discovered[i] && distance(drill, body.pos) <= DRILL_RANGE);
    if (index !== -1) worked.push(bodies[index]);
  }
  return worked;
}

/** The live enemy bases a scout is close enough to watch. */
export function watchedBases<B extends { pos: Spot; alive: boolean }>(scouts: Spot[], bases: B[]): B[] {
  return bases.filter((base) => base.alive && scouts.some((scout) => distance(scout, base.pos) <= SCOUT_WATCH_RANGE));
}

/** What troop transports parked by the target do for a ground assault. */
export function assaultSupport(troops: Spot[], target: Spot): { backed: boolean; damageFactor: number; lootFactor: number } {
  const backed = troops.some((troop) => distance(troop, target) <= TROOP_RANGE);
  return { backed, damageFactor: backed ? TROOP_DAMAGE_FACTOR : 1, lootFactor: backed ? TROOP_LOOT_FACTOR : 1 };
}

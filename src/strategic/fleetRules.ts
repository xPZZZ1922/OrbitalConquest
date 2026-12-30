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

/** A carrier is worth five fighters, mends the fighters around it, and is slow and costly to lose. */
export const CARRIER_WEIGHT = 5;
export const CARRIER_MAX_HP = 110;
export const CARRIER_HEAL_RANGE = 3;
export const CARRIER_HEAL_PER_TICK = 3;
/** Interceptors parked this close to a raided planet each shave a quarter off the damage (never more than half). */
export const INTERCEPT_RANGE = 4;
export const INTERCEPT_DAMAGE_FACTOR = 0.75;
export const INTERCEPT_MIN_FACTOR = 0.5;
/** A jammer parked this close to a planet gives each raid aimed at it a chance to lose its way. */
export const JAM_RANGE = 5;
export const JAM_MISS_CHANCE = 0.35;
export const JAM_MAX_CHANCE = 0.6;
/** A mine layer's mines: charges, the planets they cover and how much damage they take off one raid. */
export const MINE_CHARGES = 3;
export const MINE_RANGE = 3;
export const MINE_DAMAGE_FACTOR = 0.6;
/** Buildings go up faster on a planet with a mobile yard parked next to it. */
export const BUILDER_RANGE = 3;
export const BUILDER_TIME_FACTOR = 0.6;
export const BUILDER_MIN_FACTOR = 0.4;

export const SUPPORT_ROLES = ["repair", "drill", "saboteur", "scout", "troop", "interceptor", "jammer", "diplomat", "minelayer", "builder"] as const;
export type SupportRole = (typeof SUPPORT_ROLES)[number];

interface Spot {
  x: number;
  z: number;
}

export const isSupportRole = (value: unknown): value is SupportRole => SUPPORT_ROLES.includes(value as SupportRole);

/** The hull points a fighter or a frigate starts with, and heals back up to. */
export const maxHpOf = (ship: { titan?:boolean; frigate?: boolean; carrier?: boolean }, fighterHp: number) =>
  ship.titan ? CARRIER_MAX_HP*3 : ship.carrier ? CARRIER_MAX_HP : ship.frigate ? FRIGATE_MAX_HP : fighterHp;

/** How many fighters a group is worth. */
export const fightingWeight = (ships: Array<{ frigate?: boolean; carrier?: boolean }>) =>
  ships.reduce((sum, ship) => sum + (ship.carrier ? CARRIER_WEIGHT : ship.frigate ? FRIGATE_WEIGHT : 1), 0);

export const STANDARD_SCAN_RANGE = 4;

/** Only physical positions count, never waypoints or camera coordinates. */
export function scanFromShip(position: Spot, range: number, bodies: readonly { pos: Spot }[],
  discovered: readonly boolean[], reveal: (index: number) => void) {
  for (let i = 0; i < bodies.length; i++) {
    if (discovered[i]) continue;
    const dx = bodies[i].pos.x - position.x;
    const dz = bodies[i].pos.z - position.z;
    if (dx * dx + dz * dz <= range * range) reveal(i);
  }
}

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Each repair ship patches up the most damaged ship within its range, once per tick.
 * Returns the total hull points restored.
 */
export function repairFleet<T extends { mapPosition: Spot; hp: number; frigate?: boolean; carrier?: boolean }>(ships: T[], healers: Spot[], fighterHp: number): number {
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

/** Each carrier slowly patches every other warship in its range. Returns the hull points restored. */
export function carrierHeal<T extends { mapPosition: Spot; hp: number; frigate?: boolean; carrier?: boolean }>(ships: T[], fighterHp: number): number {
  let restored = 0;
  for (const carrier of ships.filter((ship) => ship.carrier)) {
    for (const ship of ships) {
      if (ship === carrier || distance(ship.mapPosition, carrier.mapPosition) > CARRIER_HEAL_RANGE) continue;
      const mended = Math.min(CARRIER_HEAL_PER_TICK, maxHpOf(ship, fighterHp) - ship.hp);
      if (mended <= 0) continue;
      ship.hp += mended;
      restored += mended;
    }
  }
  return restored;
}

/** What is left of a raid's damage after the interceptors parked by its target. */
export function interceptFactor(interceptors: Spot[], target: Spot): number {
  const near = interceptors.filter((ship) => distance(ship, target) <= INTERCEPT_RANGE).length;
  return Math.max(INTERCEPT_MIN_FACTOR, INTERCEPT_DAMAGE_FACTOR ** near);
}

/** The chance that a raid aimed at this planet is thrown off by the jammers around it. */
export function jamChance(jammers: Spot[], target: Spot): number {
  const near = jammers.filter((ship) => distance(ship, target) <= JAM_RANGE).length;
  return Math.min(JAM_MAX_CHANCE, near * JAM_MISS_CHANCE);
}

/** The first mine layer that still has mines and covers the planet. */
export function coveringMines<L extends { mapPosition: Spot; charges?: number }>(layers: L[], target: Spot): L | undefined {
  return layers.find((layer) => (layer.charges ?? 0) > 0 && distance(layer.mapPosition, target) <= MINE_RANGE);
}

/** How long a building takes, as a share of its normal time, with mobile yards parked around the planet. */
export function builderFactor(builders: Spot[], target: Spot): number {
  const near = builders.filter((ship) => distance(ship, target) <= BUILDER_RANGE).length;
  return Math.max(BUILDER_MIN_FACTOR, BUILDER_TIME_FACTOR ** near);
}

/** What the fleet bar lists: one entry per ship kind that has at least one ship, in shipyard order. */
export const FLEET_BAR_ORDER = [
  "combat", "frigate", "carrier", "radar",
  "repair", "drill", "saboteur", "scout", "troop", "interceptor", "jammer", "diplomat", "minelayer", "builder",
] as const;
export type FleetBarKind = (typeof FLEET_BAR_ORDER)[number];

/** The ship kind of a warship. */
export const combatKind = (ship: { frigate?: boolean; carrier?: boolean }): "combat" | "frigate" | "carrier" =>
  ship.carrier ? "carrier" : ship.frigate ? "frigate" : "combat";

/** How many ships of each kind the player has, for the fleet bar. */
export function fleetCounts(
  combat: Array<{ frigate?: boolean; carrier?: boolean }>,
  radars: number,
  support: Array<{ role: SupportRole }>
): Array<{ kind: FleetBarKind; count: number }> {
  const totals = new Map<string, number>();
  const add = (kind: string, n = 1) => totals.set(kind, (totals.get(kind) ?? 0) + n);
  combat.forEach((ship) => add(combatKind(ship)));
  add("radar", radars);
  support.forEach((ship) => add(ship.role));
  return FLEET_BAR_ORDER.filter((kind) => (totals.get(kind) ?? 0) > 0).map((kind) => ({ kind, count: totals.get(kind)! }));
}

// Relations with the enemy empire. Pure: the scene applies the consequences.

export type Stance = "hostile" | "truce" | "war";

export interface Diplomacy {
  stance: Stance;
  /** Time left in the current truce. */
  truceMs: number;
  /** Each tribute raises the price of the next. */
  tributes: number;
}

export const TRUCE_MS = 240_000;
const WAR_RAID_INTERVAL_FACTOR = 0.65;
const WAR_LOOT_FACTOR = 1.5;

export function createDiplomacy(saved?: Partial<Diplomacy>): Diplomacy {
  return { stance: saved?.stance ?? "hostile", truceMs: saved?.truceMs ?? 0, tributes: saved?.tributes ?? 0 };
}

/** Buying peace back after declaring war costs twice as much. */
export function tributeCost(state: Diplomacy) {
  const factor = (1 + state.tributes * 0.5) * (state.stance === "war" ? 2 : 1);
  return { minerals: Math.round(150 * factor), energy: Math.round(60 * factor) };
}

export function signTruce(state: Diplomacy) {
  state.stance = "truce";
  state.truceMs = TRUCE_MS;
  state.tributes++;
}

export function declareWar(state: Diplomacy) {
  state.stance = "war";
  state.truceMs = 0;
}

/** Returns true on the tick where a truce runs out. */
export function tickDiplomacy(state: Diplomacy, dtMs: number): boolean {
  if (state.stance !== "truce") return false;
  state.truceMs -= dtMs;
  if (state.truceMs > 0) return false;
  state.stance = "hostile";
  state.truceMs = 0;
  return true;
}

export const raidIntervalFactor = (state: Diplomacy) => (state.stance === "war" ? WAR_RAID_INTERVAL_FACTOR : 1);
/** At war, assaults on the enemy bring back more. */
export const lootFactor = (state: Diplomacy) => (state.stance === "war" ? WAR_LOOT_FACTOR : 1);

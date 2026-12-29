// Pure (no Babylon): the hulls a pilot can choose before a space sortie.
export const PLAYER_HULLS = ["balanced", "heavy", "scout"] as const;
export type PlayerHull = (typeof PLAYER_HULLS)[number];

export interface HullStats {
  label: string;
  blurb: string;
  /** Multipliers on the commander's hull points, the flight speeds, the time between shots and the laser damage. */
  health: number;
  speed: number;
  fireInterval: number;
  damage: number;
  /** Size of the ship on screen. */
  scale: number;
}

export const HULL_STATS: Record<PlayerHull, HullStats> = {
  balanced: { label: "Équilibrée", blurb: "Polyvalente : aucun défaut.", health: 1, speed: 1, fireInterval: 1, damage: 1, scale: 1 },
  heavy: { label: "Lourde", blurb: "+40 % de coque et tirs puissants, mais plus lente.", health: 1.4, speed: 0.8, fireInterval: 1.25, damage: 1.3, scale: 1.15 },
  scout: { label: "Éclaireuse", blurb: "Rapide et vive, mais fragile.", health: 0.7, speed: 1.25, fireInterval: 0.8, damage: 0.85, scale: 0.9 },
};

export function isPlayerHull(value: unknown): value is PlayerHull {
  return typeof value === "string" && (PLAYER_HULLS as readonly string[]).includes(value);
}

export function playerHull(id: unknown): HullStats {
  return HULL_STATS[isPlayerHull(id) ? id : "balanced"];
}

/** Damage per second relative to the balanced hull: the choice trades strengths, it does not add any. */
export function firepower(id: PlayerHull): number {
  const hull = HULL_STATS[id];
  return hull.damage / hull.fireInterval;
}

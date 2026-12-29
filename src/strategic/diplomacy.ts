// Relations with the enemy empire. Pure: the scene applies the consequences.

export type Stance = "hostile" | "truce" | "war";

export interface Diplomacy {
  stance: Stance;
  /** Time left in the current truce. */
  truceMs: number;
  /** Each tribute raises the price of the next. */
  tributes: number;
  /** Which enemy leader this game faces, and what they last said. */
  leader: number;
  said: LeaderEvent;
  /** The leader has introduced themselves. */
  met: boolean;
}

export type LeaderEvent = "greeting" | "tribute" | "declared" | "broken" | "expired" | "baseLost";

export type RaidStrategy = "siege" | "plunder" | "exploit";

export const LEADERS: Array<{ name: string; title: string; strategy: RaidStrategy; lines: Record<LeaderEvent, string> }> = [
  {
    name: "Vharok",
    strategy: "siege",
    title: "Seigneur de guerre",
    lines: {
      greeting: "Votre monde m'appartiendra. Reste à savoir quand.",
      tribute: "Payez, et vivez encore un peu.",
      declared: "Enfin ! Je commençais à m'ennuyer.",
      broken: "Parjure ! Je raserai vos cités.",
      expired: "Le temps est écoulé. Mes lames sortent.",
      baseLost: "Une forteresse ? J'en ai d'autres. Pas vous.",
    },
  },
  {
    name: "Ilyra Sen",
    strategy: "plunder",
    title: "Matriarche marchande",
    lines: {
      greeting: "Tout a un prix, même votre tranquillité.",
      tribute: "Un plaisir de commercer avec vous.",
      declared: "La guerre coûte cher. Surtout à vous.",
      broken: "Un contrat rompu se paie avec intérêts.",
      expired: "Notre accord arrive à échéance.",
      baseLost: "J'ajoute cela à votre note.",
    },
  },
  {
    name: "L'Oracle Nul",
    strategy: "exploit",
    title: "Intelligence sans visage",
    lines: {
      greeting: "Votre extinction est probable à 87 %.",
      tribute: "Offrande acceptée. Délai accordé.",
      declared: "Hostilité confirmée. Recalcul.",
      broken: "Comportement incohérent. Sanction.",
      expired: "Délai écoulé. Reprise du protocole.",
      baseLost: "Perte prévue. Résultat inchangé.",
    },
  },
];

export const leaderOf = (state: Diplomacy) => LEADERS[state.leader % LEADERS.length];

export const TRUCE_MS = 240_000;
const WAR_RAID_INTERVAL_FACTOR = 0.65;
const WAR_LOOT_FACTOR = 1.5;

export function createDiplomacy(saved?: Partial<Diplomacy>): Diplomacy {
  return {
    stance: saved?.stance ?? "hostile",
    truceMs: saved?.truceMs ?? 0,
    tributes: saved?.tributes ?? 0,
    leader: saved?.leader ?? Math.floor(Math.random() * LEADERS.length),
    said: saved?.said ?? "greeting",
    met: saved?.met ?? false,
  };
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

/** A diplomat who reaches the enemy base adds this much to a running truce. */
export const DIPLOMAT_TRUCE_BONUS_MS = 120_000;

/**
 * What an envoy gets out of the talks: a longer truce, else a cheaper next tribute.
 * Null when there is nothing to negotiate, so the envoy is not spent.
 */
export function diplomatEffect(state: Diplomacy): "extended" | "lowered" | null {
  if (state.stance === "truce") {
    state.truceMs += DIPLOMAT_TRUCE_BONUS_MS;
    return "extended";
  }
  if (state.tributes > 0) {
    state.tributes--;
    return "lowered";
  }
  return null;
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

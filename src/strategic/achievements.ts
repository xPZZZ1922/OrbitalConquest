// Achievements and best times, kept across games. Pure: the scene handles storage and display.
import type { DifficultyId } from "./profile";

export interface Progress {
  eraIndex: number;
  planets: number;
  shipsBuilt: number;
  missionsWon: number;
  raidsRepelled: number;
  basesDestroyed: number;
  tributes: number;
  commanderLevel: number;
  /** Set once this game has been won. */
  won: DifficultyId | null;
}

export const ACHIEVEMENTS: Array<{ id: string; label: string; hint: string; earned: (p: Progress) => boolean }> = [
  { id: "bronze", label: "Premiers métaux", hint: "Atteindre l'âge du bronze", earned: (p) => p.eraIndex >= 1 },
  { id: "space", label: "La tête dans les étoiles", hint: "Atteindre l'âge spatial", earned: (p) => p.eraIndex >= 4 },
  { id: "fleet", label: "Amirauté", hint: "Construire 10 vaisseaux", earned: (p) => p.shipsBuilt >= 10 },
  { id: "colonies", label: "Bâtisseurs de mondes", hint: "Tenir 5 planètes", earned: (p) => p.planets >= 5 },
  { id: "walls", label: "Inébranlables", hint: "Repousser 10 raids", earned: (p) => p.raidsRepelled >= 10 },
  { id: "soldier", label: "Sur le terrain", hint: "Réussir 5 missions", earned: (p) => p.missionsWon >= 5 },
  { id: "veteran", label: "Vétéran", hint: "Commandant au niveau 5", earned: (p) => p.commanderLevel >= 5 },
  { id: "diplomat", label: "Fin négociateur", hint: "Acheter une trêve", earned: (p) => p.tributes >= 1 },
  { id: "conqueror", label: "Place nette", hint: "Détruire une base ennemie", earned: (p) => p.basesDestroyed >= 1 },
  { id: "victory", label: "Maître du système", hint: "Gagner une partie", earned: (p) => p.won !== null },
  { id: "ruthless", label: "Sans pitié", hint: "Gagner en Impitoyable", earned: (p) => p.won === "hard" },
];

export interface Records {
  unlocked: string[];
  /** Shortest winning time per difficulty, in milliseconds. */
  bestMs: Partial<Record<DifficultyId, number>>;
}

export function readRecords(raw: string | null): Records {
  try {
    const saved = JSON.parse(raw ?? "{}") as Partial<Records>;
    return { unlocked: Array.isArray(saved.unlocked) ? saved.unlocked : [], bestMs: saved.bestMs ?? {} };
  } catch {
    return { unlocked: [], bestMs: {} };
  }
}

/** Marks what has just been earned and returns it. */
export function unlock(records: Records, progress: Progress) {
  const fresh = ACHIEVEMENTS.filter((a) => !records.unlocked.includes(a.id) && a.earned(progress));
  records.unlocked.push(...fresh.map((a) => a.id));
  return fresh;
}

/** True when this is the fastest win at that difficulty. */
export function recordWin(records: Records, difficulty: DifficultyId, playMs: number): boolean {
  const best = records.bestMs[difficulty];
  if (best !== undefined && best <= playMs) return false;
  records.bestMs[difficulty] = playMs;
  return true;
}

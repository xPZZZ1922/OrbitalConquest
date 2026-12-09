// Pure rules (type imports only), so `node --test` can load this file.
import type { PlanetStorage } from "./types";

export interface ObjectiveSnapshot {
  nodesClaimed: number;
  farmLevel: number;
  extractorLevel: number;
  eraIndex: number;
  missionsWon: number;
  shipsBuilt: number;
  planetsColonized: number;
  aiBasesDestroyed: number;
}

export interface Objective {
  label: string;
  key: keyof ObjectiveSnapshot;
  goal: number;
  reward: Partial<PlanetStorage>;
}

export const OBJECTIVES: Objective[] = [
  { label: "Revendiquez 2 gisements", key: "nodesClaimed", goal: 2, reward: { minerals: 60 } },
  { label: "Construisez une ferme", key: "farmLevel", goal: 1, reward: { tools: 20 } },
  { label: "Construisez un extracteur", key: "extractorLevel", goal: 1, reward: { minerals: 80 } },
  { label: "Gagnez une mission", key: "missionsWon", goal: 1, reward: { energy: 60, tools: 10 } },
  { label: "Atteignez l'âge du bronze", key: "eraIndex", goal: 1, reward: { minerals: 100 } },
  { label: "Atteignez l'âge spatial", key: "eraIndex", goal: 4, reward: { minerals: 200, energy: 100 } },
  { label: "Construisez un vaisseau", key: "shipsBuilt", goal: 1, reward: { energy: 100 } },
  { label: "Colonisez une planète", key: "planetsColonized", goal: 1, reward: { minerals: 150, tools: 30 } },
  { label: "Détruisez une base ennemie", key: "aiBasesDestroyed", goal: 1, reward: { minerals: 300, energy: 200 } },
];

/** Moves past every objective already met, in order, and returns the ones just completed. */
export function advanceObjectives(index: number, snapshot: ObjectiveSnapshot): { index: number; completed: Objective[] } {
  const completed: Objective[] = [];
  while (index < OBJECTIVES.length && snapshot[OBJECTIVES[index].key] >= OBJECTIVES[index].goal) {
    completed.push(OBJECTIVES[index]);
    index++;
  }
  return { index, completed };
}

// Pure mission definitions (type imports only), so `node --test` can load this file.
import type { PlanetSpecialization } from "../strategic/types";

export interface MissionContext {
  planetName: string;
  specialization: PlanetSpecialization;
  eraIndex: number;
}

export interface MissionReward {
  minerals: number;
  energy: number;
  tools: number;
}

export interface MissionResult {
  success: boolean;
  reward: MissionReward;
}

export interface MissionPlan {
  objective: "eliminate" | "collect" | "survive";
  briefing: string;
  enemyCount: number;
  enemyHealth: number;
  collectCount: number;
  surviveSeconds: number;
  /** Base ground color of the planet surface. */
  ground: string;
  reward: MissionReward;
}

type Template = Omit<MissionPlan, "reward"> & { reward: MissionReward };

const TEMPLATES: Record<PlanetSpecialization, Template> = {
  balanced: {
    objective: "eliminate",
    briefing: "Éliminez tous les intrus.",
    enemyCount: 5,
    enemyHealth: 30,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#7a5a3c",
    reward: { minerals: 100, energy: 50, tools: 10 },
  },
  mining: {
    objective: "collect",
    briefing: "Récupérez les 3 caisses de minerai.",
    enemyCount: 4,
    enemyHealth: 30,
    collectCount: 3,
    surviveSeconds: 0,
    ground: "#5c5c66",
    reward: { minerals: 160, energy: 30, tools: 5 },
  },
  energy: {
    objective: "collect",
    briefing: "Réactivez les 4 cellules d'énergie.",
    enemyCount: 4,
    enemyHealth: 30,
    collectCount: 4,
    surviveSeconds: 0,
    ground: "#7a6a2c",
    reward: { minerals: 60, energy: 130, tools: 5 },
  },
  industrial: {
    objective: "eliminate",
    briefing: "Purgez l'usine : les intrus sont blindés.",
    enemyCount: 6,
    enemyHealth: 45,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#4a4442",
    reward: { minerals: 80, energy: 40, tools: 45 },
  },
  agricultural: {
    objective: "survive",
    briefing: "Tenez 30 secondes le temps de l'évacuation.",
    enemyCount: 5,
    enemyHealth: 30,
    collectCount: 0,
    surviveSeconds: 30,
    ground: "#46653a",
    reward: { minerals: 90, energy: 60, tools: 15 },
  },
};

/** Loot grows by 25 % per completed era. */
export function planMission(context: MissionContext): MissionPlan {
  const template = TEMPLATES[context.specialization];
  const scale = 1 + context.eraIndex * 0.25;
  return {
    ...template,
    reward: {
      minerals: Math.round(template.reward.minerals * scale),
      energy: Math.round(template.reward.energy * scale),
      tools: Math.round(template.reward.tools * scale),
    },
  };
}

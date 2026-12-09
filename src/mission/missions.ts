// Pure mission definitions (type imports only), so `node --test` can load this file.
import type { PlanetSpecialization } from "../strategic/types";

export interface MissionContext {
  planetName: string;
  specialization: PlanetSpecialization;
  eraIndex: number;
  /** Defaults to a normal expedition. */
  kind?: "expedition" | "incursion" | "assault";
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
  /** How many of the enemies shoot from a distance. */
  rangedCount: number;
  /** 0 when the mission has no boss. */
  bossHealth: number;
  collectCount: number;
  surviveSeconds: number;
  /** Base ground color of the planet surface. */
  ground: string;
  reward: MissionReward;
}

type Template = Omit<MissionPlan, "bossHealth">;

const TEMPLATES: Record<PlanetSpecialization | "incursion" | "assault", Template> = {
  balanced: {
    objective: "eliminate",
    briefing: "Éliminez tous les intrus.",
    enemyCount: 5,
    enemyHealth: 30,
    rangedCount: 1,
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
    rangedCount: 1,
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
    rangedCount: 2,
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
    rangedCount: 2,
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
    rangedCount: 1,
    collectCount: 0,
    surviveSeconds: 30,
    ground: "#46653a",
    reward: { minerals: 90, energy: 60, tools: 15 },
  },
  incursion: {
    objective: "eliminate",
    briefing: "Repoussez l'incursion avant le pillage.",
    enemyCount: 3,
    enemyHealth: 30,
    rangedCount: 1,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#6a4a42",
    reward: { minerals: 50, energy: 25, tools: 5 },
  },
  assault: {
    objective: "eliminate",
    briefing: "Abattez le commandant et sa garde.",
    enemyCount: 4,
    enemyHealth: 45,
    rangedCount: 2,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#4a2a30",
    reward: { minerals: 220, energy: 140, tools: 40 },
  },
};

const BOSS_HEALTH = 240;

/** Loot grows by 25 % per completed era. */
export function planMission(context: MissionContext): MissionPlan {
  const kind = context.kind ?? "expedition";
  const template = TEMPLATES[kind === "expedition" ? context.specialization : kind];
  const scale = 1 + context.eraIndex * 0.25;
  return {
    ...template,
    bossHealth: kind === "assault" ? BOSS_HEALTH : 0,
    reward: {
      minerals: Math.round(template.reward.minerals * scale),
      energy: Math.round(template.reward.energy * scale),
      tools: Math.round(template.reward.tools * scale),
    },
  };
}

interface Point {
  x: number;
  y: number;
  z: number;
}

const CLOSE_RANGE = 8;
const YAW_TOLERANCE = (8 * Math.PI) / 180;
const PITCH_TOLERANCE = (7 * Math.PI) / 180;

/**
 * Which enemy a shot that just missed should still hit, or -1. Only the horizontal aim counts at
 * close range; farther away the vertical aim has to be roughly right too.
 */
export function aimAssist(eye: Point, direction: Point, player: Point, enemies: Point[], range: number): number {
  const heading = Math.atan2(direction.x, direction.z);
  const pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
  let best = -1;
  let bestYaw = YAW_TOLERANCE;
  enemies.forEach((enemy, i) => {
    const fromPlayer = { x: enemy.x - player.x, z: enemy.z - player.z };
    const distance = Math.hypot(fromPlayer.x, fromPlayer.z);
    // Behind the character (but possibly still in front of the camera) or out of reach.
    if (distance > range || fromPlayer.x * direction.x + fromPlayer.z * direction.z <= 0) return;
    const dx = enemy.x - eye.x;
    const dz = enemy.z - eye.z;
    const turn = Math.atan2(dx, dz) - heading;
    const yaw = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    const tilt = Math.abs(Math.atan2(enemy.y - eye.y, Math.hypot(dx, dz)) - pitch);
    if (yaw <= bestYaw && (distance <= CLOSE_RANGE || tilt <= PITCH_TOLERANCE)) {
      best = i;
      bestYaw = yaw;
    }
  });
  return best;
}

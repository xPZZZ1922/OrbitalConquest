// Pure mission definitions (type imports only), so `node --test` can load this file.
import type { PlanetSpecialization } from "../strategic/types";
import type { BiomeId } from "../strategic/biomes";
import type { SpaceGoal } from "./spaceRules";
import type { PlayerHull } from "./playerHulls";

export interface MissionContext {
  vehicle?: number; gear?: number;
  planetName: string;
  specialization: PlanetSpecialization;
  biome?: BiomeId;
  eraIndex: number;
  /** Defaults to a normal expedition. */
  /** "space" and "incursion" are fought in ships, among asteroids. */
  kind?: "expedition" | "incursion" | "assault" | "sabotage" | "infiltration" | "space";
  /** From the difficulty. */
  damageFactor?: number;
  /** Above 1 while at war. */
  lootFactor?: number;
  commanderLevel?: number;
  /** Infiltration only. Each level removes 10% of the base detection radius. */
  stealthLevel?: number;
  /** What a space sortie asks for; hunting the fighters by default. */
  goal?: SpaceGoal;
  /** The pilot's hull for a space sortie (balanced by default). */
  hull?: PlayerHull;
  /** Available if a carrier is in the strategic fleet. */
  carrierSupport?: boolean;
  /** Which enemy leader commands the assaulted base (index in diplomacy's LEADERS). */
  leader?: number;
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
  objective: "eliminate" | "collect" | "sabotage" | "infiltration" | "survive";
  briefing: string;
  enemyCount: number;
  /** The enemies arrive in this many groups. */
  waves: number;
  enemyHealth: number;
  /** How many of the enemies shoot from a distance. */
  rangedCount: number;
  /** 0 when the mission has no boss. */
  bossHealth: number;
  boss: Boss | null;
  collectCount: number;
  surviveSeconds: number;
  /** Base ground color of the planet surface. */
  ground: string;
  scenery: Scenery;
  conditions?: ExpeditionConditions;
  reward: MissionReward;
}

interface ExpeditionConditions {
  hint: string;
  ground: string;
  haze: Scenery["haze"];
  fogDensity: number;
  weaponCooldown?: number;
  walkSpeed?: number;
  dashDistance?: number;
  projectileSpeed?: number;
}

const CONDITIONS: Record<BiomeId, ExpeditionConditions> = {
  volcanic: {
    ground: "#81352a", haze: [0.52, 0.15, 0.08], fogDensity: 0.022,
    hint: "Chaleur volcanique · Recharge des armes 15 % plus longue", weaponCooldown: 1.15,
  },
  oceanic: {
    ground: "#256877", haze: [0.12, 0.44, 0.5], fogDensity: 0.021,
    hint: "Sol détrempé · Marche 15 % plus lente", walkSpeed: 0.85,
  },
  glacial: {
    ground: "#bfdef1", haze: [0.65, 0.81, 0.95], fogDensity: 0.018,
    hint: "Glace · Distance d'esquive augmentée de 25 %", dashDistance: 1.25,
  },
  desert: {
    ground: "#c78a45", haze: [0.74, 0.52, 0.28], fogDensity: 0.029,
    hint: "Vent de sable · Projectiles ennemis 25 % plus lents", projectileSpeed: 0.75,
  },
};

export interface Prop {
  file: string;
  x: number;
  z: number;
  size: number;
  /** Radius that stops walkers and shots; 0 for flat decoration. */
  solid: number;
}

export interface Scenery {
  /** Colour of the distant haze, as 0-1 components. */
  haze: [number, number, number];
  turbidity: number;
  rayleigh: number;
  props: Prop[];
}

// Fixed spots, clear of where the player, the enemies and the pickups start.
const SPOTS: Array<[number, number]> = [
  [5, -3.5],
  [-6, 2],
  [6, 6],
  [-3, -6],
  [-7, 11],
  [5, 10.5],
  [-14, -11],
  [15, 3],
];

const MODELS: Record<string, { size: number; solid: number }> = {
  "rock_largeA.glb": { size: 3, solid: 1.3 },
  "rock_largeB.glb": { size: 3, solid: 1.3 },
  "rock.glb": { size: 2, solid: 0.8 },
  "hangar_smallA.glb": { size: 3.4, solid: 1.6 },
  "barrels.glb": { size: 2.2, solid: 0.9 },
  "turret_single.glb": { size: 2.4, solid: 0.9 },
  "rover.glb": { size: 2.6, solid: 1.1 },
  "pipe_cross.glb": { size: 2.4, solid: 0.9 },
  "pipe_straight.glb": { size: 2.4, solid: 0.8 },
  "platform_large.glb": { size: 4, solid: 0 },
  "platform_small.glb": { size: 2.5, solid: 0 },
  "craterLarge.glb": { size: 5, solid: 0 },
  "rocks_smallA.glb": { size: 2, solid: 0 },
};

function scenery(haze: Scenery["haze"], turbidity: number, rayleigh: number, files: string[]): Scenery {
  const props = files.map((file, i) => ({ file, x: SPOTS[i][0], z: SPOTS[i][1], ...MODELS[file] }));
  return { haze, turbidity, rayleigh, props };
}

type Theme = PlanetSpecialization | Exclude<MissionContext["kind"], "expedition" | undefined>;

const SCENERY: Record<Theme, Scenery> = {
  // The asteroid field lays out its own decor.
  space: scenery([0, 0, 0], 0, 0, []),
  balanced: scenery([0.55, 0.45, 0.38], 10, 2, ["platform_small.glb", "hangar_smallA.glb", "rock_largeA.glb", "barrels.glb", "rock_largeB.glb", "rover.glb", "rocks_smallA.glb", "rock.glb"]),
  mining: scenery([0.35, 0.37, 0.45], 4, 0.6, ["rock_largeA.glb", "rock_largeB.glb", "craterLarge.glb", "rock.glb", "rover.glb", "rock_largeA.glb", "rock_largeB.glb", "rocks_smallA.glb"]),
  energy: scenery([0.65, 0.55, 0.25], 18, 3, ["pipe_cross.glb", "platform_large.glb", "pipe_straight.glb", "barrels.glb", "pipe_cross.glb", "turret_single.glb", "platform_small.glb", "pipe_straight.glb"]),
  industrial: scenery([0.3, 0.26, 0.25], 30, 1, ["barrels.glb", "hangar_smallA.glb", "pipe_cross.glb", "barrels.glb", "hangar_smallA.glb", "platform_small.glb", "pipe_straight.glb", "rover.glb"]),
  agricultural: scenery([0.45, 0.62, 0.55], 6, 2.5, ["rock.glb", "hangar_smallA.glb", "rover.glb", "rocks_smallA.glb", "rock.glb", "platform_small.glb", "rock_largeB.glb", "barrels.glb"]),
  incursion: scenery([0, 0, 0], 0, 0, []),
  infiltration: scenery([0.15, 0.25, 0.3], 5, 1, ["rover.glb", "hangar_smallA.glb", "platform_large.glb", "barrels.glb", "platform_small.glb", "pipe_cross.glb"]),
  sabotage: scenery([0.22, 0.28, 0.37], 8, 1, ["pipe_cross.glb", "barrels.glb", "hangar_smallA.glb", "turret_single.glb", "platform_large.glb", "pipe_straight.glb", "rover.glb", "turret_single.glb"]),
  assault: scenery([0.4, 0.14, 0.2], 20, 5, ["turret_single.glb", "hangar_smallA.glb", "turret_single.glb", "rock_largeB.glb", "pipe_cross.glb", "barrels.glb", "platform_large.glb", "turret_single.glb"]),
};

/** Moves a walker out of any solid prop it has stepped into. `slide` lets it get round one. */
export function pushOut(x: number, z: number, radius: number, props: Prop[], slide = 0): { x: number; z: number } {
  for (const prop of props) {
    if (prop.solid <= 0) continue;
    const reach = prop.solid + radius;
    const dx = x - prop.x;
    const dz = z - prop.z;
    if (Math.hypot(dx, dz) >= reach) continue;
    const angle = Math.atan2(dz, dx) + slide;
    x = prop.x + Math.cos(angle) * reach;
    z = prop.z + Math.sin(angle) * reach;
  }
  return { x, z };
}

/** True when a solid prop stands between the two points. */
export function isCovered(from: { x: number; z: number }, to: { x: number; z: number }, props: Prop[]): boolean {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const lengthSq = dx * dx + dz * dz || 1;
  return props.some((prop) => {
    if (prop.solid <= 0) return false;
    const t = Math.max(0, Math.min(1, ((prop.x - from.x) * dx + (prop.z - from.z) * dz) / lengthSq));
    return Math.hypot(from.x + dx * t - prop.x, from.z + dz * t - prop.z) < prop.solid;
  });
}

type Template = Omit<MissionPlan, "bossHealth" | "boss" | "scenery">;

/** The harder space sorties, and what they pay on top. */
const GOALS: Partial<Record<SpaceGoal, { briefing: string; enemyCount: number; waves: number; pay: number }>> = {
  escort: { briefing: "Escortez le cargo jusqu'au bout du champ d'astéroïdes.", enemyCount: 10, waves: 3, pay: 1.2 },
  mothership: { briefing: "Détruisez le vaisseau-mère ennemi.", enemyCount: 4, waves: 2, pay: 1.5 },
  mining: { briefing: "Brisez les 5 gisements pour récolter le minerai, sous le feu ennemi.", enemyCount: 8, waves: 2, pay: 1.3 },
};

export const INFILTRATION_POSTS = [[0, 6], [-6, 10], [5, 13], [-3, 18]] as const;
export const DATA_POSITION = [0, 15] as const;
export const DETECTION_RADIUS = 3.2;
export const EXTRACTION_RADIUS = 2;

export function detectionRadius(stealthLevel = 0) {
  const level = Math.max(0, Math.min(3, Math.floor(stealthLevel)));
  return DETECTION_RADIUS * (10 - level) / 10;
}

export function guardSpotsPlayer(distance: number, covered: boolean, radius = DETECTION_RADIUS) {
  return distance <= radius && !covered;
}

export function extractedData(hasData: boolean, distanceToStart: number) {
  return hasData && distanceToStart <= EXTRACTION_RADIUS;
}

const TEMPLATES: Record<Theme, Template> = {
  balanced: {
    objective: "eliminate",
    briefing: "Éliminez tous les intrus.",
    enemyCount: 12,
    waves: 3,
    enemyHealth: 50,
    rangedCount: 3,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#7a5a3c",
    reward: { minerals: 100, energy: 50, tools: 10 },
  },
  mining: {
    objective: "collect",
    briefing: "Récupérez les 3 caisses de minerai.",
    enemyCount: 8,
    waves: 1,
    enemyHealth: 50,
    rangedCount: 3,
    collectCount: 3,
    surviveSeconds: 0,
    ground: "#5c5c66",
    reward: { minerals: 160, energy: 30, tools: 5 },
  },
  energy: {
    objective: "collect",
    briefing: "Réactivez les 4 cellules d'énergie.",
    enemyCount: 8,
    waves: 1,
    enemyHealth: 50,
    rangedCount: 3,
    collectCount: 4,
    surviveSeconds: 0,
    ground: "#7a6a2c",
    reward: { minerals: 60, energy: 130, tools: 5 },
  },
  industrial: {
    objective: "eliminate",
    briefing: "Purgez l'usine : les intrus sont blindés.",
    enemyCount: 12,
    waves: 3,
    enemyHealth: 65,
    rangedCount: 4,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#4a4442",
    reward: { minerals: 80, energy: 40, tools: 45 },
  },
  agricultural: {
    objective: "survive",
    briefing: "Tenez 45 secondes le temps de l'évacuation.",
    enemyCount: 12,
    waves: 3,
    enemyHealth: 50,
    rangedCount: 4,
    collectCount: 0,
    surviveSeconds: 45,
    ground: "#46653a",
    reward: { minerals: 90, energy: 60, tools: 15 },
  },
  space: {
    objective: "eliminate",
    briefing: "Détruisez les chasseurs ennemis cachés dans les astéroïdes.",
    enemyCount: 9,
    waves: 3,
    enemyHealth: 72,
    rangedCount: 9,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#000000",
    reward: { minerals: 180, energy: 90, tools: 20 },
  },
  incursion: {
    objective: "eliminate",
    briefing: "Interceptez les chasseurs de l'incursion dans les astéroïdes, avant le pillage.",
    enemyCount: 6,
    waves: 2,
    enemyHealth: 60,
    rangedCount: 1,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#000000",
    reward: { minerals: 50, energy: 25, tools: 5 },
  },
  infiltration: {
    objective: "infiltration",
    briefing: "Évitez les cercles rouges et ne tirez pas. Volez les données jaunes puis rejoignez le cercle vert.",
    enemyCount: INFILTRATION_POSTS.length,
    waves: 1,
    enemyHealth: 65,
    rangedCount: 2,
    collectCount: 1,
    surviveSeconds: 0,
    ground: "#283940",
    reward: { minerals: 70, energy: 80, tools: 25 },
  },
  sabotage: {
    objective: "sabotage",
    briefing: "Restez 3 secondes près de chaque relais rouge pour le saboter.",
    enemyCount: 6,
    waves: 1,
    enemyHealth: 50,
    rangedCount: 3,
    collectCount: 3,
    surviveSeconds: 0,
    ground: "#363c48",
    reward: { minerals: 90, energy: 70, tools: 20 },
  },
  assault: {
    objective: "eliminate",
    briefing: "Abattez le commandant et sa garde.",
    enemyCount: 18,
    waves: 3,
    enemyHealth: 50,
    rangedCount: 3,
    collectCount: 0,
    surviveSeconds: 0,
    ground: "#4a2a30",
    reward: { minerals: 220, energy: 140, tools: 40 },
  },
};

/** The champion each enemy leader sends to defend a base. */
export interface Boss {
  name: string;
  health: number;
  size: number;
  speedFactor: number;
  /** Angles (radians) of the shots fired together. */
  spread: number[];
  shotIntervalMs: number;
  /** "charge" rushes in bursts, "blink" jumps to a new spot around the player. */
  move: "charge" | "none" | "blink";
  /** Guards that join once the boss falls to half health. */
  reinforcements: number;
  hint: string;
}

const RING = Array.from({ length: 10 }, (_, i) => (i * Math.PI * 2) / 10);

export const BOSSES: Boss[] = [
  { name: "Champion de Vharok", health: 360, size: 2, speedFactor: 0.7, spread: [0], shotIntervalMs: 2600, move: "charge", reinforcements: 0, hint: "Il charge : esquivez sur le côté." },
  { name: "Garde d'Ilyra", health: 330, size: 1.6, speedFactor: 0.6, spread: [-0.4, -0.2, 0, 0.2, 0.4], shotIntervalMs: 3000, move: "none", reinforcements: 2, hint: "Elle appellera des renforts." },
  { name: "Émissaire de l'Oracle", health: 380, size: 1.7, speedFactor: 0.5, spread: RING, shotIntervalMs: 3200, move: "blink", reinforcements: 0, hint: "Il se déplace d'un bond et tire en cercle." },
];

/** How many enemies each wave brings, the larger ones first. */
export function waveSizes(total: number, waves: number): number[] {
  return Array.from({ length: waves }, (_, i) => Math.floor(total / waves) + (i < total % waves ? 1 : 0));
}

/** Spreads the shooters evenly through the waves instead of sending them all first. */
export const isRanged = (index: number, ranged: number, total: number) =>
  Math.floor(((index + 1) * ranged) / total) > Math.floor((index * ranged) / total);

export type FoeKind = "melee" | "ranged" | "shield" | "bomber" | "sniper";
export type BonusKind = "heal" | "power" | "speed";

/** The health back from a repair pickup. */
export const HEAL_AMOUNT = 25;

/**
 * Who comes in each wave, in order. The first one is plain; later ones add a shield bearer and a
 * bomber, and the third a sniper. A mission without waves gets a single shield bearer.
 */
export function roster(sizes: number[], ranged: number): FoeKind[] {
  const total = sizes.reduce((sum, n) => sum + n, 0);
  const kinds: FoeKind[] = Array.from({ length: total }, (_, i) => (isRanged(i, ranged, total) ? "ranged" : "melee"));
  let start = 0;
  sizes.forEach((size, wave) => {
    const swap = (from: FoeKind, to: FoeKind) => {
      const at = kinds.indexOf(from, start);
      if (at >= 0 && at < start + size) kinds[at] = to;
    };
    if (sizes.length === 1) swap("melee", "shield");
    else if (wave > 0) {
      swap("melee", "shield");
      swap("melee", "bomber");
      if (wave === 2) swap("ranged", "sniper");
    }
    start += size;
  });
  return kinds;
}

/** What drops when a wave arrives. */
export const waveBonuses = (wave: number): BonusKind[] => ["heal", wave % 2 ? "power" : "speed"];

/** True when the shooter is in front of a shield bearer, so the shield takes the shot. */
export function shielded(facing: number, at: { x: number; z: number }, shooter: { x: number; z: number }): boolean {
  const turn = Math.atan2(shooter.x - at.x, shooter.z - at.z) - facing;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < (65 * Math.PI) / 180;
}

export type SpaceFoe = "fighter" | "bomber" | "interceptor" | "sniper" | "drone" | "corvette" | "jammer" | "minelayer" | "dreadnought" | "carrier" | "leech" | "mirror";

/** From the second wave on, one bomber and one interceptor replace two fighters. */
export function spaceRoster(sizes: number[]): SpaceFoe[] {
  return sizes.flatMap((size, wave) =>
    Array.from({ length: size }, (_, i): SpaceFoe => (wave > 0 && i === 0 ? "bomber" : wave > 0 && i === 1 ? "interceptor" : "fighter"))
  );
}

const SPECIAL_PAIRS: SpaceFoe[][] = [
  ["sniper", "jammer"],
  ["corvette", "minelayer"],
  ["leech", "mirror"],
  ["carrier", "leech"],
  ["sniper", "corvette"],
  ["jammer", "minelayer"],
];
/** Swarm drones that come with every even wave, on top of its normal size. */
export const SWARM_SIZE = 5;

/**
 * The foes of every wave. The first wave is fighters only; the next ones add the bomber and the interceptor,
 * then in turn a sniper, a corvette, a jammer or a minelayer, a drone swarm every second wave,
 * and a dreadnought leading the last wave of a long sortie.
 */
export function spaceWaves(sizes: number[]): SpaceFoe[][] {
  const flat = spaceRoster(sizes);
  let start = 0;
  const waves = sizes.map((size) => flat.slice(start, (start += size)));
  return waves.map((foes, wave) => {
    if (wave === 0) return foes;
    const list = foes.slice();
    SPECIAL_PAIRS[(wave - 1) % SPECIAL_PAIRS.length].forEach((special, n) => {
      if (list.length > 2 + n) list[2 + n] = special;
    });
    if (wave === waves.length - 1 && waves.length >= 3 && list.length > 0) list[0] = "dreadnought";
    if (wave % 2 === 0) list.push(...Array.from({ length: SWARM_SIZE }, (): SpaceFoe => "drone"));
    return list;
  });
}

/** The time under which a mission earns its third star. */
export const parSeconds = (plan: Pick<MissionPlan, "enemyCount" | "collectCount" | "boss" | "objective" | "surviveSeconds">) =>
  plan.objective === "survive" ? plan.surviveSeconds + 15 : 20 + plan.enemyCount * 4 + plan.collectCount * 6 + (plan.boss ? 25 : 0);

/** One star for winning, one for coming back with half the health, one for being quick. */
export function missionStars(success: boolean, health: number, seconds: number, par: number): number {
  return success ? 1 + (health >= 0.5 ? 1 : 0) + (seconds <= par ? 1 : 0) : 0;
}

/** Each star past the first adds a tenth to the loot. */
export function withStarBonus(reward: MissionReward, stars: number): MissionReward {
  const factor = 1 + 0.1 * Math.max(0, stars - 1);
  return { minerals: Math.round(reward.minerals * factor), energy: Math.round(reward.energy * factor), tools: Math.round(reward.tools * factor) };
}

export const PICKUP_MS = 3000;

/** Leaving a relay resets the sabotage. Ordinary pickups lose progress gradually. */
export function interactionProgress(elapsed: number, dtMs: number, near: boolean, sabotage: boolean) {
  if (near) return Math.min(PICKUP_MS, elapsed + dtMs);
  return sabotage ? 0 : Math.max(0, elapsed - 2 * dtMs);
}

/** Guards circle their objective at a fixed radius, keeping their initial spacing. */
export function guardPost(spot: readonly [number, number], index: number, seconds = 0): [number, number] {
  const angle = index * 2.4 + 0.8 + seconds * 0.45;
  return [spot[0] + Math.sin(angle) * 3.5, spot[1] + Math.cos(angle) * 3.5];
}

/** Loot grows by 25 % per completed era. */
export function planMission(context: MissionContext): MissionPlan {
  const kind = context.kind ?? "expedition";
  const theme = kind === "expedition" ? context.specialization : kind;
  const conditions = kind === "expedition" && context.biome ? CONDITIONS[context.biome] : undefined;
  const variant = kind === "space" && context.goal ? GOALS[context.goal] : undefined;
  const template = variant ? { ...TEMPLATES[theme], briefing: variant.briefing, enemyCount: variant.enemyCount, waves: variant.waves } : TEMPLATES[theme];
  const scale = (1 + context.eraIndex * 0.25) * (context.lootFactor ?? 1) * (variant?.pay ?? 1);
  const boss = kind === "assault" ? BOSSES[(context.leader ?? 0) % BOSSES.length] : null;
  return {
    ...template,
    conditions,
    ground: conditions?.ground ?? template.ground,
    briefing: conditions ? `${template.briefing}\n${conditions.hint}` : template.briefing,
    scenery: SCENERY[theme],
    boss,
    bossHealth: boss?.health ?? 0,
    reward: {
      minerals: Math.round(template.reward.minerals * scale),
      energy: Math.round(template.reward.energy * scale),
      tools: Math.round(template.reward.tools * scale),
    },
  };
}

/** Experience needed to reach levels 2 to 5. */
const LEVEL_XP = [100, 250, 450, 700];

export const commanderLevel = (xp: number) => 1 + LEVEL_XP.filter((needed) => xp >= needed).length;

/** What a mission teaches; defeats teach a little too. */
export function missionXp(success: boolean, kind: MissionContext["kind"]): number {
  if (!success) return 15;
  return kind === "assault" ? 120 : 60;
}

/** The new ability gained on reaching each level. */
export const PERKS = ["", "", "+15 points de vie", "esquive plus rapide à recharger", "explosion du plasma élargie", "récupération lente de la santé"];

export function commanderStats(level: number) {
  return {
    maxHealth: 100 + (level - 1) * 15,
    damageFactor: 1 + (level - 1) * 0.08,
    dashCooldownFactor: level >= 3 ? 0.7 : 1,
    splashFactor: level >= 4 ? 1.4 : 1,
    regenPerSecond: level >= 5 ? 2 : 0,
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

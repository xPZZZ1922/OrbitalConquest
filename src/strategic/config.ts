import type { Era, PlanetBuilding, PlanetSpecialization, PlanetStorage, ShipDef, ShipKind } from "./types";

/** Distance (map units) within which a ship is considered "arrived" at its target. */
export const ARRIVE_EPSILON = 0.1;
/** Passive yield per claimed resource node, applied once per PASSIVE_TICK_MS. */
export const MINERALS_PER_TICK = 10;
export const NODE_RESERVE_BASE = 3000;
export const PASSIVE_TICK_MS = 2000;
export const COLONIST_SPEED = 4;
/** How close (map units) a colonist ship must be to a planet to colonize it. */
export const COLONIZE_RANGE = 0.6;
export const BUILDING_BASE_DURATION_MS = 8000;
export const BUILDING_DURATION_PER_LEVEL_MS = 2000;
export const HOME_STORAGE_CAPACITY = 900;
export const PLANET_STORAGE_CAPACITY = 300;
export const MOON_STORAGE_CAPACITY = 220;
export const CARGO_SPEED = 4.5;
/** Max units of a single resource a cargo ship can carry per run. */
export const CARGO_TRIP_AMOUNT = 120;
export const COMBAT_SPEED = 5;
export const RADAR_SPEED = 3.5;
export const FRIGATE_SPEED = 3.6;
export const REPAIR_SPEED = 4;
export const DRILL_SPEED = 3;
export const SABOTEUR_SPEED = 6;
export const SCOUT_SPEED = 9;
export const TROOP_SPEED = 3.2;
export const INTERCEPTOR_SPEED = 7;
export const CARRIER_SPEED = 2.4;
export const JAMMER_SPEED = 4.5;
export const DIPLOMAT_SPEED = 5;
export const MINELAYER_SPEED = 3.5;
export const BUILDER_SPEED = 2.8;
/** Radius around a radar ship within which fog-of-war is revealed. */
export const RADAR_SCAN_RANGE = 11;
export const CREW_PER_SHIP = 1;

export const AI_BASE_COUNT = 2;
export const AI_BASE_INITIAL_POWER = 30;
export const AI_BASE_MAX_POWER = 30;
export const AI_BASE_POWER_REGEN_PER_TICK = 1;
export const AI_RAIDER_POWER = 12;
export const AI_RAIDER_SPEED = 4;
export const AI_BASE_RAID_COOLDOWN_MS = 45000;
/** Offsets the bases' first raids so they don't arrive as one wave. */
export const AI_RAID_STAGGER_MS = 22000;
export const AI_CONTACT_RANGE = 0.6;
export const AI_DEFENSE_RANGE = 3;
/** Without radar, a raid is announced this long before impact. */
export const AI_WARNING_SECONDS = 25;
export const AI_LATE_WARNING_RANGE = AI_RAIDER_SPEED * AI_WARNING_SECONDS;
export const ASSAULTS_TO_DESTROY_BASE = 2;
export const AI_TICK_MS = 2000;
export const COLONY_GRACE_MS = 120000;
export const COMBAT_SHIP_MAX_HP = 30;
export const COMBAT_SHIP_HP_REGEN_PER_TICK = 2;
export const HOME_INTEGRITY_MAX = 100;
export const COLONY_INTEGRITY_MAX = 60;

export const HOME_BASE_POPULATION = 3;
export const HOME_BASE_POPULATION_CAP = 6;
export const COLONY_BASE_POPULATION = 1;
export const COLONY_BASE_POPULATION_CAP = 3;
export const POPULATION_GROWTH_PER_TICK = 0.15;

/** Pixels-per-map-unit at zoom scale 1. */
export const BASE_SCALE = 26;
export const MAX_ZOOM = 4;
export const DRAG_THRESHOLD_PX = 4;
export const JOURNAL_MAX_ENTRIES = 50;

const ASSET_BASE = "assets";
const SPACE = `${ASSET_BASE}/simple-space/PNG/Default`;
export const PLANET_ICON = `${ASSET_BASE}/planets/planet00.png`;
export const COLONIST_ICON = `${SPACE}/ship_A.png`;
export const CARGO_ICON = `${SPACE}/ship_E.png`;
export const COMBAT_ICON = `${SPACE}/ship_H.png`;
export const RADAR_ICON = `${SPACE}/satellite_C.png`;
export const FRIGATE_ICON = `${SPACE}/ship_J.png`;
export const REPAIR_ICON = `${SPACE}/ship_C.png`;
export const DRILL_ICON = `${SPACE}/ship_F.png`;
export const SABOTEUR_ICON = `${SPACE}/ship_L.png`;
export const SCOUT_ICON = `${SPACE}/ship_B.png`;
export const TROOP_ICON = `${SPACE}/ship_D.png`;
export const AI_BASE_ICON = `${SPACE}/enemy_C.png`;
export const AI_RAIDER_ICON = `${SPACE}/enemy_A.png`;
export const STAR_ICONS = [`${SPACE}/star_tiny.png`, `${SPACE}/star_small.png`, `${SPACE}/star_medium.png`];
export const PLANET_VARIANT_ICONS = Array.from({ length: 9 }, (_, i) => `${ASSET_BASE}/planets/planet0${i + 1}.png`);

const building = (n: string) => `${ASSET_BASE}/sci-fi-rts/building-icons/scifiStructure_${n}.png`;

export const RESOURCE_LABELS: Record<keyof PlanetStorage, string> = {
  minerals: "minerais",
  energy: "énergie",
  alloys: "alliages",
  tools: "outils",
};

export const SHIP_DEFS: ShipDef[] = [
  { kind: "transport", label: "Transporteur", icon: COLONIST_ICON, color: "#4a90e2", cost: { minerals: 90, energy: 30 }, buildMs: 9000 },
  { kind: "cargo", label: "Cargo", icon: CARGO_ICON, color: "#e2b24a", cost: { minerals: 70, tools: 10 }, buildMs: 7000 },
  { kind: "combat", label: "Chasseur", icon: COMBAT_ICON, color: "#e24a4a", cost: { minerals: 120, alloys: 20, tools: 20 }, buildMs: 12000 },
  { kind: "radar", label: "Éclaireur radar", icon: RADAR_ICON, color: "#4ae2d0", cost: { minerals: 100, energy: 40, tools: 15 }, buildMs: 10000 },
  { kind: "frigate", label: "Frégate", icon: FRIGATE_ICON, color: "#4a7ae2", cost: { minerals: 260, alloys: 70, tools: 60 }, buildMs: 22000 },
  { kind: "repair", label: "Réparateur", icon: REPAIR_ICON, color: "#7ae29a", cost: { minerals: 110, energy: 50, tools: 30 }, buildMs: 12000 },
  { kind: "drill", label: "Foreuse", icon: DRILL_ICON, color: "#e2a04a", cost: { minerals: 140, energy: 30, tools: 40 }, buildMs: 14000 },
  { kind: "saboteur", label: "Saboteur", icon: SABOTEUR_ICON, color: "#a04ae2", cost: { minerals: 90, energy: 60, alloys: 25 }, buildMs: 11000 },
  { kind: "scout", label: "Éclaireur", icon: SCOUT_ICON, color: "#e2e04a", cost: { minerals: 70, energy: 30, tools: 10 }, buildMs: 8000 },
  { kind: "carrier", label: "Porte-chasseurs", icon: FRIGATE_ICON, color: "#5a8fd8", cost: { minerals: 420, alloys: 120, tools: 90 }, buildMs: 30000 },
  { kind: "interceptor", label: "Intercepteur", icon: COMBAT_ICON, color: "#ff8a4a", cost: { minerals: 150, energy: 40, alloys: 30 }, buildMs: 14000 },
  { kind: "jammer", label: "Brouilleur", icon: RADAR_ICON, color: "#9aa6ff", cost: { minerals: 120, energy: 90, tools: 30 }, buildMs: 13000 },
  { kind: "diplomat", label: "Diplomate", icon: SCOUT_ICON, color: "#e8e8f0", cost: { minerals: 80, energy: 100 }, buildMs: 10000 },
  { kind: "minelayer", label: "Poseur de mines", icon: DRILL_ICON, color: "#d0a040", cost: { minerals: 130, energy: 40, alloys: 30 }, buildMs: 12000 },
  { kind: "builder", label: "Chantier mobile", icon: TROOP_ICON, color: "#c0c860", cost: { minerals: 160, energy: 30, tools: 60 }, buildMs: 14000 },
  { kind: "troop", label: "Troupes d'assaut", icon: TROOP_ICON, color: "#8fae4a", cost: { minerals: 200, energy: 40, alloys: 40 }, buildMs: 15000 },
];

export const SPECIALIZATION_INFO: Record<PlanetSpecialization, { label: string; bonus: string }> = {
  mining: { label: "Colonie minière", bonus: "+50 % minerais et alliages" },
  energy: { label: "Colonie énergétique", bonus: "+50 % énergie" },
  industrial: { label: "Colonie industrielle", bonus: "+50 % outils" },
  agricultural: { label: "Colonie agricole", bonus: "+50 % croissance" },
  balanced: { label: "Colonie équilibrée", bonus: "ni bonus ni malus" },
};

export function createDefaultBuildings(): PlanetBuilding[] {
  return [
    { id: "extractor", name: "Extracteur minier", icon: building("13"), level: 0, baseCost: 60, costGrowth: 1.6 },
    { id: "generator", name: "Générateur", icon: building("08"), level: 0, baseCost: 50, costGrowth: 1.6 },
    { id: "habitat", name: "Dôme d'habitation", icon: building("07"), level: 0, baseCost: 80, costGrowth: 1.7 },
    { id: "farm", name: "Ferme", icon: building("12"), level: 0, baseCost: 70, costGrowth: 1.5 },
    { id: "factory", name: "Usine", icon: building("05"), level: 0, baseCost: 140, costGrowth: 1.65 },
    { id: "powerplant", name: "Centrale", icon: building("02"), level: 0, baseCost: 180, costGrowth: 1.7 },
    { id: "warehouse", name: "Entrepôt", icon: building("15"), level: 0, baseCost: 100, costGrowth: 1.5 },
    { id: "shield", name: "Dôme bouclier", icon: building("01"), level: 0, baseCost: 150, costGrowth: 1.7 },
    { id: "flak", name: "Batterie anti-aérienne", icon: building("04"), level: 0, baseCost: 110, costGrowth: 1.6 },
    { id: "minefield", name: "Champ de mines", icon: building("06"), level: 0, baseCost: 90, costGrowth: 1.5 },
    { id: "missileBattery", name: "Batterie de missiles", icon: building("10"), level: 0, baseCost: 200, costGrowth: 1.75 },
    { id: "satellite", name: "Satellite de défense", icon: `${SPACE}/satellite_A.png`, level: 0, baseCost: 175, costGrowth: 1.65 },
  ];
}

/** Some buildings change name as they tier up. */
export function buildingDisplayName(b: PlanetBuilding): string {
  if (b.id === "powerplant") {
    if (b.level >= 4) return "Centrale nucléaire";
    if (b.level >= 2) return "Centrale à charbon";
    return "Barrage";
  }
  if (b.id === "factory") return b.level >= 3 ? "Giga-usine" : "Usine";
  if (b.id === "warehouse") return b.level >= 3 ? "Méga-entrepôt" : "Entrepôt";
  return b.name;
}

/** Only `level` is restored from a save; names, icons and costs always come from the current code. */
export function reconcileBuildings(saved: PlanetBuilding[]): PlanetBuilding[] {
  return createDefaultBuildings().map((def) => {
    const s = saved.find((x) => x.id === def.id);
    return s ? { ...def, level: s.level ?? def.level, damaged: s.damaged, repairGrace: Number.isFinite(s.repairGrace) ? Math.max(0, Math.min(180, s.repairGrace!)) : 0 } : def;
  });
}

/** Index into ERA_NAMES at which the space program (and the AI) wakes up. */
/** Below this map zoom, planet names are too small to read and are hidden. */
export const NAME_LABEL_MIN_ZOOM = 0.4;
export const SPACE_AGE_ERA_INDEX = 4;

export const ERAS: Era[] = [
  { name: "Âge du bronze", cost: { minerals: 150, tools: 20 }, durationMs: 10000, discoversAlloys: true, requiredBuildings: [{ id: "farm", level: 1 }] },
  {
    name: "Âge industriel",
    cost: { minerals: 320, alloys: 40, tools: 60 },
    durationMs: 14000,
    requiredBuildings: [{ id: "factory", level: 1 }, { id: "warehouse", level: 1 }],
  },
  { name: "Âge de l'aviation", cost: { minerals: 480, alloys: 90, energy: 120, tools: 110 }, durationMs: 18000, requiredBuildings: [{ id: "powerplant", level: 2 }] },
  {
    name: "Âge spatial",
    cost: { minerals: 650, alloys: 160, energy: 220, tools: 180 },
    durationMs: 24000,
    requiredBuildings: [{ id: "powerplant", level: 4 }, { id: "factory", level: 3 }],
  },
  { name: "Ère coloniale", cost: { minerals: 400, alloys: 120, tools: 90 }, durationMs: 20000, requiredOwnedPlanets: 5, requiredBuildings: [{ id: "warehouse", level: 3 }] },
  { name: "Domination galactique", cost: { minerals: 700, alloys: 240, tools: 160, energy: 180 }, durationMs: 28000, requiredOwnedPlanets: 15 },
  { name: "Empire intergalactique", cost: { minerals: 1000, alloys: 380, tools: 260, energy: 300 }, durationMs: 36000, requiredOwnedPlanets: 30 },
];
export const ERA_NAMES = ["Âge de pierre", ...ERAS.map((e) => e.name)];

export const SHIP_UNLOCK_ERA_INDEX: Record<ShipKind, number> = {
  cargo: 2,
  combat: 3,
  radar: 3,
  repair: 3,
  drill: 3,
  frigate: SPACE_AGE_ERA_INDEX,
  saboteur: SPACE_AGE_ERA_INDEX,
  scout: 3,
  troop: SPACE_AGE_ERA_INDEX,
  transport: SPACE_AGE_ERA_INDEX,
  carrier: SPACE_AGE_ERA_INDEX,
  interceptor: SPACE_AGE_ERA_INDEX,
  jammer: SPACE_AGE_ERA_INDEX,
  diplomat: 3,
  minelayer: 3,
  builder: 3,
};

/** The ships the first shipyard tab lists; every other kind is on the support tab. */
export const FLEET_KINDS: ShipKind[] = ["transport", "cargo", "combat", "radar", "frigate", "carrier"];

export function formatCost(cost: { minerals?: number; energy?: number; alloys?: number; tools?: number }): string[] {
  return (["minerals", "energy", "alloys", "tools"] as const)
    .filter((r) => cost[r])
    .map((r) => `${cost[r]} ${RESOURCE_LABELS[r]}`);
}

export const RANDOM_EVENT_MIN_MS = 60000;
export const RANDOM_EVENT_MAX_MS = 120000;

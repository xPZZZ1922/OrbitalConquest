import { ArcRotateCamera, Color4, Engine, PointerEventTypes, Scene, Vector3 } from "@babylonjs/core";
import {
  AdvancedDynamicTexture,
  Button,
  Container,
  Control,
  Ellipse,
  Image,
  InputText,
  Rectangle,
  ScrollViewer,
  Slider,
  StackPanel,
  TextBlock,
} from "@babylonjs/gui";

import { ResourceCost } from "../core/GameState";
import { IGameScene } from "../core/SceneManager";
import { getMasterVolume, isMuted, playSfx, setMasterVolume, setMuted } from "../core/AudioManager";

/** Distance (map units) within which a ship is considered "arrived" at its target. */
const ARRIVE_EPSILON = 0.1;
/** Passive yield per claimed resource node, applied once per PASSIVE_TICK_MS. */
const MINERALS_PER_TICK = 10;
const COLONIST_COST_MINERALS = 90;
const COLONIST_COST_ENERGY = 30;
const COLONIST_BUILD_MS = 9000;
const COLONIST_SPEED = 4;
/** How close (map units) a colonist ship must be to a planet to "occupy" it for colonization. */
const COLONIZE_RANGE = 0.6;
const BUILDING_BASE_DURATION_MS = 8000;
const BUILDING_DURATION_PER_LEVEL_MS = 2000;
/** Per-resource storage ceiling, by planet size — bigger planets hold more before overflowing. */
const HOME_STORAGE_CAPACITY = 900;
const PLANET_STORAGE_CAPACITY = 300;
const MOON_STORAGE_CAPACITY = 120;

/** Cargo ships replace instant click-to-teleport transfers: a real unit flies to the source
 * planet, loads up, then flies to the destination and unloads — transfer has travel time now. */
const CARGO_COST_MINERALS = 70;
const CARGO_COST_TOOLS = 10;
const CARGO_BUILD_MS = 7000;
const CARGO_SPEED = 4.5;
/** Max units of a single resource a cargo ship can carry per run. */
const CARGO_TRIP_AMOUNT = 120;

const COMBAT_COST_MINERALS = 120;
const COMBAT_COST_ALLOYS = 20;
const COMBAT_COST_TOOLS = 20;
const COMBAT_BUILD_MS = 12000;
const COMBAT_SPEED = 5;

const RADAR_COST_MINERALS = 100;
const RADAR_COST_ENERGY = 40;
const RADAR_COST_TOOLS = 15;
const RADAR_BUILD_MS = 10000;
const RADAR_SPEED = 3.5;
/** Map-unit radius around a radar ship's live position within which fog-of-war is revealed —
 * independent of camera view, so sending one into the dark genuinely explores. */
const RADAR_SCAN_RANGE = 11;

/** Every ship (transport/cargo/combat/radar) needs one citizen aboard as crew. */
const CREW_PER_SHIP = 1;

/** AI empire: a couple of pre-placed hostile bases that periodically raid Home. Destroying a
 * base (combat ships vs. its power) turns it into an ordinary colonizable planet; losing too
 * much Home Integrity to unanswered raids ends the game. */
const AI_BASE_COUNT = 2;
const AI_BASE_INITIAL_POWER = 30;
const AI_BASE_MAX_POWER = 30;
const AI_BASE_POWER_REGEN_PER_TICK = 1;
const AI_RAIDER_POWER = 12;
const AI_RAIDER_SPEED = 4;
const AI_BASE_RAID_COOLDOWN_MS = 16000;
/** How close a raider or an attacking combat ship needs to be to actually resolve combat. */
const AI_CONTACT_RANGE = 0.6;
/** How far from Home a combat ship still counts as "defending" against an incoming raid. */
const AI_DEFENSE_RANGE = 3;
const COMBAT_SHIP_POWER = 10;
const COMBAT_SHIP_MAX_HP = 30;
const COMBAT_SHIP_HP_REGEN_PER_TICK = 2;
const HOME_INTEGRITY_MAX = 100;
const AI_TICK_MS = 2000;

/** Starting citizens & housing for Home vs. a freshly colonized planet. */
const HOME_BASE_POPULATION = 3;
const HOME_BASE_POPULATION_CAP = 6;
const COLONY_BASE_POPULATION = 1;
const COLONY_BASE_POPULATION_CAP = 3;
/** Base fractional citizens/tick regained while under the housing cap; Farm levels speed this up. */
const POPULATION_GROWTH_PER_TICK = 0.15;

/** Pixels-per-map-unit at zoom scale 1, used to project 2D map coordinates onto the flat GUI map. */
const BASE_SCALE = 26;
const MAX_ZOOM = 2.4;
const DRAG_THRESHOLD_PX = 4;

const ASSET_BASE = "/assets";
const PLANET_ICON = `${ASSET_BASE}/planets/planet00.png`;
const COLONIST_ICON = `${ASSET_BASE}/simple-space/PNG/Default/ship_A.png`;
const MINERALS_ICON = `${ASSET_BASE}/simple-space/PNG/Default/meteor_small.png`;
const ENERGY_ICON = `${ASSET_BASE}/simple-space/PNG/Default/effect_yellow.png`;
const POPULATION_ICON = `${ASSET_BASE}/simple-space/PNG/Default/station_B.png`;
const PLANETS_STAT_ICON = `${ASSET_BASE}/planets/planet03.png`;
const ALLOYS_ICON = `${ASSET_BASE}/simple-space/PNG/Default/effect_purple.png`;
const TOOLS_ICON = `${ASSET_BASE}/simple-space/PNG/Default/icon_plusLarge.png`;
// Real illustrated building sprites (Kenney "Sci-Fi RTS", CC0) — unlike the icons above, these
// are genuine multi-colored artwork, not white silhouettes, so they're shown directly rather
// than wrapped in a tint badge.
const SCIFI_RTS_BASE = `${ASSET_BASE}/sci-fi-rts/building-icons`;
const EXTRACTOR_ICON = `${SCIFI_RTS_BASE}/scifiStructure_13.png`;
const GENERATOR_ICON = `${SCIFI_RTS_BASE}/scifiStructure_08.png`;
const HABITAT_ICON = `${SCIFI_RTS_BASE}/scifiStructure_07.png`;
const FARM_ICON = `${SCIFI_RTS_BASE}/scifiStructure_12.png`;
const FACTORY_ICON = `${SCIFI_RTS_BASE}/scifiStructure_05.png`;
const POWERPLANT_ICON = `${SCIFI_RTS_BASE}/scifiStructure_02.png`;
const WAREHOUSE_ICON = `${SCIFI_RTS_BASE}/scifiStructure_15.png`;
const SHIELD_ICON = `${SCIFI_RTS_BASE}/scifiStructure_01.png`;
const FLAK_ICON = `${SCIFI_RTS_BASE}/scifiStructure_04.png`;
const MINEFIELD_ICON = `${SCIFI_RTS_BASE}/scifiStructure_06.png`;
const MISSILE_BATTERY_ICON = `${SCIFI_RTS_BASE}/scifiStructure_10.png`;
const CARGO_ICON = `${ASSET_BASE}/simple-space/PNG/Default/ship_E.png`;
const COMBAT_ICON = `${ASSET_BASE}/simple-space/PNG/Default/ship_H.png`;
const RADAR_ICON = `${ASSET_BASE}/simple-space/PNG/Default/satellite_C.png`;
const AI_BASE_ICON = `${ASSET_BASE}/simple-space/PNG/Default/enemy_C.png`;
const AI_RAIDER_ICON = `${ASSET_BASE}/simple-space/PNG/Default/enemy_A.png`;
const HOME_INTEGRITY_ICON = `${ASSET_BASE}/simple-space/PNG/Default/icon_exclamationLarge.png`;
const STAR_ICONS = [
  `${ASSET_BASE}/simple-space/PNG/Default/star_tiny.png`,
  `${ASSET_BASE}/simple-space/PNG/Default/star_small.png`,
  `${ASSET_BASE}/simple-space/PNG/Default/star_medium.png`,
];
const PLANET_VARIANT_ICONS = Array.from({ length: 9 }, (_, i) => `${ASSET_BASE}/planets/planet0${i + 1}.png`);

interface ColonistShip {
  /** Actually an icon badge (Ellipse) now, not a plain Image — see createIconBadge. */
  image: Control;
  ring: Ellipse;
  mapPosition: Vector3;
  target: Vector3 | null;
}

/** An in-flight resource haul: pick up `resource` at `from`, carry it, drop it at `to`. */
interface CargoJob {
  from: DevelopTarget;
  to: DevelopTarget;
  resource: keyof PlanetStorage;
  amount: number;
  carrying: number;
  phase: "toPickup" | "toDropoff";
}

interface CargoShip {
  image: Control;
  ring: Ellipse;
  mapPosition: Vector3;
  target: Vector3 | null;
  job: CargoJob | null;
}

/** Stationed defense unit — there's no combat/enemy system yet, so today this just tracks a
 * garrison per planet; it's the hook a future combat pass hangs off of. */
interface CombatShip {
  image: Control;
  ring: Ellipse;
  mapPosition: Vector3;
  target: Vector3 | null;
  /** Ships now absorb partial damage across multiple engagements instead of always surviving
   * untouched or dying outright — see applyDamageToFleet. Regenerates slowly over time. */
  hp: number;
  /** Rally-point waypoints queued via shift-click — consumed one at a time as `target` clears. */
  queue: Vector3[];
}

/** Passively reveals fog-of-war around its live position (see RADAR_SCAN_RANGE) — independent
 * of what the camera happens to be looking at, unlike the view-based reveal. */
interface RadarShip {
  image: Control;
  ring: Ellipse;
  mapPosition: Vector3;
  target: Vector3 | null;
  /** Rally-point waypoints queued via shift-click — consumed one at a time as `target` clears. */
  queue: Vector3[];
}

/** An enemy-held decorative planet. Destroying it (combat ships vs. power) turns it back into
 * an ordinary uncolonized planet, so the whole colonization flow already handles the aftermath. */
interface AiBase {
  planetIndex: number;
  pos: Vector3;
  power: number;
  alive: boolean;
  ring: Ellipse;
  badge: Control;
  /** Counts down to the next raider launch; reset to AI_BASE_RAID_COOLDOWN_MS after each spawn. */
  raidCooldownMs: number;
}

/** A one-shot raid: flies to its target planet (Home or a colony), resolves against any
 * defenders there, then is consumed either way. */
interface AiRaider {
  image: Control;
  ring: Ellipse;
  mapPosition: Vector3;
  target: Vector3 | null;
  power: number;
  /** Whether the player has already been alerted to this raider — a Radar Ship stationed near
   * its home base gives the full early warning at spawn; without one, the alert is delayed until
   * the raider closes to AI_LATE_WARNING_RANGE of its target, giving far less time to react. */
  warned: boolean;
  targetPlanet: DevelopTarget;
}

const AI_LATE_WARNING_RANGE = AI_DEFENSE_RANGE * 3;

type ShipKind = "transport" | "cargo" | "combat" | "radar";

interface ShipDef {
  kind: ShipKind;
  label: string;
  icon: string;
  color: string;
  cost: ResourceCost;
  buildMs: number;
}

const SHIP_DEFS: ShipDef[] = [
  {
    kind: "transport",
    label: "Transport Ship",
    icon: COLONIST_ICON,
    color: "#4a90e2",
    cost: { minerals: COLONIST_COST_MINERALS, energy: COLONIST_COST_ENERGY },
    buildMs: COLONIST_BUILD_MS,
  },
  {
    kind: "cargo",
    label: "Cargo Ship",
    icon: CARGO_ICON,
    color: "#e2b24a",
    cost: { minerals: CARGO_COST_MINERALS, tools: CARGO_COST_TOOLS },
    buildMs: CARGO_BUILD_MS,
  },
  {
    kind: "combat",
    label: "Combat Ship",
    icon: COMBAT_ICON,
    color: "#e24a4a",
    cost: { minerals: COMBAT_COST_MINERALS, alloys: COMBAT_COST_ALLOYS, tools: COMBAT_COST_TOOLS },
    buildMs: COMBAT_BUILD_MS,
  },
  {
    kind: "radar",
    label: "Radar Ship",
    icon: RADAR_ICON,
    color: "#4ae2d0",
    cost: { minerals: RADAR_COST_MINERALS, energy: RADAR_COST_ENERGY, tools: RADAR_COST_TOOLS },
    buildMs: RADAR_BUILD_MS,
  },
];

/** One entry in the production queue; only the front entry actively counts down. */
interface ProductionItem {
  id: number;
  label: string;
  totalMs: number;
  remainingMs: number;
  /** Set for building upgrades, so at most one upgrade per building is ever queued at once. */
  buildingId?: string;
  onComplete: () => void;
}

/** A single body in the procedurally generated solar system. */
interface SolarBody {
  pos: Vector3;
  /** Mineable bodies can be claimed by clicking them, then yield passively; others are decorative. */
  mineable: boolean;
  name: string;
  kind: "planet" | "moon";
  /** Only meaningful when mineable: what this body passively yields once claimed. */
  yieldType: "minerals" | "tools";
  /** Only meaningful when !mineable: the colony bonus it'll have once colonized. Rolled once at
   * generation (not at colonization) so scouting a planet's specialization before colonizing it
   * shows something stable, not something that would reroll on the next page load. */
  specialization: PlanetSpecialization;
}

const PLANET_NAME_POOL = [
  "Kepler", "Xenara", "Thalos", "Vyrn", "Caldera", "Nyxis", "Orrin", "Zephyra",
  "Draven", "Myrrah", "Solace", "Ithaka", "Vornak", "Celestine", "Draxis", "Halyx",
  "Ashar", "Belmara", "Corvex", "Dynara", "Ergos", "Fennir", "Galvex", "Helyx",
  "Irithia", "Jorvane", "Kyrion", "Lunessa", "Morvax", "Nebryx", "Orvalis", "Pyralis",
];

/** Unique names for any count — once the hand-authored pool is exhausted, suffixes keep names distinct. */
function pickUniqueNames(count: number): string[] {
  const shuffled = [...PLANET_NAME_POOL].sort(() => Math.random() - 0.5);
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    const base = shuffled[i % shuffled.length];
    const cycle = Math.floor(i / shuffled.length);
    names.push(cycle === 0 ? base : `${base}-${cycle + 1}`);
  }
  return names;
}

/** Rolled once per colonizable planet at system generation; Home is always "balanced". */
type PlanetSpecialization = "mining" | "energy" | "industrial" | "agricultural" | "balanced";

const SPECIALIZATION_INFO: Record<PlanetSpecialization, { label: string; bonus: string }> = {
  mining: { label: "Mining Colony", bonus: "+50% minerals & alloys" },
  energy: { label: "Energy Colony", bonus: "+50% energy" },
  industrial: { label: "Industrial Colony", bonus: "+50% tools" },
  agricultural: { label: "Agricultural Colony", bonus: "+50% population growth" },
  balanced: { label: "Balanced Colony", bonus: "no bonus, no penalty" },
};
const SPECIALIZATION_KINDS: PlanetSpecialization[] = ["mining", "energy", "industrial", "agricultural", "balanced"];
function rollSpecialization(): PlanetSpecialization {
  return SPECIALIZATION_KINDS[Math.floor(Math.random() * SPECIALIZATION_KINDS.length)];
}

interface PlanetBuilding {
  id: string;
  name: string;
  icon: string;
  level: number;
  baseCost: number;
  costGrowth: number;
}

/** A planet's own independent building levels — the home planet and every colonized planet each get one. */
/** Each planet keeps its own stock of raw materials — nothing is shared automatically. */
export interface PlanetStorage {
  minerals: number;
  energy: number;
  alloys: number;
  tools: number;
}

function emptyStorage(): PlanetStorage {
  return { minerals: 0, energy: 0, alloys: 0, tools: 0 };
}

// ---------------------------------------------------------------------
// Save / load: everything needed to reconstruct this exact system (not just
// regenerate a new random one) and every planet's individual progress.
// Production queue contents are deliberately NOT saved (a minor simplification —
// anything mid-construction resets, nothing already-built is lost).
// ---------------------------------------------------------------------
const SAVE_KEY = "orbitalConquest.save.v1";

interface SavedBody {
  x: number;
  z: number;
  mineable: boolean;
  name: string;
  kind: "planet" | "moon";
  yieldType: "minerals" | "tools";
  specialization?: PlanetSpecialization;
}

interface SavedPlanetState {
  index: number;
  colonized: boolean;
  name: string;
  buildings: PlanetBuilding[];
  storage: PlanetStorage;
  capacity: number;
  population?: number;
  populationCap?: number;
  integrity?: number;
}

interface SavedMineableState {
  index: number;
  owned: boolean;
  remaining?: number;
}

interface SaveData {
  version: 1;
  currentEraIndex: number;
  alloysDiscovered: boolean;
  discovered: boolean[];
  solarSystem: SavedBody[];
  home: {
    buildings: PlanetBuilding[];
    storage: PlanetStorage;
    capacity: number;
    population?: number;
    populationCap?: number;
  };
  planets: SavedPlanetState[];
  mineables: SavedMineableState[];
  colonistShips: Array<{ x: number; z: number }>;
  cargoShips?: Array<{ x: number; z: number }>;
  combatShips?: Array<{ x: number; z: number; hp?: number }>;
  radarShips?: Array<{ x: number; z: number }>;
  aiBases?: Array<{ planetIndex: number; alive: boolean; power: number }>;
  homeIntegrity?: number;
  stats?: GameStats;
  reinforcementSpawned?: boolean;
}

interface GameStats {
  nodesClaimed: number;
  planetsColonized: number;
  shipsBuilt: number;
  buildingsUpgraded: number;
  erasCompleted: number;
  raidsRepelled: number;
  raidsTakenDamage: number;
  aiBasesDestroyed: number;
}

function createDefaultStats(): GameStats {
  return {
    nodesClaimed: 0,
    planetsColonized: 0,
    shipsBuilt: 0,
    buildingsUpgraded: 0,
    erasCompleted: 0,
    raidsRepelled: 0,
    raidsTakenDamage: 0,
    aiBasesDestroyed: 0,
  };
}

function loadSaveData(): SaveData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1) return null;
    return data;
  } catch (err) {
    console.warn("[SaveGame] Failed to load save data, starting fresh.", err);
    return null;
  }
}

function reconstructSolarSystem(saved: SavedBody[]): SolarBody[] {
  return saved.map((b) => ({
    pos: new Vector3(b.x, 0, b.z),
    mineable: b.mineable,
    name: b.name,
    kind: b.kind,
    yieldType: b.yieldType,
    // Fallback for saves made before specializations existed — rerolled once, then stable from then on.
    specialization: b.specialization ?? rollSpecialization(),
  }));
}

function canAffordFrom(storage: PlanetStorage, cost: ResourceCost): boolean {
  const { minerals = 0, energy = 0, alloys = 0, tools = 0 } = cost;
  return storage.minerals >= minerals && storage.energy >= energy && storage.alloys >= alloys && storage.tools >= tools;
}

function spendFrom(storage: PlanetStorage, cost: ResourceCost): boolean {
  if (!canAffordFrom(storage, cost)) return false;
  storage.minerals -= cost.minerals ?? 0;
  storage.energy -= cost.energy ?? 0;
  storage.alloys -= cost.alloys ?? 0;
  storage.tools -= cost.tools ?? 0;
  return true;
}

function depositTo(storage: PlanetStorage, resource: keyof PlanetStorage, amount: number, capacity: number) {
  storage[resource] = Math.min(capacity, storage[resource] + amount);
}

interface DevelopTarget {
  key: string;
  getLabel: () => string;
  /** Only colonized planets can be renamed, not the home Town Center. */
  rename?: (newName: string) => void;
  buildings: PlanetBuilding[];
  storage: PlanetStorage;
  /** Max amount of any single resource this planet's warehouses can hold — bigger planets hold more. */
  capacity: number;
  /** Where this planet sits on the map — ships route here (cargo pickup/dropoff, shipyard launches). */
  mapPosition: Vector3;
  /** Citizens currently living here, available to crew any new ship. */
  population: number;
  /** Housing ceiling, raised by Habitat Dome and Farm levels. */
  populationCap: number;
  /** Fractional accumulator for passive citizen growth — only ever matters internally. */
  growthProgress: number;
  specialization: PlanetSpecialization;
  /** Raid-damage pool for colonies — Home keeps using the separate `homeIntegrity` variable
   * (unchanged, still the only one that can end the game); this field is only read/written for
   * colonized planets. Present on Home's object too just to keep the type simple. */
  integrity: number;
}

const COLONY_INTEGRITY_MAX = 60;

function createDefaultBuildings(): PlanetBuilding[] {
  return [
    { id: "extractor", name: "Mineral Extractor", icon: EXTRACTOR_ICON, level: 0, baseCost: 60, costGrowth: 1.6 },
    { id: "generator", name: "Energy Generator", icon: GENERATOR_ICON, level: 0, baseCost: 50, costGrowth: 1.6 },
    { id: "habitat", name: "Habitat Dome", icon: HABITAT_ICON, level: 0, baseCost: 80, costGrowth: 1.7 },
    { id: "farm", name: "Farm", icon: FARM_ICON, level: 0, baseCost: 70, costGrowth: 1.5 },
    { id: "factory", name: "Factory", icon: FACTORY_ICON, level: 0, baseCost: 140, costGrowth: 1.65 },
    { id: "powerplant", name: "Power Plant", icon: POWERPLANT_ICON, level: 0, baseCost: 180, costGrowth: 1.7 },
    { id: "warehouse", name: "Warehouse", icon: WAREHOUSE_ICON, level: 0, baseCost: 100, costGrowth: 1.5 },
    // Defense buildings — their combat effect is only read from Home's levels (see resolveRaid
    // and the AI tick), since Home is the only planet AI raids currently target.
    { id: "shield", name: "Shield Dome", icon: SHIELD_ICON, level: 0, baseCost: 150, costGrowth: 1.7 },
    { id: "flak", name: "Flak Battery", icon: FLAK_ICON, level: 0, baseCost: 110, costGrowth: 1.6 },
    { id: "minefield", name: "Minefield", icon: MINEFIELD_ICON, level: 0, baseCost: 90, costGrowth: 1.5 },
    { id: "missileBattery", name: "Missile Battery", icon: MISSILE_BATTERY_ICON, level: 0, baseCost: 200, costGrowth: 1.75 },
  ];
}

/** Some buildings change name as they tier up — real infrastructure progression, not just a number. */
function buildingDisplayName(b: PlanetBuilding): string {
  if (b.id === "powerplant") {
    if (b.level >= 4) return "Nuclear Plant";
    if (b.level >= 2) return "Coal Plant";
    return "Dam";
  }
  if (b.id === "factory") {
    return b.level >= 3 ? "Giga Factory" : "Factory";
  }
  if (b.id === "warehouse") {
    return b.level >= 3 ? "Mega Warehouse" : "Warehouse";
  }
  return b.name;
}

/** Merges a saved building list against the current default set — so a save made before a new
 * building type existed doesn't crash on load, it just starts that building at level 0. Only
 * `level` is actually restored from the save; icon/name/cost fields always come from the current
 * code, so a save made under an older icon path or balance pass never freezes in stale data
 * (e.g. a since-renamed/moved icon URL rendering as a broken image forever). */
function reconcileBuildings(saved: PlanetBuilding[]): PlanetBuilding[] {
  return createDefaultBuildings().map((def) => {
    const s = saved.find((x) => x.id === def.id);
    return s ? { ...def, level: s.level ?? def.level } : def;
  });
}

/** The Kenney icon set here is plain white silhouettes meant to be tinted at runtime — Babylon's
 * GUI Image control has no built-in tint, so instead each icon sits on a small colored badge,
 * which is what actually gives every resource/building its own readable identity. */
function createIconBadge(name: string, iconUrl: string, color: string, size: number): Ellipse {
  const badge = new Ellipse(`badge-${name}`);
  badge.widthInPixels = size;
  badge.heightInPixels = size;
  badge.thickness = 0;
  badge.background = color;
  badge.isHitTestVisible = false;
  const icon = new Image(`badgeIcon-${name}`, iconUrl);
  icon.widthInPixels = Math.round(size * 0.6);
  icon.heightInPixels = Math.round(size * 0.6);
  badge.addControl(icon);
  return badge;
}

/** This system's bodies today — designed so additional systems can be generated the same way later. */
const SOLAR_SYSTEM_BODY_COUNT = 50;

/** Minimum map-unit distance enforced between any two bodies, so icons (which stay a fixed
 * readable pixel size regardless of zoom) don't land on top of each other. */
const MIN_BODY_SEPARATION = 5.5;
const PLACEMENT_ATTEMPTS = 30;

/** Generates one system's worth of bodies, continuing the outward radius from `startRadius` —
 * calling this again with the previous call's `endRadius` (plus a gap) lays out an additional,
 * farther-out system on the same continuous map, reusing every existing pan/zoom/fog-of-war/
 * colonization mechanic as-is instead of needing a separate scene or state layer. `nameSuffix`
 * keeps the two systems' planet names from colliding (both calls draw from the same name pool). */
function generateSolarSystem(bodyCount: number, startRadius: number, nameSuffix: string): { bodies: SolarBody[]; endRadius: number } {
  const names = pickUniqueNames(bodyCount).map((n) => `${n}${nameSuffix}`);
  const bodies: SolarBody[] = [];
  let radius = startRadius;
  for (let i = 0; i < bodyCount; i++) {
    radius += 3.4 + Math.random() * 2.6;
    let pos = new Vector3(radius, 0, 0);
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const candidate = new Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      if (!bodies.some((b) => Vector3.Distance(b.pos, candidate) < MIN_BODY_SEPARATION)) {
        pos = candidate;
        break;
      }
      pos = candidate; // last attempt's position is used even if still a bit close
    }
    bodies.push({
      pos,
      mineable: false,
      name: names[i],
      kind: Math.random() < 0.35 ? "planet" : "moon",
      yieldType: "minerals",
      specialization: rollSpecialization(),
    });
  }
  // A handful of this system's bodies are actually claimable resource nodes; the rest are backdrop.
  // Proportional (not a flat count) so a smaller second system doesn't skew disproportionately mineable.
  const mineableCount = Math.min(bodies.length, Math.round(bodies.length * 0.22) + Math.floor(Math.random() * 5));
  const order = bodies.map((_, idx) => idx).sort(() => Math.random() - 0.5);
  order.slice(0, mineableCount).forEach((idx, pos) => {
    bodies[idx].mineable = true;
    // Roughly a third of this system's mineable bodies hold tools instead of plain minerals —
    // the rare materials each planet needs to be surveyed for before you can act on them.
    bodies[idx].yieldType = pos % 3 === 0 ? "tools" : "minerals";
  });
  return { bodies, endRadius: radius };
}

/** A second, farther-out system — the first taste of a wider galaxy beyond the home system,
 * laid out immediately past it on the same map (see generateSolarSystem's doc comment). */
const SECOND_SYSTEM_BODY_COUNT = 24;
const SECOND_SYSTEM_GAP = 25;

function generateGalaxy(): SolarBody[] {
  const system1 = generateSolarSystem(SOLAR_SYSTEM_BODY_COUNT, 6, "");
  const system2 = generateSolarSystem(SECOND_SYSTEM_BODY_COUNT, system1.endRadius + SECOND_SYSTEM_GAP, " II");
  return [...system1.bodies, ...system2.bodies];
}

/** Reads the reward fields off a completed mission and writes them straight into the saved
 * game's Home storage, matching the SaveData shape — used from main.ts after a mission ends,
 * when no live StrategicScene instance exists to deposit into directly (it was disposed when
 * the player launched the mission). Mirrors loadSaveData()'s own tolerant error handling. */
export function applyMissionRewardToSave(mineralsReward: number, energyReward: number) {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as SaveData;
    data.home.storage.minerals = (data.home.storage.minerals ?? 0) + mineralsReward;
    data.home.storage.energy = (data.home.storage.energy ?? 0) + energyReward;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn("[Mission] Failed to apply mission reward.", err);
  }
}

export function createStrategicScene(engine: Engine, onLaunchMission?: () => void): IGameScene {
  const savedData = loadSaveData();

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.02, 0.02, 0.06, 1);

  // A camera is required for Scene.render() to run cleanly, but all visuals here are
  // flat 2D GUI controls — the camera itself is never used to view any 3D content.
  new ArcRotateCamera("strategicCamera", -Math.PI / 2, 0, 10, Vector3.Zero(), scene);

  const canvas = engine.getRenderingCanvas() as HTMLCanvasElement;
  // Right-click is used to colonize planets here instead of opening the browser context menu.
  // Colonizing is triggered off "contextmenu" rather than a pointerdown button check: on
  // touchpads (common on laptops), a right-click gesture often only ever fires contextmenu,
  // with no corresponding pointerdown/button=2 event at all.
  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    tryColonizeAt(e);
  };
  canvas.addEventListener("contextmenu", onContextMenu);

  // Zoom is wired to the native "wheel" event directly, not Babylon's PointerEventTypes.POINTERWHEEL:
  // that abstraction depends on camera.attachControl() having been called to hook up wheel handling,
  // which this GUI-only scene deliberately never does (no 3D content for a camera to control here).
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.min(MAX_ZOOM, Math.max(dynamicMinZoom, mapRoot.scaleX * zoomFactor));
    mapRoot.scaleX = newScale;
    mapRoot.scaleY = newScale;
    applyZoomCounterScale(newScale);
    revealVisibleBodies();
  };
  canvas.addEventListener("wheel", onWheel, { passive: false });

  // Arrow-key panning: a fully keyboard-driven fallback for pan, since drag relies on the
  // browser correctly reporting pointermove with a button held — not guaranteed on every
  // trackpad/driver combination the way plain keydown is.
  const PAN_KEY_SPEED = 600; // pixels/sec at scale 1
  const onKeyDown = (e: KeyboardEvent) => {
    if (ui.focusedControl) return; // don't steal arrow keys from a focused text input (e.g. rename)
    const step = PAN_KEY_SPEED / 60;
    if (e.key === "ArrowLeft") mapRoot.leftInPixels += step;
    else if (e.key === "ArrowRight") mapRoot.leftInPixels -= step;
    else if (e.key === "ArrowUp") mapRoot.topInPixels += step;
    else if (e.key === "ArrowDown") mapRoot.topInPixels -= step;
    else return;
    e.preventDefault();
    revealVisibleBodies();
  };
  window.addEventListener("keydown", onKeyDown);

  // Shift-click adds a ship to the current fleet selection instead of replacing it — tracked
  // globally rather than read off the click event, since Babylon GUI's click payload doesn't
  // carry keyboard modifier state.
  let isShiftDown = false;
  const onShiftKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Shift") isShiftDown = true;
  };
  const onShiftKeyUp = (e: KeyboardEvent) => {
    if (e.key === "Shift") isShiftDown = false;
  };
  window.addEventListener("keydown", onShiftKeyDown);
  window.addEventListener("keyup", onShiftKeyUp);

  // Single-press hotkeys — panel toggles and fleet-select shortcuts. Safe to reference panels/
  // selection state declared later in this function: this listener only ever runs from a real,
  // later keypress, long after the whole synchronous setup below has finished (same forward-
  // reference pattern used throughout this file).
  const onHotkeyDown = (e: KeyboardEvent) => {
    if (ui.focusedControl) return;
    switch (e.key.toLowerCase()) {
      case "t":
        techTreePanel.isVisible = !techTreePanel.isVisible;
        if (techTreePanel.isVisible) rebuildTechTreeRows();
        break;
      case "g":
        settingsPanel.isVisible = !settingsPanel.isVisible;
        break;
      case "c":
        selectedRadars.forEach((s) => setRadarSelected(s, false));
        selectedRadars.clear();
        if (selectedColonist) setColonistSelected(selectedColonist, false);
        selectedColonist = null;
        combatShips.forEach((s) => {
          selectedCombats.add(s);
          setCombatSelected(s, true);
        });
        break;
      case "r":
        selectedCombats.forEach((s) => setCombatSelected(s, false));
        selectedCombats.clear();
        if (selectedColonist) setColonistSelected(selectedColonist, false);
        selectedColonist = null;
        radarShips.forEach((s) => {
          selectedRadars.add(s);
          setRadarSelected(s, true);
        });
        break;
      case "escape":
        techTreePanel.isVisible = false;
        settingsPanel.isVisible = false;
        statsPanel.isVisible = false;
        developPanel.isVisible = false;
        selectedCombats.forEach((s) => setCombatSelected(s, false));
        selectedCombats.clear();
        selectedRadars.forEach((s) => setRadarSelected(s, false));
        selectedRadars.clear();
        if (selectedColonist) setColonistSelected(selectedColonist, false);
        selectedColonist = null;
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  window.addEventListener("keydown", onHotkeyDown);

  const ui = AdvancedDynamicTexture.CreateFullscreenUI("StrategicUI", true, scene);

  // ---------------------------------------------------------------------
  // Starfield background (procedurally scattered star sprites, fixed — does not pan/zoom)
  // ---------------------------------------------------------------------
  const backdrop = new Rectangle("backdrop");
  backdrop.width = "100%";
  backdrop.height = "100%";
  backdrop.thickness = 0;
  backdrop.background = "#05050f";
  backdrop.isHitTestVisible = false;
  ui.addControl(backdrop);

  for (let i = 0; i < 160; i++) {
    const star = new Image(`star-${i}`, STAR_ICONS[i % STAR_ICONS.length]);
    const size = 4 + Math.random() * 10;
    star.widthInPixels = size;
    star.heightInPixels = size;
    star.alpha = 0.35 + Math.random() * 0.65;
    star.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    star.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    star.leftInPixels = (Math.random() - 0.5) * 1800;
    star.topInPixels = (Math.random() - 0.5) * 1200;
    star.isHitTestVisible = false;
    ui.addControl(star);
  }

  // ---------------------------------------------------------------------
  // Map root: every planet/resource/ship icon lives here. Panning moves this
  // container's left/top; zooming scales it — both apply to all children for free.
  // ---------------------------------------------------------------------
  const mapRoot = new Container("mapRoot");
  mapRoot.width = "100%";
  mapRoot.height = "100%";
  mapRoot.isHitTestVisible = false;
  // Container clips children to its own measured rect by default, and that clip box doesn't
  // rescale consistently with scaleX/scaleY — at low zoom this silently clips out bodies that
  // are mathematically within view, cutting the whole system down to whatever's near the center.
  mapRoot.clipChildren = false;
  mapRoot.clipContent = false;
  ui.addControl(mapRoot);

  function mapToPixels(mapX: number, mapZ: number) {
    return { left: mapX * BASE_SCALE, top: mapZ * BASE_SCALE };
  }

  // Orbit rings scale normally with zoom (so they visibly "close in" as you zoom out), but every
  // icon/ring/label registered here is counter-scaled to stay a constant, readable on-screen size —
  // otherwise bodies far from the star would shrink to sub-pixel and vanish long before the system
  // actually finishes fitting on screen.
  const zoomIndependentControls: Control[] = [];
  function applyZoomCounterScale(mapScale: number) {
    // Partial (not full) compensation: icons stay much more visible when zoomed way out than
    // raw linear shrinking would allow, but still shrink somewhat at extreme zoom-out so nearby
    // bodies don't fully overlap once positions compress enough to fit the whole system on screen.
    const counterScale = Math.max(1, Math.pow(1 / mapScale, 0.55));
    for (const control of zoomIndependentControls) {
      control.scaleX = counterScale;
      control.scaleY = counterScale;
    }
  }

  // ---------------------------------------------------------------------
  // Town Center (home planet icon)
  // ---------------------------------------------------------------------
  const townCenterPos = new Vector3(0, 0, 0);
  const townCenterIcon = new Image("townCenter", PLANET_ICON);
  townCenterIcon.widthInPixels = 44;
  townCenterIcon.heightInPixels = 44;
  townCenterIcon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  townCenterIcon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  {
    const p = mapToPixels(townCenterPos.x, townCenterPos.z);
    townCenterIcon.leftInPixels = p.left;
    townCenterIcon.topInPixels = p.top;
  }
  townCenterIcon.onPointerClickObservable.add(() => {
    if (isShiftDown && (selectedCombats.size > 0 || selectedRadars.size > 0)) {
      if (selectedCombats.size > 0) orderCombatTo(townCenterPos, true);
      if (selectedRadars.size > 0) orderRadarTo(townCenterPos, true);
      return;
    }
    toggleDevelopmentPanel(homeTarget);
  });
  mapRoot.addControl(townCenterIcon);
  zoomIndependentControls.push(townCenterIcon);

  const townCenterLabel = new TextBlock("townCenterLabel", "Town Center");
  townCenterLabel.color = "#cfe8ff";
  townCenterLabel.fontSize = 14;
  townCenterLabel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  townCenterLabel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  townCenterLabel.isHitTestVisible = false;
  townCenterLabel.leftInPixels = townCenterIcon.leftInPixels;
  townCenterLabel.topInPixels = townCenterIcon.topInPixels + 36;
  mapRoot.addControl(townCenterLabel);
  zoomIndependentControls.push(townCenterLabel);

  // ---------------------------------------------------------------------
  // The galaxy's planets: a randomly generated layout every session, spanning two systems laid
  // out back-to-back on one continuous map (see generateGalaxy()/generateSolarSystem() — the
  // AI empire's bases end up in the farther, second system, since base placement always prefers
  // the farthest bodies). A few bodies are mineable (claimable by clicking, then yield passively
  // until depleted) and track towards "conquering" the galaxy; the rest are decorative backdrop.
  // ---------------------------------------------------------------------
  let ownedPlanetsCount = 0;
  // Declared here (not down in the Era/Develop-Planet section where they're used) so the HUD's
  // very first synchronous refreshHud() call — which runs before that section executes — can
  // read them without hitting a temporal-dead-zone error.
  let alloysDiscovered = savedData?.alloysDiscovered ?? false;
  const stats: GameStats = { ...createDefaultStats(), ...savedData?.stats };
  const homeTarget: DevelopTarget = {
    key: "home",
    getLabel: () => "Develop: Town Center",
    buildings: savedData ? reconcileBuildings(savedData.home.buildings) : createDefaultBuildings(),
    storage: savedData?.home.storage ?? { minerals: 300, energy: 150, alloys: 0, tools: 0 },
    capacity: savedData?.home.capacity ?? HOME_STORAGE_CAPACITY,
    mapPosition: townCenterPos,
    population: savedData?.home.population ?? HOME_BASE_POPULATION,
    populationCap: savedData?.home.populationCap ?? HOME_BASE_POPULATION_CAP,
    growthProgress: 0,
    specialization: "balanced",
    integrity: HOME_INTEGRITY_MAX,
  };
  const allDevelopTargets: DevelopTarget[] = [homeTarget];
  let currentDevelopTarget: DevelopTarget = homeTarget;

  const solarSystem = savedData ? reconstructSolarSystem(savedData.solarSystem) : generateGalaxy();

  // The zoom-out floor is derived from this system's actual size and the current viewport,
  // not a fixed guess — however many bodies exist, zooming out fully always reveals all of them.
  const maxBodyRadius = Math.max(...solarSystem.map((b) => b.pos.length()), 1);
  const viewportMin = Math.min(canvas.clientWidth || 1200, canvas.clientHeight || 800);
  const dynamicMinZoom = Math.min(MAX_ZOOM, Math.max(0.02, (viewportMin * 0.46) / (maxBodyRadius * BASE_SCALE)));

  // ---------------------------------------------------------------------
  // Fog of war: every body's data exists from the start, but its icon/ring/label
  // stay hidden until "discovered" — a handful of close planets are revealed
  // immediately, the rest reveal progressively as you zoom out far enough to
  // actually see where they are.
  // ---------------------------------------------------------------------
  const INITIAL_REVEAL_RADIUS = 14;
  const bodyControls: Control[][] = solarSystem.map(() => []);
  const discovered: boolean[] = solarSystem.map(() => false);
  let discoveredCount = 0;

  function registerBodyControl(index: number, control: Control) {
    control.isVisible = false;
    bodyControls[index].push(control);
  }

  function revealBody(index: number) {
    if (discovered[index]) return;
    discovered[index] = true;
    discoveredCount++;
    bodyControls[index].forEach((c) => (c.isVisible = true));
  }

  // Checks what's actually on screen right now (accounting for BOTH pan and zoom), not just
  // distance from the star — otherwise panning sideways would never reveal anything new.
  function revealVisibleBodies() {
    const halfW = (canvas.clientWidth || 1200) / 2 + 60;
    const halfH = (canvas.clientHeight || 800) / 2 + 60;
    solarSystem.forEach((body, i) => {
      if (discovered[i]) return;
      const screenX = mapRoot.leftInPixels + body.pos.x * BASE_SCALE * mapRoot.scaleX;
      const screenY = mapRoot.topInPixels + body.pos.z * BASE_SCALE * mapRoot.scaleY;
      if (Math.abs(screenX) <= halfW && Math.abs(screenY) <= halfH) revealBody(i);
    });
  }

  /** Unconditional — "show me the whole system" shouldn't depend on screen-space projection
   * math at all, unlike the pan/zoom-driven reveal above. */
  function revealAllBodies() {
    solarSystem.forEach((_, i) => revealBody(i));
  }

  /** Decorative planets, tracked outside the GUI so a raw right-click can hit-test them directly. */
  interface DecorativePlanet {
    index: number;
    pos: Vector3;
    sizePx: number;
    colonizedRing: Ellipse;
    colonized: boolean;
    name: string;
    nameLabel: TextBlock;
    developTarget: DevelopTarget;
  }
  const decorativePlanets: DecorativePlanet[] = [];
  /** Lets save/load restore mineable-node claim state without duplicating the claim logic.
   * getRemaining/setRemaining/depleteOne back the resource-depletion mechanic — a claimed node
   * eventually runs dry rather than yielding forever, pushing the player to keep expanding. */
  const resourceNodeClaims = new Map<
    number,
    { claim: () => void; isOwned: () => boolean; getRemaining: () => number; setRemaining: (value: number) => void; depleteOne: () => number }
  >();
  const NODE_RESERVE_BASE = 3000;
  /** Populated once decorativePlanets is complete (see "AI empire" section below); the click
   * handler below only reads from it once clicked, long after this closure captures it. */
  const aiBaseByIndex = new Map<number, AiBase>();

  function createPlanetNameLabel(
    index: number,
    name: string,
    p: { left: number; top: number },
    offsetY: number
  ): TextBlock {
    const label = new TextBlock(`name-${name}`, name);
    label.color = "#c9d6e8";
    label.fontSize = 12;
    label.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    label.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    label.isHitTestVisible = false;
    label.leftInPixels = p.left;
    label.topInPixels = p.top + offsetY;
    mapRoot.addControl(label);
    zoomIndependentControls.push(label);
    registerBodyControl(index, label);
    return label;
  }

  // Faint orbit rings, purely decorative.
  solarSystem.forEach((body, i) => {
    const orbitDiameterPx = body.pos.length() * BASE_SCALE * 2;
    const orbitRing = new Ellipse(`orbitRing-${i}`);
    orbitRing.widthInPixels = orbitDiameterPx;
    orbitRing.heightInPixels = orbitDiameterPx;
    orbitRing.thickness = 1;
    orbitRing.color = "rgba(255,255,255,0.12)";
    orbitRing.background = "transparent";
    orbitRing.isHitTestVisible = false;
    orbitRing.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    orbitRing.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(orbitRing);
    registerBodyControl(i, orbitRing);
  });

  solarSystem.forEach((body, i) => {
    if (!body.mineable) {
      // Decorative planet: a random variant sprite, colonizable by right-clicking it
      // once a colonist ship is occupying it (see isColonistShipAt below).
      const p = mapToPixels(body.pos.x, body.pos.z);

      const colonizedRing = new Ellipse(`colonizedRing-${i}`);
      colonizedRing.widthInPixels = 56;
      colonizedRing.heightInPixels = 56;
      colonizedRing.thickness = 3;
      colonizedRing.color = "#4a90e2";
      colonizedRing.background = "transparent";
      colonizedRing.isVisible = false;
      colonizedRing.isHitTestVisible = false;
      colonizedRing.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      colonizedRing.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
      colonizedRing.leftInPixels = p.left;
      colonizedRing.topInPixels = p.top;
      mapRoot.addControl(colonizedRing);
      zoomIndependentControls.push(colonizedRing);

      const icon = new Image(`planet-${i}`, PLANET_VARIANT_ICONS[Math.floor(Math.random() * PLANET_VARIANT_ICONS.length)]);
      const size = body.kind === "planet" ? 26 + Math.random() * 16 : 10 + Math.random() * 8;
      icon.widthInPixels = size;
      icon.heightInPixels = size;
      icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
      icon.leftInPixels = p.left;
      icon.topInPixels = p.top;

      const nameLabel = createPlanetNameLabel(i, body.name, p, size / 2 + 14);

      const planetState: DecorativePlanet = {
        index: i,
        pos: body.pos,
        sizePx: size,
        colonizedRing,
        colonized: false,
        name: body.name,
        nameLabel,
        developTarget: {
          key: `planet-${i}`,
          getLabel: () => `Develop: ${planetState.name}`,
          rename: (newName: string) => {
            planetState.name = newName;
            planetState.nameLabel.text = newName;
          },
          buildings: createDefaultBuildings(),
          storage: emptyStorage(),
          capacity: body.kind === "planet" ? PLANET_STORAGE_CAPACITY : MOON_STORAGE_CAPACITY,
          mapPosition: body.pos,
          // Nobody lives here until it's colonized — markPlanetColonized() seeds real values.
          population: 0,
          populationCap: 0,
          growthProgress: 0,
          specialization: body.specialization,
          integrity: COLONY_INTEGRITY_MAX,
        },
      };

      icon.onPointerClickObservable.add(() => {
        const base = aiBaseByIndex.get(i);
        if (base && base.alive) {
          // An enemy-held planet: only an attack order makes sense here, not colonization.
          if (selectedCombats.size > 0) orderCombatTo(body.pos, isShiftDown);
          return;
        }
        const hasFleetSelection = selectedColonist !== null || selectedCombats.size > 0 || selectedRadars.size > 0;
        if (planetState.colonized && !(isShiftDown && hasFleetSelection)) {
          toggleDevelopmentPanel(planetState.developTarget);
        } else if (selectedColonist) {
          orderColonistTo(selectedColonist, body.pos);
        } else if (selectedCombats.size > 0) {
          orderCombatTo(body.pos, isShiftDown);
        } else if (selectedRadars.size > 0) {
          orderRadarTo(body.pos, isShiftDown);
        }
      });
      mapRoot.addControl(icon);
      zoomIndependentControls.push(icon);
      registerBodyControl(i, icon);
      decorativePlanets.push(planetState);
      return;
    }

    const p = mapToPixels(body.pos.x, body.pos.z);

    const claimedRing = new Ellipse(`claimedRing-${i}`);
    claimedRing.widthInPixels = 60;
    claimedRing.heightInPixels = 60;
    claimedRing.thickness = 3;
    claimedRing.color = "#36d44c";
    claimedRing.background = "transparent";
    claimedRing.isVisible = false;
    claimedRing.isHitTestVisible = false;
    claimedRing.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    claimedRing.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    claimedRing.leftInPixels = p.left;
    claimedRing.topInPixels = p.top;
    mapRoot.addControl(claimedRing);
    zoomIndependentControls.push(claimedRing);

    const icon = new Ellipse(`resourceNode-${i}`);
    icon.widthInPixels = 30;
    icon.heightInPixels = 30;
    icon.thickness = 2;
    icon.color = body.yieldType === "tools" ? "#d8dee8" : "#ffd98a";
    icon.background = body.yieldType === "tools" ? "#5a6678" : "#8a6a2a";
    icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    icon.leftInPixels = p.left;
    icon.topInPixels = p.top;
    createPlanetNameLabel(i, body.name, p, 32);

    let owned = false;
    let remaining = Math.round(NODE_RESERVE_BASE * (0.75 + Math.random() * 0.5));
    const claim = () => {
      if (owned) return;
      owned = true;
      claimedRing.isVisible = true;
      ownedPlanetsCount++;
      refreshPlanetsStat();
      notify(`${body.name} claimed — now yielding ${body.yieldType} passively.`);
      playSfx("claim");
      stats.nodesClaimed++;
    };
    resourceNodeClaims.set(i, {
      claim,
      isOwned: () => owned,
      getRemaining: () => remaining,
      setRemaining: (value) => {
        remaining = value;
        if (remaining <= 0) {
          icon.background = "#2a2a2a";
          icon.color = "#4a4a4a";
        }
      },
      depleteOne: () => {
        if (remaining <= 0) return 0;
        const amount = Math.min(MINERALS_PER_TICK, remaining);
        remaining -= amount;
        if (remaining <= 0) {
          icon.background = "#2a2a2a";
          icon.color = "#4a4a4a";
          notify(`${body.name}'s resource node has run dry.`);
        }
        return amount;
      },
    });

    icon.onPointerClickObservable.add(() => claim());
    mapRoot.addControl(icon);
    zoomIndependentControls.push(icon);
    registerBodyControl(i, icon);
  });

  // Reveal whatever's initially close enough to be "known" from the start.
  solarSystem.forEach((body, i) => {
    if (body.pos.length() <= INITIAL_REVEAL_RADIUS) revealBody(i);
  });

  // ---------------------------------------------------------------------
  // AI empire: the farthest couple of decorative planets become hostile bases.
  // ---------------------------------------------------------------------
  let homeIntegrity = HOME_INTEGRITY_MAX;
  let gameOver: "victory" | "defeat" | null = null;
  const aiBases: AiBase[] = [];
  const aiRaiders: AiRaider[] = [];

  function spawnAiBase(planet: DecorativePlanet) {
    const p = mapToPixels(planet.pos.x, planet.pos.z);
    const ring = new Ellipse(`aiBaseRing-${planet.index}`);
    ring.widthInPixels = 64;
    ring.heightInPixels = 64;
    ring.thickness = 3;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    ring.leftInPixels = p.left;
    ring.topInPixels = p.top;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);
    registerBodyControl(planet.index, ring);

    const badge = createIconBadge(`aiBaseBadge-${planet.index}`, AI_BASE_ICON, "#e24a4a", 20);
    badge.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    badge.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    badge.leftInPixels = p.left;
    badge.topInPixels = p.top - 26;
    badge.isHitTestVisible = false;
    mapRoot.addControl(badge);
    zoomIndependentControls.push(badge);
    registerBodyControl(planet.index, badge);

    const base: AiBase = {
      planetIndex: planet.index,
      pos: planet.pos,
      power: AI_BASE_INITIAL_POWER,
      alive: true,
      ring,
      badge,
      raidCooldownMs: AI_BASE_RAID_COOLDOWN_MS,
    };
    aiBases.push(base);
    aiBaseByIndex.set(planet.index, base);
    return base;
  }

  decorativePlanets
    .filter((p) => p.pos.length() > INITIAL_REVEAL_RADIUS * 2)
    .sort((a, b) => b.pos.length() - a.pos.length())
    .slice(0, AI_BASE_COUNT)
    .forEach(spawnAiBase);

  // Difficulty curve: a second hostile faction's base appears once the player reaches one era
  // past Space Age, and raider power keeps climbing with every era after that — the threat
  // scales with the player's own progress instead of staying flat all game. SPACE_AGE_ERA_INDEX
  // is declared later in this function, but this is only ever read from callbacks that run well
  // after the whole synchronous setup below has finished (same forward-reference pattern used
  // throughout this file) — never evaluated directly at this point in the setup.
  let reinforcementSpawned = savedData?.reinforcementSpawned ?? false;
  // Recreate the reinforcement base synchronously on load (before applySavedState runs) if this
  // save already had one — otherwise aiBaseByIndex would have no entry for it to restore into.
  if (reinforcementSpawned) {
    const candidate = decorativePlanets.filter((p) => !aiBaseByIndex.get(p.index)?.alive).sort((a, b) => b.pos.length() - a.pos.length())[0];
    if (candidate) spawnAiBase(candidate);
  }
  function maybeSpawnReinforcementBase() {
    if (reinforcementSpawned || currentEraIndex < SPACE_AGE_ERA_INDEX + 1) return;
    reinforcementSpawned = true;
    const candidate = decorativePlanets
      .filter((p) => !p.colonized && !aiBaseByIndex.get(p.index)?.alive)
      .sort((a, b) => b.pos.length() - a.pos.length())[0];
    if (!candidate) return;
    spawnAiBase(candidate);
    notify(`A second hostile faction has fortified a base at ${candidate.name}!`);
  }

  function destroyCombatShip(ship: CombatShip) {
    const idx = combatShips.indexOf(ship);
    if (idx === -1) return;
    combatShips.splice(idx, 1);
    selectedCombats.delete(ship);
    const imgIdx = zoomIndependentControls.indexOf(ship.image);
    if (imgIdx !== -1) zoomIndependentControls.splice(imgIdx, 1);
    const ringIdx = zoomIndependentControls.indexOf(ship.ring);
    if (ringIdx !== -1) zoomIndependentControls.splice(ringIdx, 1);
    ship.image.dispose();
    ship.ring.dispose();
  }

  /** Focus-fire damage distribution: drains one ship's HP fully before moving to the next,
   * destroying only as many as the incoming power actually warrants, instead of an all-or-
   * nothing fleet wipe. Returns how many ships were destroyed. */
  function applyDamageToFleet(ships: CombatShip[], totalDamage: number): number {
    let remaining = totalDamage;
    let destroyedCount = 0;
    for (const ship of ships.slice()) {
      if (remaining <= 0) break;
      if (remaining >= ship.hp) {
        remaining -= ship.hp;
        destroyCombatShip(ship);
        destroyedCount++;
      } else {
        ship.hp -= remaining;
        remaining = 0;
      }
    }
    return destroyedCount;
  }

  function destroyAiRaider(raider: AiRaider) {
    const idx = aiRaiders.indexOf(raider);
    if (idx === -1) return;
    aiRaiders.splice(idx, 1);
    const imgIdx = zoomIndependentControls.indexOf(raider.image);
    if (imgIdx !== -1) zoomIndependentControls.splice(imgIdx, 1);
    const ringIdx = zoomIndependentControls.indexOf(raider.ring);
    if (ringIdx !== -1) zoomIndependentControls.splice(ringIdx, 1);
    raider.image.dispose();
    raider.ring.dispose();
  }

  function destroyAiBase(base: AiBase) {
    if (!base.alive) return;
    base.alive = false;
    base.ring.isVisible = false;
    base.badge.isVisible = false;
    notify(`Enemy base at ${decorativePlanets.find((p) => p.index === base.planetIndex)?.name ?? "?"} destroyed!`);
    stats.aiBasesDestroyed++;
    if (aiBases.length > 0 && aiBases.every((b) => !b.alive)) triggerVictory();
  }

  function spawnAiRaider(base: AiBase) {
    const mapPosition = base.pos.clone();
    const id = `${base.planetIndex}-${aiRaiders.length}-${Date.now()}`;

    const ring = new Ellipse(`aiRaiderRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`aiRaider-${id}`, AI_RAIDER_ICON, "#e24a4a", 28);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const hasRadarCoverage = radarShips.some((s) => Vector3.Distance(s.mapPosition, base.pos) <= RADAR_SCAN_RANGE);
    // Colonies are now also fair game — not just Home — though Home stays the more likely target.
    const colonizedTargets = allDevelopTargets.filter((t) => t !== homeTarget);
    const targetPlanet =
      colonizedTargets.length > 0 && Math.random() < 0.5
        ? colonizedTargets[Math.floor(Math.random() * colonizedTargets.length)]
        : homeTarget;
    // Raider power climbs with every era past Space Age — the threat escalates as the player
    // advances instead of staying flat for the whole game.
    const eraEscalation = Math.max(0, currentEraIndex - SPACE_AGE_ERA_INDEX) * 3;
    const raider: AiRaider = {
      image,
      ring,
      mapPosition,
      target: targetPlanet.mapPosition.clone(),
      power: AI_RAIDER_POWER + eraEscalation,
      warned: hasRadarCoverage,
      targetPlanet,
    };
    const p = mapToPixels(mapPosition.x, mapPosition.z);
    image.leftInPixels = p.left;
    image.topInPixels = p.top;
    ring.leftInPixels = p.left;
    ring.topInPixels = p.top;
    aiRaiders.push(raider);
    if (hasRadarCoverage) {
      notify(`Radar detected an enemy raider launching — it's approaching ${targetLabel(targetPlanet)}!`);
      playSfx("raidWarning");
    }
  }

  function updateAiRaiderVisualPosition(raider: AiRaider) {
    const p = mapToPixels(raider.mapPosition.x, raider.mapPosition.z);
    raider.image.leftInPixels = p.left;
    raider.image.topInPixels = p.top;
    raider.ring.leftInPixels = p.left;
    raider.ring.topInPixels = p.top;
  }

  function targetLabel(target: DevelopTarget): string {
    return target === homeTarget ? "Home" : target.getLabel().replace("Develop: ", "");
  }

  /** A colony that loses all its integrity is sacked rather than lost outright — unlike Home,
   * raiding a colony to zero can't end the game, it just costs stockpile and population. */
  function sackColony(target: DevelopTarget, label: string) {
    (["minerals", "energy", "alloys", "tools"] as const).forEach((resource) => {
      target.storage[resource] = Math.floor(target.storage[resource] * 0.7);
    });
    const populationLoss = Math.min(target.population, 1 + Math.floor(Math.random() * 2));
    target.population = Math.max(0, target.population - populationLoss);
    target.integrity = COLONY_INTEGRITY_MAX;
    notify(`${label} was sacked! Lost 30% of its stockpile and ${populationLoss} citizen(s).`);
    if (currentDevelopTarget === target) refreshDevelopPanel();
    refreshHud();
  }

  /** A raider that reaches its target (Home or a colony) is always consumed — abstracted as a
   * single-shot raid rather than tracking per-ship damage, to keep the outcome legible: either
   * the defense fully holds (no losses) or it's overwhelmed (ships take focus-fire damage, the
   * target's integrity takes the rest). Minefield weakens the raider before anything else; Flak
   * adds static defense power alongside combat ships; Shield Dome absorbs damage that still gets
   * through after ships are resolved — all three read off whichever planet is actually raided. */
  function resolveRaid(raider: AiRaider) {
    const target = raider.targetPlanet;
    const minefield = target.buildings.find((b) => b.id === "minefield")!;
    const flak = target.buildings.find((b) => b.id === "flak")!;
    const shield = target.buildings.find((b) => b.id === "shield")!;
    const label = targetLabel(target);

    const effectivePower = Math.max(0, raider.power - minefield.level * 4);
    const defenders = combatShips.filter((s) => Vector3.Distance(s.mapPosition, target.mapPosition) <= AI_DEFENSE_RANGE);
    const defensePower = defenders.length * COMBAT_SHIP_POWER + flak.level * 6;

    if (defensePower >= effectivePower) {
      notify(minefield.level > 0 && effectivePower < raider.power ? `Minefield weakened the raider — repelled at ${label}!` : `Raid repelled at ${label}!`);
      playSfx("raidRepelled");
      stats.raidsRepelled++;
      return;
    }

    // Overwhelmed — the raider's power hits the defending fleet focus-fire style (destroying only
    // as many ships as that damage actually warrants, not the whole fleet), then whatever's left
    // over carries through to the target's integrity.
    const destroyedCount = applyDamageToFleet(defenders, effectivePower);

    const damage = Math.max(0, effectivePower - defensePower - shield.level * 10);
    if (damage <= 0) {
      notify(destroyedCount > 0 ? `Defenders took losses (${destroyedCount}) at ${label}, but the Shield Dome absorbed the rest of the raid.` : `Shield Dome absorbed the raid at ${label}.`);
      return;
    }
    playSfx("raidDamage");
    stats.raidsTakenDamage++;

    if (target === homeTarget) {
      homeIntegrity = Math.max(0, homeIntegrity - damage);
      notify(destroyedCount > 0 ? `Home raided! Lost ${destroyedCount} combat ship(s) — Home Integrity -${damage}.` : `Home raided! Home Integrity -${damage}.`);
      refreshHomeIntegrityStat();
      if (homeIntegrity <= 0) triggerDefeat();
      return;
    }

    target.integrity = Math.max(0, target.integrity - damage);
    if (currentDevelopTarget === target) refreshDevelopPanel();
    if (target.integrity <= 0) {
      sackColony(target, label);
    } else {
      notify(destroyedCount > 0 ? `${label} raided! Lost ${destroyedCount} combat ship(s) — Colony Integrity -${damage}.` : `${label} raided! Colony Integrity -${damage}.`);
    }
  }

  const aiIntervalId = window.setInterval(() => {
    // The AI stays dormant until the player can actually build Combat Ships to fight back —
    // otherwise a raid could land before there's any way to defend against it.
    if (gameOver || !isSpaceProgramUnlocked()) return;
    maybeSpawnReinforcementBase();
    for (const base of aiBases) {
      if (!base.alive) continue;
      if (base.power < AI_BASE_MAX_POWER) {
        base.power = Math.min(AI_BASE_MAX_POWER, base.power + AI_BASE_POWER_REGEN_PER_TICK);
      }
      base.raidCooldownMs -= AI_TICK_MS;
      if (base.raidCooldownMs <= 0) {
        base.raidCooldownMs = AI_BASE_RAID_COOLDOWN_MS;
        spawnAiRaider(base);
      }

      const attackers = combatShips.filter((s) => Vector3.Distance(s.mapPosition, base.pos) <= AI_CONTACT_RANGE);
      if (attackers.length === 0) continue;
      const attackPower = attackers.length * COMBAT_SHIP_POWER;
      if (attackPower >= base.power) {
        destroyAiBase(base);
      } else {
        const counterDamage = base.power;
        base.power -= attackPower;
        const destroyedCount = applyDamageToFleet(attackers, counterDamage);
        notify(
          destroyedCount > 0
            ? `Attack on enemy base repelled — lost ${destroyedCount} combat ship${destroyedCount > 1 ? "s" : ""}.`
            : "Attack on enemy base repelled — fleet took damage but held."
        );
      }
    }

    // Missile Battery: bombards the nearest alive base from afar, no ships required.
    const missileBattery = homeTarget.buildings.find((b) => b.id === "missileBattery")!;
    if (missileBattery.level > 0) {
      const aliveBases = aiBases.filter((b) => b.alive).sort((a, b) => Vector3.Distance(a.pos, townCenterPos) - Vector3.Distance(b.pos, townCenterPos));
      const target = aliveBases[0];
      if (target) {
        target.power = Math.max(0, target.power - missileBattery.level * 3);
        if (target.power <= 0) destroyAiBase(target);
      }
    }
  }, AI_TICK_MS);

  // ---------------------------------------------------------------------
  // Random events — small, mostly-positive swings that land at Home on an
  // unpredictable cadence, independent of era/AI gating (flavor from turn one).
  // ---------------------------------------------------------------------
  const RANDOM_EVENT_MIN_MS = 60000;
  const RANDOM_EVENT_MAX_MS = 120000;
  const RANDOM_EVENTS: Array<() => void> = [
    () => {
      const amount = 80 + Math.floor(Math.random() * 120);
      depositTo(homeTarget.storage, "minerals", amount, homeTarget.capacity);
      notify(`Mineral Rush! Home gained ${amount} minerals.`);
    },
    () => {
      const amount = 60 + Math.floor(Math.random() * 90);
      depositTo(homeTarget.storage, "energy", amount, homeTarget.capacity);
      notify(`Energy Surge! Home gained ${amount} energy.`);
    },
    () => {
      const tools = 10 + Math.floor(Math.random() * 20);
      depositTo(homeTarget.storage, "tools", tools, homeTarget.capacity);
      notify(`A trade caravan passed through — Home gained ${tools} tools.`);
    },
    () => {
      const resources: Array<keyof PlanetStorage> = ["minerals", "energy", "tools"];
      const resource = resources[Math.floor(Math.random() * resources.length)];
      const loss = Math.min(homeTarget.storage[resource], 20 + Math.floor(Math.random() * 30));
      homeTarget.storage[resource] -= loss;
      notify(`Micrometeorite storm damaged Home's stores — lost ${loss} ${resource}.`);
    },
    () => {
      if (homeTarget.population >= homeTarget.populationCap) {
        const amount = 50;
        depositTo(homeTarget.storage, "minerals", amount, homeTarget.capacity);
        notify(`Refugees sought shelter at Home, but housing is full — they left supplies instead (+${amount} minerals).`);
        return;
      }
      const gained = Math.min(homeTarget.populationCap - homeTarget.population, 1 + Math.floor(Math.random() * 2));
      homeTarget.population += gained;
      notify(`Refugees arrived at Home! +${gained} citizen${gained > 1 ? "s" : ""}.`);
    },
  ];
  let randomEventTimeoutId: number | null = null;
  function scheduleNextRandomEvent() {
    const delay = RANDOM_EVENT_MIN_MS + Math.random() * (RANDOM_EVENT_MAX_MS - RANDOM_EVENT_MIN_MS);
    randomEventTimeoutId = window.setTimeout(() => {
      if (!gameOver) {
        RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)]();
        refreshHud();
        if (developPanel.isVisible) refreshDevelopPanel();
      }
      scheduleNextRandomEvent();
    }, delay);
  }
  scheduleNextRandomEvent();

  // ---------------------------------------------------------------------
  // GUI: minimap — a fixed-scale overview of the whole system, independent of
  // the main view's zoom/pan, so you never lose track of what's been found.
  // Dots reuse the same bodyControls/revealBody plumbing as the real icons,
  // so they appear in lockstep with fog-of-war discovery, for free.
  // ---------------------------------------------------------------------
  const MINIMAP_SIZE = 170;
  const MINIMAP_MARGIN = 10;
  const minimapScale = (MINIMAP_SIZE / 2 - MINIMAP_MARGIN) / maxBodyRadius;

  const minimapPanel = new Rectangle("minimapPanel");
  minimapPanel.widthInPixels = MINIMAP_SIZE;
  minimapPanel.heightInPixels = MINIMAP_SIZE;
  minimapPanel.cornerRadius = 8;
  minimapPanel.thickness = 1;
  minimapPanel.color = "#3a4a66";
  minimapPanel.background = "rgba(5, 8, 18, 0.72)";
  minimapPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  minimapPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  minimapPanel.leftInPixels = 16;
  minimapPanel.topInPixels = -16;
  ui.addControl(minimapPanel);

  solarSystem.forEach((body, i) => {
    const dot = new Ellipse(`minimapDot-${i}`);
    dot.widthInPixels = body.mineable ? 5 : 4;
    dot.heightInPixels = body.mineable ? 5 : 4;
    dot.thickness = 0;
    dot.background = body.mineable ? "#ffd98a" : "#6a7a94";
    dot.isHitTestVisible = false;
    dot.leftInPixels = body.pos.x * minimapScale;
    dot.topInPixels = body.pos.z * minimapScale;
    minimapPanel.addControl(dot);
    registerBodyControl(i, dot);
  });

  const minimapHomeDot = new Ellipse("minimapHomeDot");
  minimapHomeDot.widthInPixels = 7;
  minimapHomeDot.heightInPixels = 7;
  minimapHomeDot.thickness = 0;
  minimapHomeDot.background = "#4ae2d0";
  minimapHomeDot.isHitTestVisible = false;
  minimapPanel.addControl(minimapHomeDot);

  // Click anywhere on the minimap to recenter the main view there, at the current zoom level.
  minimapPanel.isPointerBlocker = true;
  minimapPanel.onPointerDownObservable.add((evt) => {
    const centerX = 16 + MINIMAP_SIZE / 2;
    const centerY = (canvas.clientHeight || 800) - 16 - MINIMAP_SIZE / 2;
    const mapX = (evt.x - centerX) / minimapScale;
    const mapZ = (evt.y - centerY) / minimapScale;
    mapRoot.leftInPixels = -mapX * BASE_SCALE * mapRoot.scaleX;
    mapRoot.topInPixels = -mapZ * BASE_SCALE * mapRoot.scaleY;
    revealVisibleBodies();
  });

  // ---------------------------------------------------------------------
  // Colonist ships: sent to decorative planets, which can then be colonized
  // by right-clicking them while a ship is occupying that position.
  // ---------------------------------------------------------------------
  const colonistShips: ColonistShip[] = [];
  let selectedColonist: ColonistShip | null = null;
  let colonistCounter = 0;

  function isColonistShipAt(pos: Vector3): boolean {
    return colonistShips.some((ship) => Vector3.Distance(ship.mapPosition, pos) <= COLONIZE_RANGE);
  }

  function orderColonistTo(ship: ColonistShip, destination: Vector3) {
    ship.target = destination.clone();
  }

  function setColonistSelected(ship: ColonistShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }

  function selectColonist(ship: ColonistShip) {
    if (selectedColonist && selectedColonist !== ship) {
      setColonistSelected(selectedColonist, false);
    }
    selectedColonist = ship;
    setColonistSelected(ship, true);
  }

  function updateColonistVisualPosition(ship: ColonistShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }

  function spawnColonistShip(origin: Vector3 = townCenterPos): ColonistShip {
    const id = colonistCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`colonistRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#4a90e2";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`colonist-${id}`, COLONIST_ICON, "#4a90e2", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: ColonistShip = { image, ring, mapPosition, target: null };
    image.onPointerClickObservable.add(() => selectColonist(ship));

    updateColonistVisualPosition(ship);
    colonistShips.push(ship);
    return ship;
  }

  // ---------------------------------------------------------------------
  // Cargo / Combat / Radar ships — all built from a planet's own Shipyard (see
  // the Develop Panel), spawning near wherever they were commissioned rather
  // than always at Home, since any colonized planet can build its own fleet.
  // ---------------------------------------------------------------------
  const cargoShips: CargoShip[] = [];
  const combatShips: CombatShip[] = [];
  const radarShips: RadarShip[] = [];
  let selectedCargo: CargoShip | null = null;
  /** Plain click replaces the selection; shift-click adds/removes — see isShiftDown. */
  const selectedCombats = new Set<CombatShip>();
  const selectedRadars = new Set<RadarShip>();
  let cargoCounter = 0;
  let combatCounter = 0;
  let radarCounter = 0;

  function spawnPointNear(origin: Vector3): Vector3 {
    const angle = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * 1.3;
    return new Vector3(origin.x + Math.cos(angle) * r, 0, origin.z + Math.sin(angle) * r);
  }

  function setCargoSelected(ship: CargoShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }
  function selectCargo(ship: CargoShip) {
    if (selectedCargo && selectedCargo !== ship) setCargoSelected(selectedCargo, false);
    selectedCargo = ship;
    setCargoSelected(ship, true);
  }
  function updateCargoVisualPosition(ship: CargoShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }
  function spawnCargoShip(origin: Vector3): CargoShip {
    const id = cargoCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`cargoRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#e2b24a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`cargo-${id}`, CARGO_ICON, "#e2b24a", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: CargoShip = { image, ring, mapPosition, target: null, job: null };
    image.onPointerClickObservable.add(() => selectCargo(ship));
    updateCargoVisualPosition(ship);
    cargoShips.push(ship);
    return ship;
  }

  /** Picks the closest idle (jobless, stationary) cargo ship to the pickup point. */
  function findIdleCargoShip(near: Vector3): CargoShip | undefined {
    const idle = cargoShips.filter((s) => s.job === null && s.target === null);
    idle.sort((a, b) => Vector3.Distance(a.mapPosition, near) - Vector3.Distance(b.mapPosition, near));
    return idle[0];
  }

  function beginCargoPickup(ship: CargoShip) {
    const job = ship.job;
    if (!job) return;
    const actual = Math.min(job.amount, job.from.storage[job.resource], job.to.capacity - job.to.storage[job.resource]);
    if (actual <= 0) {
      ship.job = null;
      return;
    }
    job.from.storage[job.resource] -= actual;
    job.carrying = actual;
    job.phase = "toDropoff";
    ship.target = job.to.mapPosition.clone();
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }

  function completeCargoDropoff(ship: CargoShip) {
    const job = ship.job;
    if (!job) return;
    depositTo(job.to.storage, job.resource, job.carrying, job.to.capacity);
    ship.job = null;
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }

  /** Sends the nearest idle cargo ship to haul `resource` from `from` to `to`. */
  function dispatchCargoShip(from: DevelopTarget, to: DevelopTarget, resource: keyof PlanetStorage, amount: number) {
    const ship = findIdleCargoShip(from.mapPosition);
    if (!ship) {
      console.log("No idle cargo ship available — build one in this planet's Shipyard.");
      return;
    }
    ship.job = { from, to, resource, amount, carrying: 0, phase: "toPickup" };
    if (Vector3.Distance(ship.mapPosition, from.mapPosition) <= ARRIVE_EPSILON) {
      beginCargoPickup(ship);
    } else {
      ship.target = from.mapPosition.clone();
    }
  }

  function setCombatSelected(ship: CombatShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }
  function selectCombat(ship: CombatShip) {
    if (isShiftDown) {
      if (selectedCombats.has(ship)) {
        selectedCombats.delete(ship);
        setCombatSelected(ship, false);
      } else {
        selectedCombats.add(ship);
        setCombatSelected(ship, true);
      }
      return;
    }
    selectedCombats.forEach((s) => setCombatSelected(s, false));
    selectedCombats.clear();
    selectedCombats.add(ship);
    setCombatSelected(ship, true);
  }
  function updateCombatVisualPosition(ship: CombatShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }
  /** Orders the whole current combat selection to move together. Shift-click queues the
   * destination as a rally waypoint instead of replacing the ship's current order. */
  function orderCombatTo(destination: Vector3, append = false) {
    selectedCombats.forEach((ship) => {
      if (append && ship.target) {
        ship.queue.push(destination.clone());
      } else {
        ship.target = destination.clone();
        ship.queue = [];
      }
    });
  }
  function spawnCombatShip(origin: Vector3): CombatShip {
    const id = combatCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`combatRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`combat-${id}`, COMBAT_ICON, "#e24a4a", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: CombatShip = { image, ring, mapPosition, target: null, hp: COMBAT_SHIP_MAX_HP, queue: [] };
    image.onPointerClickObservable.add(() => selectCombat(ship));
    updateCombatVisualPosition(ship);
    combatShips.push(ship);
    return ship;
  }

  function setRadarSelected(ship: RadarShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }
  function selectRadar(ship: RadarShip) {
    if (isShiftDown) {
      if (selectedRadars.has(ship)) {
        selectedRadars.delete(ship);
        setRadarSelected(ship, false);
      } else {
        selectedRadars.add(ship);
        setRadarSelected(ship, true);
      }
      return;
    }
    selectedRadars.forEach((s) => setRadarSelected(s, false));
    selectedRadars.clear();
    selectedRadars.add(ship);
    setRadarSelected(ship, true);
  }
  function updateRadarVisualPosition(ship: RadarShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }
  /** Orders the whole current radar selection to move together. Shift-click queues the
   * destination as a rally waypoint instead of replacing the ship's current order. */
  function orderRadarTo(destination: Vector3, append = false) {
    selectedRadars.forEach((ship) => {
      if (append && ship.target) {
        ship.queue.push(destination.clone());
      } else {
        ship.target = destination.clone();
        ship.queue = [];
      }
    });
  }
  function spawnRadarShip(origin: Vector3): RadarShip {
    const id = radarCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`radarRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#4ae2d0";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`radar-${id}`, RADAR_ICON, "#4ae2d0", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: RadarShip = { image, ring, mapPosition, target: null, queue: [] };
    image.onPointerClickObservable.add(() => selectRadar(ship));
    updateRadarVisualPosition(ship);
    radarShips.push(ship);
    return ship;
  }

  // ---------------------------------------------------------------------
  // Per-frame ship movement
  // ---------------------------------------------------------------------
  const renderObserver = scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    if (!isFinite(dt) || dt <= 0) return;

    for (const ship of colonistShips) {
      if (!ship.target) continue;
      const pos = ship.mapPosition;
      const toTarget = ship.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();

      if (distance <= ARRIVE_EPSILON) {
        pos.x = ship.target.x;
        pos.z = ship.target.z;
        ship.target = null;
        updateColonistVisualPosition(ship);
        continue;
      }

      const step = Math.min(COLONIST_SPEED * dt, distance);
      const direction = toTarget.scale(1 / distance);
      pos.addInPlace(direction.scale(step));
      updateColonistVisualPosition(ship);
    }

    for (const ship of cargoShips) {
      if (!ship.target) continue;
      const pos = ship.mapPosition;
      const toTarget = ship.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();

      if (distance <= ARRIVE_EPSILON) {
        pos.x = ship.target.x;
        pos.z = ship.target.z;
        ship.target = null;
        updateCargoVisualPosition(ship);
        if (ship.job) {
          if (ship.job.phase === "toPickup") beginCargoPickup(ship);
          else completeCargoDropoff(ship);
        }
        continue;
      }

      const step = Math.min(CARGO_SPEED * dt, distance);
      const direction = toTarget.scale(1 / distance);
      pos.addInPlace(direction.scale(step));
      updateCargoVisualPosition(ship);
    }

    for (const ship of combatShips) {
      if (!ship.target) continue;
      const pos = ship.mapPosition;
      const toTarget = ship.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();

      if (distance <= ARRIVE_EPSILON) {
        pos.x = ship.target.x;
        pos.z = ship.target.z;
        ship.target = ship.queue.shift() ?? null;
        updateCombatVisualPosition(ship);
        continue;
      }

      const step = Math.min(COMBAT_SPEED * dt, distance);
      const direction = toTarget.scale(1 / distance);
      pos.addInPlace(direction.scale(step));
      updateCombatVisualPosition(ship);
    }

    for (const ship of radarShips) {
      if (ship.target) {
        const pos = ship.mapPosition;
        const toTarget = ship.target.subtract(pos);
        toTarget.y = 0;
        const distance = toTarget.length();
        if (distance <= ARRIVE_EPSILON) {
          pos.x = ship.target.x;
          pos.z = ship.target.z;
          ship.target = ship.queue.shift() ?? null;
        } else {
          const step = Math.min(RADAR_SPEED * dt, distance);
          const direction = toTarget.scale(1 / distance);
          pos.addInPlace(direction.scale(step));
        }
        updateRadarVisualPosition(ship);
      }
      // Passive area scan, independent of what the camera is currently looking at.
      solarSystem.forEach((body, i) => {
        if (discovered[i]) return;
        if (Vector3.Distance(ship.mapPosition, body.pos) <= RADAR_SCAN_RANGE) revealBody(i);
      });
    }

    if (!gameOver) {
      // .slice() so resolveRaid()/destroyAiRaider() can mutate aiRaiders mid-loop safely.
      for (const raider of aiRaiders.slice()) {
        if (!raider.target) continue;
        const pos = raider.mapPosition;
        const toTarget = raider.target.subtract(pos);
        toTarget.y = 0;
        const distance = toTarget.length();
        if (distance <= AI_CONTACT_RANGE) {
          pos.x = raider.target.x;
          pos.z = raider.target.z;
          raider.target = null;
          resolveRaid(raider);
          destroyAiRaider(raider);
          continue;
        }
        if (!raider.warned && Vector3.Distance(pos, raider.targetPlanet.mapPosition) <= AI_LATE_WARNING_RANGE) {
          raider.warned = true;
          notify(`An enemy raider is closing in on ${targetLabel(raider.targetPlanet)}!`);
          playSfx("raidWarning");
        }
        const step = Math.min(AI_RAIDER_SPEED * dt, distance);
        const direction = toTarget.scale(1 / distance);
        pos.addInPlace(direction.scale(step));
        updateAiRaiderVisualPosition(raider);
      }
    }

    colonizeButton.isVisible =
      selectedColonist !== null &&
      decorativePlanets.some(
        (p) =>
          !p.colonized &&
          !aiBaseByIndex.get(p.index)?.alive &&
          Vector3.Distance(selectedColonist!.mapPosition, p.pos) <= COLONIZE_RANGE
      );

    tickProductionQueue(dt * 1000);
  });

  // ---------------------------------------------------------------------
  // Right-click colonize: hit-tested manually against raw pointer coordinates
  // rather than via GUI control click observables, since button-aware picking
  // on Babylon GUI controls is not reliable across browsers/pointer types.
  // ---------------------------------------------------------------------
  function markPlanetColonized(planet: DecorativePlanet) {
    if (planet.colonized) return;
    planet.colonized = true;
    planet.colonizedRing.isVisible = true;
    // The colonists aboard the transport ship become this planet's first citizens.
    planet.developTarget.population = COLONY_BASE_POPULATION;
    planet.developTarget.populationCap = COLONY_BASE_POPULATION_CAP;
    allDevelopTargets.push(planet.developTarget);
    ownedPlanetsCount++;
    refreshPlanetsStat();
    notify(`${planet.name} colonized!`);
    playSfx("colonize");
    stats.planetsColonized++;
  }

  function tryColonizeAt(evt: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const clickX = evt.clientX - rect.left - rect.width / 2;
    const clickY = evt.clientY - rect.top - rect.height / 2;

    for (const planet of decorativePlanets) {
      if (planet.colonized || aiBaseByIndex.get(planet.index)?.alive) continue;
      const screenX = mapRoot.leftInPixels + planet.pos.x * BASE_SCALE * mapRoot.scaleX;
      const screenY = mapRoot.topInPixels + planet.pos.z * BASE_SCALE * mapRoot.scaleY;
      const hitRadius = (planet.sizePx / 2) * mapRoot.scaleX + 6;
      const dx = clickX - screenX;
      const dy = clickY - screenY;
      if (dx * dx + dy * dy > hitRadius * hitRadius) continue;

      if (isColonistShipAt(planet.pos)) {
        markPlanetColonized(planet);
      }
      return;
    }
  }

  /** The reliable, device-agnostic path: colonize whichever planet the selected ship is sitting on. */
  function tryColonizeFromSelectedShip() {
    if (!selectedColonist) return;
    const planet = decorativePlanets.find(
      (p) =>
        !p.colonized &&
        !aiBaseByIndex.get(p.index)?.alive &&
        Vector3.Distance(selectedColonist!.mapPosition, p.pos) <= COLONIZE_RANGE
    );
    if (!planet) return;
    markPlanetColonized(planet);
  }

  // ---------------------------------------------------------------------
  // Map pan (drag) + zoom (wheel) — moves/scales mapRoot; children ride along.
  // ---------------------------------------------------------------------
  let isPointerDown = false;
  let hasDragged = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastX = 0;
  let lastY = 0;

  const pointerObserver = scene.onPointerObservable.add((pointerInfo) => {
    switch (pointerInfo.type) {
      case PointerEventTypes.POINTERDOWN: {
        const evt = pointerInfo.event as PointerEvent;
        if (evt.button === 2) {
          tryColonizeAt(evt);
          return;
        }
        isPointerDown = true;
        hasDragged = false;
        dragStartX = evt.clientX;
        dragStartY = evt.clientY;
        lastX = evt.clientX;
        lastY = evt.clientY;
        break;
      }
      case PointerEventTypes.POINTERMOVE: {
        if (!isPointerDown) return;
        const evt = pointerInfo.event as PointerEvent;
        if (!hasDragged) {
          const totalDx = evt.clientX - dragStartX;
          const totalDy = evt.clientY - dragStartY;
          if (Math.abs(totalDx) > DRAG_THRESHOLD_PX || Math.abs(totalDy) > DRAG_THRESHOLD_PX) {
            hasDragged = true;
          }
        }
        if (hasDragged) {
          mapRoot.leftInPixels += evt.clientX - lastX;
          mapRoot.topInPixels += evt.clientY - lastY;
          revealVisibleBodies();
        }
        lastX = evt.clientX;
        lastY = evt.clientY;
        break;
      }
      case PointerEventTypes.POINTERUP: {
        isPointerDown = false;
        hasDragged = false;
        break;
      }
    }
  });

  // ---------------------------------------------------------------------
  // GUI: OGame-style top resource bar
  // ---------------------------------------------------------------------
  const hudPanel = new Rectangle("hudPanel");
  // Wide enough for 7 stat groups (130px + 18px spacing each) now that Home Integrity joined them.
  hudPanel.width = "1040px";
  hudPanel.height = "56px";
  hudPanel.cornerRadius = 8;
  hudPanel.thickness = 1;
  hudPanel.color = "#3a4a66";
  hudPanel.background = "rgba(5, 8, 18, 0.72)";
  hudPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  hudPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  hudPanel.leftInPixels = 16;
  hudPanel.topInPixels = 12;
  ui.addControl(hudPanel);

  const hudStack = new StackPanel("hudStack");
  hudStack.isVertical = false;
  hudStack.spacing = 18;
  hudStack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  hudStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  hudPanel.addControl(hudStack);

  // ---------------------------------------------------------------------
  // GUI: notifications ("toast") — a lightweight event log so a completed
  // build, a colonization, or a newly claimed node don't pass by silently.
  // ---------------------------------------------------------------------
  const NOTIFICATION_DURATION_MS = 3500;
  const notificationStack = new StackPanel("notificationStack");
  notificationStack.isVertical = true;
  notificationStack.spacing = 6;
  notificationStack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  notificationStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  notificationStack.topInPixels = 78;
  notificationStack.isHitTestVisible = false;
  ui.addControl(notificationStack);
  const notificationTimeouts: number[] = [];
  /** Suppressed while replaying a save on load — those events already happened, nothing "new" to announce. */
  let suppressNotifications = false;

  // Colorblind-safe palette — swaps the afford/can't-afford tile colors (the one color-coded
  // signal that actually gates a gameplay decision) from red/green to blue/orange.
  let colorblindMode = localStorage.getItem("orbitalConquest.accessibility.colorblind") === "1";
  function affordColor(kind: "bg" | "border", state: "inProgress" | "ok" | "no"): string {
    if (state === "inProgress") return kind === "bg" ? "#3a3a3a" : "#666666";
    if (colorblindMode) {
      return state === "ok" ? (kind === "bg" ? "#163a52" : "#2a86c7") : kind === "bg" ? "#4a2f12" : "#c77a2a";
    }
    return state === "ok" ? (kind === "bg" ? "#1a3a24" : "#3a7a4a") : kind === "bg" ? "#3a241a" : "#7a4a2a";
  }

  function notify(message: string) {
    if (suppressNotifications) return;
    const row = new Rectangle(`notify-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    row.widthInPixels = 360;
    row.heightInPixels = 32;
    row.cornerRadius = 6;
    row.thickness = 1;
    row.color = "#3a4a66";
    row.background = "rgba(10, 14, 28, 0.88)";
    row.isHitTestVisible = false;
    const text = new TextBlock(`${row.name}-text`, message);
    text.color = "#e8edf7";
    text.fontSize = 13;
    row.addControl(text);
    notificationStack.addControl(row);
    const timeoutId = window.setTimeout(() => {
      notificationStack.removeControl(row);
      row.dispose();
    }, NOTIFICATION_DURATION_MS);
    notificationTimeouts.push(timeoutId);
  }

  function createStat(iconUrl: string, color: string): TextBlock {
    const group = new StackPanel(`statGroup-${iconUrl}`);
    group.isVertical = false;
    group.spacing = 6;
    group.width = "130px";
    group.height = "32px";

    group.addControl(createIconBadge(`stat-${iconUrl}`, iconUrl, color, 26));

    const text = new TextBlock(`statText-${iconUrl}`);
    text.color = "white";
    text.fontSize = 14;
    text.width = "100px";
    text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    group.addControl(text);

    hudStack.addControl(group);
    return text;
  }

  const mineralsText = createStat(MINERALS_ICON, "#8a6a2a");
  const energyText = createStat(ENERGY_ICON, "#8a7a2a");
  const toolsText = createStat(TOOLS_ICON, "#5a6678");
  const alloysText = createStat(ALLOYS_ICON, "#6a4a8a");
  const populationText = createStat(POPULATION_ICON, "#2a6f3a");
  const planetsStatText = createStat(PLANETS_STAT_ICON, "#2a4a7a");
  const homeIntegrityText = createStat(HOME_INTEGRITY_ICON, "#7a2a2a");

  function refreshPlanetsStat() {
    planetsStatText.text = `${ownedPlanetsCount}/${solarSystem.length}`;
  }
  refreshPlanetsStat();

  function refreshHomeIntegrityStat() {
    homeIntegrityText.text = `${Math.round(homeIntegrity)}/${HOME_INTEGRITY_MAX}`;
  }
  refreshHomeIntegrityStat();

  // ---------------------------------------------------------------------
  // GUI: victory/defeat overlay
  // ---------------------------------------------------------------------
  function showGameOverOverlay(won: boolean) {
    const backdrop = new Rectangle("gameOverBackdrop");
    backdrop.width = "100%";
    backdrop.height = "100%";
    backdrop.thickness = 0;
    backdrop.background = "rgba(0,0,0,0.75)";
    backdrop.isPointerBlocker = true;
    ui.addControl(backdrop);

    const panel = new Rectangle("gameOverPanel");
    panel.width = "420px";
    panel.height = "220px";
    panel.cornerRadius = 10;
    panel.thickness = 1;
    panel.color = won ? "#2a6f3a" : "#7a2a2a";
    panel.background = "#0a0e18";
    panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    backdrop.addControl(panel);

    const stack = new StackPanel("gameOverStack");
    stack.isVertical = true;
    stack.spacing = 14;
    stack.paddingTop = "20px";
    panel.addControl(stack);

    const title = new TextBlock("gameOverTitle", won ? "VICTORY" : "DEFEAT");
    title.color = won ? "#4ae2a0" : "#e24a4a";
    title.fontSize = 32;
    title.height = "48px";
    stack.addControl(title);

    const subtitle = new TextBlock(
      "gameOverSubtitle",
      won ? "Every enemy base has been destroyed." : "Home Integrity has fallen to zero."
    );
    subtitle.color = "#c9d6e8";
    subtitle.fontSize = 14;
    subtitle.textWrapping = true;
    subtitle.height = "40px";
    stack.addControl(subtitle);

    const restartButton = Button.CreateSimpleButton("gameOverRestart", "New Game");
    restartButton.width = "160px";
    restartButton.height = "42px";
    restartButton.color = "white";
    restartButton.background = "#2a4a6f";
    restartButton.cornerRadius = 6;
    restartButton.thickness = 1;
    restartButton.onPointerUpObservable.add(() => {
      try {
        window.localStorage.removeItem(SAVE_KEY);
      } catch (err) {
        console.warn("[SaveGame] Failed to clear save.", err);
      }
      window.location.reload();
    });
    stack.addControl(restartButton);
  }

  function triggerVictory() {
    if (gameOver) return;
    gameOver = "victory";
    playSfx("victory");
    showGameOverOverlay(true);
  }

  function triggerDefeat() {
    if (gameOver) return;
    gameOver = "defeat";
    playSfx("defeat");
    showGameOverOverlay(false);
  }

  function refreshHud() {
    // This bar always shows the HOME planet's storage specifically — colonized planets keep
    // their own separate stock, visible only in their own development panel.
    const s = homeTarget.storage;
    mineralsText.text = `${Math.floor(s.minerals)}/${homeTarget.capacity}`;
    energyText.text = `${Math.floor(s.energy)}/${homeTarget.capacity}`;
    toolsText.text = `${Math.floor(s.tools)}/${homeTarget.capacity}`;
    alloysText.text = alloysDiscovered ? `${Math.floor(s.alloys)}/${homeTarget.capacity}` : "—";
    populationText.text = `${Math.floor(homeTarget.population)}/${homeTarget.populationCap}`;
  }
  refreshHud();

  // ---------------------------------------------------------------------
  // Production queue: ships and building upgrades all take
  // real time to complete; only the front item actively counts down.
  // ---------------------------------------------------------------------
  const productionQueue: ProductionItem[] = [];
  let nextProductionId = 0;

  function formatMs(ms: number): string {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  const productionPanel = new Rectangle("productionPanel");
  productionPanel.width = "260px";
  productionPanel.height = "140px";
  productionPanel.cornerRadius = 8;
  productionPanel.thickness = 1;
  productionPanel.color = "#3a4a66";
  productionPanel.background = "rgba(5, 8, 18, 0.72)";
  productionPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  productionPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  productionPanel.leftInPixels = -16;
  productionPanel.topInPixels = 12;
  productionPanel.isVisible = false;
  ui.addControl(productionPanel);

  const productionOuterStack = new StackPanel("productionOuterStack");
  productionOuterStack.isVertical = true;
  productionOuterStack.spacing = 6;
  productionOuterStack.paddingTop = "10px";
  productionPanel.addControl(productionOuterStack);

  const productionTitle = new TextBlock("productionTitle", "Production Queue");
  productionTitle.color = "#9fd0ff";
  productionTitle.fontSize = 14;
  productionTitle.height = "20px";
  productionOuterStack.addControl(productionTitle);

  const queueStack = new StackPanel("queueStack");
  queueStack.isVertical = true;
  queueStack.spacing = 4;
  productionOuterStack.addControl(queueStack);

  const queueRows: TextBlock[] = [];

  function updateProductionQueueTimes() {
    let cumulative = 0;
    productionQueue.forEach((item, idx) => {
      cumulative += idx === 0 ? Math.max(0, item.remainingMs) : item.totalMs;
      const row = queueRows[idx];
      if (row) row.text = `${item.label} — ${formatMs(cumulative)}`;
    });
  }

  function refreshProductionQueueUI() {
    queueStack.clearControls();
    queueRows.length = 0;
    productionQueue.forEach((item) => {
      const row = new TextBlock(`queueRow-${item.id}`);
      row.color = "#e8eef7";
      row.fontSize = 13;
      row.height = "20px";
      row.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      queueStack.addControl(row);
      queueRows.push(row);
    });
    productionPanel.isVisible = productionQueue.length > 0;
    updateProductionQueueTimes();
  }

  function queueProduction(label: string, totalMs: number, onComplete: () => void, buildingId?: string) {
    productionQueue.push({ id: nextProductionId++, label, totalMs, remainingMs: totalMs, buildingId, onComplete });
    refreshProductionQueueUI();
  }

  function tickProductionQueue(dtMs: number) {
    if (productionQueue.length === 0) return;
    productionQueue[0].remainingMs -= dtMs;
    if (productionQueue[0].remainingMs <= 0) {
      const done = productionQueue.shift();
      done?.onComplete();
      refreshProductionQueueUI();
    } else {
      updateProductionQueueTimes();
    }
  }

  // ---------------------------------------------------------------------
  // Develop Planet: every colonized planet (plus the home Town Center) has its
  // own independent set of buildings; upgrading any of them feeds the same
  // shared economy. Clicking a planet (colonized or home) opens its panel.
  // ---------------------------------------------------------------------
  // ---------------------------------------------------------------------
  // Civilization eras: the whole point — space conquest doesn't exist until the
  // home planet's civilization has advanced through every prior age, discovering
  // new raw materials (Alloys, from the Bronze Age on) along the way.
  // ---------------------------------------------------------------------
  interface Era {
    name: string;
    cost: { minerals: number; energy?: number; alloys?: number; tools?: number };
    durationMs: number;
    discoversAlloys?: boolean;
    /** These later eras aren't just researched — they're earned by actually conquering your system. */
    requiredOwnedPlanets?: number;
    /** Real infrastructure you must have actually built on the Town Center, not just resources banked. */
    requiredBuildings?: Array<{ id: string; level: number }>;
  }

  /** Index into ERAS at which Space Age (and colonist ships) is complete — fixed regardless of
   * how many further empire-accomplishment eras get appended after it. */
  const SPACE_AGE_ERA_INDEX = 4;

  const ERAS: Era[] = [
    {
      name: "Bronze Age",
      cost: { minerals: 150, tools: 20 },
      durationMs: 10000,
      discoversAlloys: true,
      requiredBuildings: [{ id: "farm", level: 1 }],
    },
    {
      name: "Industrial Age",
      cost: { minerals: 320, alloys: 40, tools: 60 },
      durationMs: 14000,
      requiredBuildings: [
        { id: "factory", level: 1 },
        { id: "warehouse", level: 1 },
      ],
    },
    {
      name: "Aviation Age",
      cost: { minerals: 480, alloys: 90, energy: 120, tools: 110 },
      durationMs: 18000,
      requiredBuildings: [{ id: "powerplant", level: 2 }], // Coal Plant tier
    },
    {
      name: "Space Age",
      cost: { minerals: 650, alloys: 160, energy: 220, tools: 180 },
      durationMs: 24000,
      requiredBuildings: [
        { id: "powerplant", level: 4 }, // Nuclear Plant tier
        { id: "factory", level: 3 }, // Giga Factory tier
      ],
    },
    // Beyond here, progress is framed as empire accomplishments — conquering your own system —
    // rather than pure research, so each one also demands you've actually colonized enough of it.
    {
      name: "Colonial Era",
      cost: { minerals: 400, alloys: 120, tools: 90 },
      durationMs: 20000,
      requiredOwnedPlanets: 5,
      requiredBuildings: [{ id: "warehouse", level: 3 }], // Mega Warehouse tier
    },
    {
      name: "Galactic Dominion",
      cost: { minerals: 700, alloys: 240, tools: 160, energy: 180 },
      durationMs: 28000,
      requiredOwnedPlanets: 15,
    },
    {
      name: "Intergalactic Empire",
      cost: { minerals: 1000, alloys: 380, tools: 260, energy: 300 },
      durationMs: 36000,
      requiredOwnedPlanets: 30,
    },
  ];
  const CURRENT_ERA_NAMES = ["Stone Age", ...ERAS.map((e) => e.name)];
  // index into CURRENT_ERA_NAMES; ERAS[currentEraIndex] is the next one to research
  let currentEraIndex = savedData?.currentEraIndex ?? 0;

  function isSpaceProgramUnlocked(): boolean {
    return currentEraIndex >= SPACE_AGE_ERA_INDEX;
  }

  /** Ship kinds unlock progressively across the era roadmap instead of all at once at Space Age —
   * Cargo logistics fits the Industrial Age, Combat/Radar the Aviation Age (military aircraft era),
   * and only the actual colonization ship waits for Space Age. */
  const SHIP_UNLOCK_ERA_INDEX: Record<ShipKind, number> = {
    cargo: 2, // current era becomes "Industrial Age" once currentEraIndex reaches 2
    combat: 3, // "Aviation Age"
    radar: 3, // "Aviation Age"
    transport: SPACE_AGE_ERA_INDEX, // "Space Age" (4)
  };
  function isShipUnlocked(kind: ShipKind): boolean {
    return currentEraIndex >= SHIP_UNLOCK_ERA_INDEX[kind];
  }
  function shipUnlockEraName(kind: ShipKind): string {
    return CURRENT_ERA_NAMES[SHIP_UNLOCK_ERA_INDEX[kind]] ?? "Space Age";
  }

  function tryAdvanceEra() {
    const nextEra = ERAS[currentEraIndex];
    if (!nextEra) return;
    if (productionQueue.some((item) => item.buildingId === "era-advance")) return;
    if (nextEra.requiredOwnedPlanets && ownedPlanetsCount < nextEra.requiredOwnedPlanets) {
      console.log(`${nextEra.name} requires ${nextEra.requiredOwnedPlanets} owned planets (have ${ownedPlanetsCount}).`);
      return;
    }
    const missingBuilding = (nextEra.requiredBuildings ?? []).find((req) => {
      const b = homeTarget.buildings.find((bb) => bb.id === req.id);
      return !b || b.level < req.level;
    });
    if (missingBuilding) {
      console.log(`${nextEra.name} requires ${missingBuilding.id} at level ${missingBuilding.level}.`);
      return;
    }
    if (!spendFrom(homeTarget.storage, nextEra.cost)) return;
    refreshHud();
    queueProduction(
      `Research: ${nextEra.name}`,
      nextEra.durationMs,
      () => {
        currentEraIndex++;
        if (nextEra.discoversAlloys) alloysDiscovered = true;
        if (currentDevelopTarget === homeTarget) rebuildDevelopRows();
        playSfx("era");
        stats.erasCompleted++;
        if (currentEraIndex >= ERAS.length) showVictoryOverlay();
      },
      "era-advance"
    );
    if (currentDevelopTarget === homeTarget) rebuildDevelopRows();
  }

  function buildingCost(b: PlanetBuilding): number {
    return Math.round(b.baseCost * Math.pow(b.costGrowth, b.level));
  }

  // The first level of any building just needs raw minerals — proper equipment is only
  // needed to push it further, which is where mined Tools come in.
  function buildingToolsCost(b: PlanetBuilding): number {
    return b.level >= 1 ? 5 + b.level * 3 : 0;
  }

  function upgradeBuilding(target: DevelopTarget, b: PlanetBuilding) {
    const buildingKey = `${target.key}:${b.id}`;
    if (productionQueue.some((item) => item.buildingId === buildingKey)) return; // one upgrade in flight at a time
    if (!spendFrom(target.storage, { minerals: buildingCost(b), tools: buildingToolsCost(b) })) return;
    refreshHud();
    const durationMs = BUILDING_BASE_DURATION_MS + b.level * BUILDING_DURATION_PER_LEVEL_MS;
    queueProduction(
      `${target.getLabel().replace("Develop: ", "")}: ${b.name} → Lv.${b.level + 1}`,
      durationMs,
      () => {
        b.level++;
        if (b.id === "habitat") {
          target.populationCap += 2;
        }
        if (b.id === "farm") {
          target.populationCap += 1;
        }
        if (b.id === "warehouse") {
          target.capacity += 200;
        }
        refreshHud();
        if (currentDevelopTarget === target) refreshDevelopPanel();
        notify(`${target.getLabel().replace("Develop: ", "")}: ${b.name} upgraded to Lv.${b.level}`);
        playSfx("build");
        stats.buildingsUpgraded++;
      },
      buildingKey
    );
    if (currentDevelopTarget === target) refreshDevelopPanel();
  }

  const PASSIVE_TICK_MS = 2000;
  const passiveIntervalId = window.setInterval(() => {
    for (const target of allDevelopTargets) {
      const extractor = target.buildings.find((b) => b.id === "extractor")!;
      const generator = target.buildings.find((b) => b.id === "generator")!;
      const factory = target.buildings.find((b) => b.id === "factory");
      const powerplant = target.buildings.find((b) => b.id === "powerplant");
      const farm = target.buildings.find((b) => b.id === "farm");

      // Specialization bonuses rolled at colonization — Home is always "balanced" (all 1x).
      const miningMult = target.specialization === "mining" ? 1.5 : 1;
      const energyMult = target.specialization === "energy" ? 1.5 : 1;
      const toolsMult = target.specialization === "industrial" ? 1.5 : 1;
      const growthMult = target.specialization === "agricultural" ? 1.5 : 1;

      if (target.population < target.populationCap) {
        target.growthProgress += POPULATION_GROWTH_PER_TICK * (1 + (farm?.level ?? 0) * 0.4) * growthMult;
        const gained = Math.floor(target.growthProgress);
        if (gained > 0) {
          target.population = Math.min(target.populationCap, target.population + gained);
          target.growthProgress -= gained;
        }
      }

      if (extractor.level > 0) depositTo(target.storage, "minerals", Math.ceil(extractor.level * 4 * miningMult), target.capacity);
      if (generator.level > 0) depositTo(target.storage, "energy", Math.ceil(generator.level * 3 * energyMult), target.capacity);
      if (powerplant && powerplant.level > 0) {
        depositTo(target.storage, "energy", Math.ceil(powerplant.level * 5 * energyMult), target.capacity);
      }
      if (alloysDiscovered && extractor.level > 0) {
        depositTo(target.storage, "alloys", Math.ceil(extractor.level * 1.5 * miningMult), target.capacity);
      }
      // A slow baseline trickle so you're never fully dependent on finding a Tools-yielding
      // resource node nearby — claiming one is still the faster way to stock up. Factory levels
      // multiply this (and effectively claimed nodes too, since both feed the same stockpile).
      if (extractor.level > 0) {
        const factoryMultiplier = 1 + (factory?.level ?? 0) * 0.5;
        depositTo(target.storage, "tools", Math.max(1, Math.ceil(extractor.level * 0.8 * factoryMultiplier * toolsMult)), target.capacity);
      }
    }
    // Claimed resource nodes yield passively — no unit needs to sit there mining them.
    for (const [index, node] of resourceNodeClaims) {
      if (node.isOwned()) {
        const amount = node.depleteOne();
        if (amount > 0) depositTo(homeTarget.storage, solarSystem[index].yieldType, amount, homeTarget.capacity);
      }
    }
    // Combat ships slowly patch themselves up between engagements.
    for (const ship of combatShips) {
      if (ship.hp < COMBAT_SHIP_MAX_HP) ship.hp = Math.min(COMBAT_SHIP_MAX_HP, ship.hp + COMBAT_SHIP_HP_REGEN_PER_TICK);
    }
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }, PASSIVE_TICK_MS);

  const developPanel = new Rectangle("developPanel");
  developPanel.width = "420px";
  // Grown from 760px to make room for the Launch Mission button added below the Shipyard.
  developPanel.height = "820px";
  developPanel.cornerRadius = 10;
  developPanel.thickness = 1;
  developPanel.color = "#3a4a66";
  developPanel.background = "#0a0e18";
  developPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  developPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  developPanel.isVisible = false;
  ui.addControl(developPanel);

  const developStack = new StackPanel("developStack");
  developStack.isVertical = true;
  developStack.spacing = 10;
  developPanel.addControl(developStack);

  const developHeaderRow = new StackPanel("developHeaderRow");
  developHeaderRow.isVertical = false;
  developHeaderRow.width = "380px";
  developHeaderRow.height = "48px";
  developHeaderRow.spacing = 10;
  developStack.addControl(developHeaderRow);

  const developPortrait = new Image("developPortrait", PLANET_ICON);
  developPortrait.widthInPixels = 44;
  developPortrait.heightInPixels = 44;
  developHeaderRow.addControl(developPortrait);

  const developTitle = new TextBlock("developTitle", homeTarget.getLabel());
  developTitle.color = "white";
  developTitle.fontSize = 18;
  developTitle.width = "320px";
  developTitle.textWrapping = true;
  developTitle.resizeToFit = true;
  developTitle.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developHeaderRow.addControl(developTitle);

  const storageText = new TextBlock("storageText", "");
  storageText.color = "#9fd0ff";
  storageText.fontSize = 11;
  storageText.height = "16px";
  storageText.textWrapping = true;
  storageText.resizeToFit = true;
  storageText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(storageText);

  const rateText = new TextBlock("rateText", "");
  rateText.color = "#8fe08f";
  rateText.fontSize = 10;
  rateText.height = "14px";
  rateText.textWrapping = true;
  rateText.resizeToFit = true;
  rateText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(rateText);

  /** Mirrors the passive-tick math exactly, so the displayed rate is never out of sync with it. */
  function computeProductionRates(target: DevelopTarget) {
    const extractor = target.buildings.find((b) => b.id === "extractor")!;
    const generator = target.buildings.find((b) => b.id === "generator")!;
    const factory = target.buildings.find((b) => b.id === "factory");
    const powerplant = target.buildings.find((b) => b.id === "powerplant");
    const minerals = extractor.level > 0 ? extractor.level * 4 : 0;
    const energy =
      (generator.level > 0 ? generator.level * 3 : 0) + (powerplant && powerplant.level > 0 ? powerplant.level * 5 : 0);
    const alloys = alloysDiscovered && extractor.level > 0 ? Math.ceil(extractor.level * 1.5) : 0;
    const factoryMultiplier = 1 + (factory?.level ?? 0) * 0.5;
    const tools = extractor.level > 0 ? Math.max(1, Math.ceil(extractor.level * 0.8 * factoryMultiplier)) : 0;
    return { minerals, energy, alloys, tools };
  }

  // Transfer row — only shown for colonized planets. Resources no longer teleport instantly:
  // this dispatches the nearest idle Cargo Ship to physically fly the run.
  const transferRow = new StackPanel("transferRow");
  transferRow.isVertical = false;
  transferRow.width = "380px";
  transferRow.height = "32px";
  transferRow.spacing = 6;
  developStack.addControl(transferRow);

  const TRANSFER_RESOURCES: Array<keyof PlanetStorage> = ["minerals", "energy", "tools", "alloys"];
  let transferResourceIndex = 0;

  const transferCycleButton = Button.CreateSimpleButton("transferCycleButton", "Minerals");
  transferCycleButton.width = "100px";
  transferCycleButton.height = "28px";
  transferCycleButton.fontSize = 11;
  transferCycleButton.color = "white";
  transferCycleButton.background = "#3a4a66";
  transferCycleButton.cornerRadius = 4;
  transferCycleButton.onPointerUpObservable.add(() => {
    transferResourceIndex = (transferResourceIndex + 1) % TRANSFER_RESOURCES.length;
    refreshTransferRow();
  });
  transferRow.addControl(transferCycleButton);

  const transferInButton = Button.CreateSimpleButton("transferInButton", `⇦ Cargo Ship`);
  transferInButton.width = "130px";
  transferInButton.height = "28px";
  transferInButton.fontSize = 11;
  transferInButton.color = "white";
  transferInButton.background = "#2a6f3a";
  transferInButton.cornerRadius = 4;
  transferInButton.onPointerUpObservable.add(() => {
    const resource = TRANSFER_RESOURCES[transferResourceIndex];
    if (currentDevelopTarget === homeTarget) return;
    dispatchCargoShip(homeTarget, currentDevelopTarget, resource, CARGO_TRIP_AMOUNT);
  });
  transferRow.addControl(transferInButton);

  const transferOutButton = Button.CreateSimpleButton("transferOutButton", `Cargo Ship ⇨`);
  transferOutButton.width = "130px";
  transferOutButton.height = "28px";
  transferOutButton.fontSize = 11;
  transferOutButton.color = "white";
  transferOutButton.background = "#7a4a2a";
  transferOutButton.cornerRadius = 4;
  transferOutButton.onPointerUpObservable.add(() => {
    const resource = TRANSFER_RESOURCES[transferResourceIndex];
    if (currentDevelopTarget === homeTarget) return;
    dispatchCargoShip(currentDevelopTarget, homeTarget, resource, CARGO_TRIP_AMOUNT);
  });
  transferRow.addControl(transferOutButton);

  function refreshTransferRow() {
    const resource = TRANSFER_RESOURCES[transferResourceIndex];
    if (transferCycleButton.textBlock) {
      transferCycleButton.textBlock.text = resource.charAt(0).toUpperCase() + resource.slice(1);
    }
  }

  // Rename row — only shown for colonized planets, not the home Town Center.
  const renameRow = new StackPanel("renameRow");
  renameRow.isVertical = false;
  renameRow.width = "380px";
  renameRow.height = "36px";
  renameRow.spacing = 8;
  developStack.addControl(renameRow);

  const renameInput = new InputText("renameInput");
  renameInput.width = "190px";
  renameInput.height = "32px";
  renameInput.color = "white";
  renameInput.background = "#1a2436";
  renameInput.fontSize = 13;
  renameRow.addControl(renameInput);

  const renameButton = Button.CreateSimpleButton("renameButton", "Rename");
  renameButton.width = "90px";
  renameButton.height = "32px";
  renameButton.fontSize = 12;
  renameButton.color = "white";
  renameButton.background = "#2a4a7a";
  renameButton.cornerRadius = 5;
  renameButton.onPointerUpObservable.add(() => {
    const newName = renameInput.text.trim();
    if (newName && currentDevelopTarget.rename) {
      currentDevelopTarget.rename(newName);
      developTitle.text = currentDevelopTarget.getLabel();
    }
  });
  renameRow.addControl(renameButton);

  // Specialization — shown only for colonized planets, not Home, which stays "balanced".
  const specializationText = new TextBlock("specializationText", "");
  specializationText.color = "#9fd0ff";
  specializationText.fontSize = 12;
  specializationText.height = "18px";
  specializationText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(specializationText);

  // Colony Integrity — only colonies take raid damage this way (Home has its own HUD stat).
  const colonyIntegrityText = new TextBlock("colonyIntegrityText", "");
  colonyIntegrityText.color = "#e2a04a";
  colonyIntegrityText.fontSize = 12;
  colonyIntegrityText.height = "18px";
  colonyIntegrityText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(colonyIntegrityText);

  // Era section lives outside the scroll area entirely — it's short, home-only, and multi-line
  // cost text would otherwise get clipped by the ScrollViewer's fixed viewport.
  const eraSectionStack = new StackPanel("eraSectionStack");
  eraSectionStack.isVertical = true;
  eraSectionStack.width = "380px";
  eraSectionStack.spacing = 4;
  developStack.addControl(eraSectionStack);

  // Shipyard also lives outside the scroll area — it's the most-used action on any colonized
  // planet, and burying it below several rows of building tiles made it easy to miss entirely.
  const shipyardSectionStack = new StackPanel("shipyardSectionStack");
  shipyardSectionStack.isVertical = true;
  shipyardSectionStack.width = "380px";
  shipyardSectionStack.spacing = 4;
  developStack.addControl(shipyardSectionStack);

  const developRowsScroll = new ScrollViewer("developRowsScroll");
  developRowsScroll.width = "380px";
  developRowsScroll.height = "260px";
  developRowsScroll.thickness = 1;
  developRowsScroll.color = "#2a3a52";
  developRowsScroll.barSize = 10;
  developRowsScroll.barColor = "#4a5a76";
  developRowsScroll.barBackground = "#141c2c";
  developRowsScroll.thumbLength = 0.4;
  developStack.addControl(developRowsScroll);

  const developRowsStack = new StackPanel("developRowsStack");
  developRowsStack.isVertical = true;
  developRowsStack.spacing = 10;
  developRowsStack.width = "370px";
  developRowsScroll.addControl(developRowsStack);

  // Bridges to the on-foot TPS phase (MissionScene) — saves the current game, then hands off to
  // main.ts's scene switch. Rewards get applied back to Home's storage via
  // applyMissionRewardToSave() once the mission ends and control returns here.
  const launchMissionButton = Button.CreateSimpleButton("launchMissionButton", "Launch Mission");
  launchMissionButton.width = "360px";
  launchMissionButton.height = "36px";
  launchMissionButton.fontSize = 13;
  launchMissionButton.color = "white";
  launchMissionButton.background = "#4a2a7a";
  launchMissionButton.cornerRadius = 5;
  launchMissionButton.isVisible = Boolean(onLaunchMission);
  launchMissionButton.onPointerUpObservable.add(() => {
    if (!onLaunchMission) return;
    saveGame();
    onLaunchMission();
  });
  developStack.addControl(launchMissionButton);

  const closeButton = Button.CreateSimpleButton("developCloseButton", "Close");
  closeButton.width = "100px";
  closeButton.height = "32px";
  closeButton.fontSize = 13;
  closeButton.color = "white";
  closeButton.background = "#7a2a2a";
  closeButton.cornerRadius = 5;
  closeButton.onPointerUpObservable.add(() => {
    developPanel.isVisible = false;
  });
  developStack.addControl(closeButton);

  let buildingRows: Array<{
    b: PlanetBuilding;
    tile: Rectangle;
    nameText: TextBlock;
    levelText: TextBlock;
    costText: TextBlock;
  }> = [];
  let shipyardRows: Array<{ def: ShipDef; tile: Rectangle; costText: TextBlock }> = [];

  function buildShip(target: DevelopTarget, def: ShipDef) {
    if (!isShipUnlocked(def.kind)) return;
    const shipKey = `${target.key}:ship-${def.kind}`;
    if (productionQueue.some((item) => item.buildingId === shipKey)) return; // one ship of this kind at a time per planet
    if (target.population < CREW_PER_SHIP) {
      console.log(`Not enough citizens at ${target.getLabel()} to crew a ${def.label}.`);
      return;
    }
    if (!spendFrom(target.storage, def.cost)) return;
    target.population -= CREW_PER_SHIP;
    refreshHud();
    if (currentDevelopTarget === target) refreshDevelopPanel();
    queueProduction(
      `${target.getLabel().replace("Develop: ", "")}: ${def.label}`,
      def.buildMs,
      () => {
        const origin = target.mapPosition;
        if (def.kind === "transport") spawnColonistShip(origin);
        else if (def.kind === "cargo") spawnCargoShip(origin);
        else if (def.kind === "combat") spawnCombatShip(origin);
        else if (def.kind === "radar") spawnRadarShip(origin);
        if (currentDevelopTarget === target) refreshDevelopPanel();
        notify(`${def.label} built at ${target.getLabel().replace("Develop: ", "")}`);
        playSfx("build");
        stats.shipsBuilt++;
      },
      shipKey
    );
  }

  function refreshDevelopPanel() {
    const s = currentDevelopTarget.storage;
    storageText.text =
      `Stock (cap ${currentDevelopTarget.capacity}): ` +
      `Min ${Math.floor(s.minerals)} · Nrg ${Math.floor(s.energy)} · Tools ${Math.floor(s.tools)}` +
      (alloysDiscovered ? ` · Alloys ${Math.floor(s.alloys)}` : "") +
      ` · Citizens ${Math.floor(currentDevelopTarget.population)}/${currentDevelopTarget.populationCap}`;
    if (currentDevelopTarget !== homeTarget) {
      colonyIntegrityText.text = `Colony Integrity: ${Math.round(currentDevelopTarget.integrity)}/${COLONY_INTEGRITY_MAX}`;
    }

    const rates = computeProductionRates(currentDevelopTarget);
    const tickSeconds = PASSIVE_TICK_MS / 1000;
    rateText.text =
      `+${rates.minerals}/${tickSeconds}s min · +${rates.energy}/${tickSeconds}s nrg · +${rates.tools}/${tickSeconds}s tools` +
      (alloysDiscovered ? ` · +${rates.alloys}/${tickSeconds}s alloys` : "");

    buildingRows.forEach(({ b, tile, nameText, levelText, costText }) => {
      nameText.text = buildingDisplayName(b);
      levelText.text = `Lv. ${b.level}`;
      const buildingKey = `${currentDevelopTarget.key}:${b.id}`;
      const inProgress = productionQueue.some((item) => item.buildingId === buildingKey);
      const cost = buildingCost(b);
      const toolsCost = buildingToolsCost(b);
      const canAfford = canAffordFrom(s, { minerals: cost, tools: toolsCost });
      costText.text = toolsCost > 0 ? `${cost}·${toolsCost}t` : `${cost}`;
      const buildingState = inProgress ? "inProgress" : canAfford ? "ok" : "no";
      tile.background = affordColor("bg", buildingState);
      tile.color = affordColor("border", buildingState);
    });

    shipyardRows.forEach(({ def, tile, costText }) => {
      if (!isShipUnlocked(def.kind)) {
        costText.text = `Locked — unlocks at ${shipUnlockEraName(def.kind)}`;
        tile.background = "#1c1f28";
        tile.color = "#444c5c";
        return;
      }
      const shipKey = `${currentDevelopTarget.key}:ship-${def.kind}`;
      const inProgress = productionQueue.some((item) => item.buildingId === shipKey);
      const hasCrew = currentDevelopTarget.population >= CREW_PER_SHIP;
      const canAfford = hasCrew && canAffordFrom(s, def.cost);
      const costParts: string[] = [];
      if (def.cost.minerals) costParts.push(`${def.cost.minerals} min`);
      if (def.cost.energy) costParts.push(`${def.cost.energy} nrg`);
      if (def.cost.alloys) costParts.push(`${def.cost.alloys} alloys`);
      if (def.cost.tools) costParts.push(`${def.cost.tools} tools`);
      costText.text = `${costParts.join(" · ")} · ${CREW_PER_SHIP} crew`;
      const shipTileState = inProgress ? "inProgress" : canAfford ? "ok" : "no";
      tile.background = affordColor("bg", shipTileState);
      tile.color = affordColor("border", shipTileState);
    });

    if (currentDevelopTarget !== homeTarget) refreshTransferRow();
  }

  function rebuildDevelopRows() {
    developTitle.text = currentDevelopTarget.getLabel();
    developPortrait.source =
      currentDevelopTarget === homeTarget
        ? PLANET_ICON
        : PLANET_VARIANT_ICONS[Math.abs(currentDevelopTarget.key.length * 7) % PLANET_VARIANT_ICONS.length];
    renameRow.isVisible = Boolean(currentDevelopTarget.rename);
    specializationText.isVisible = currentDevelopTarget !== homeTarget;
    if (specializationText.isVisible) {
      const info = SPECIALIZATION_INFO[currentDevelopTarget.specialization];
      specializationText.text = `${info.label} — ${info.bonus}`;
    }
    colonyIntegrityText.isVisible = currentDevelopTarget !== homeTarget;
    renameInput.text = "";
    transferRow.isVisible = currentDevelopTarget !== homeTarget;
    if (transferRow.isVisible) refreshTransferRow();

    developRowsStack.clearControls();
    buildingRows = [];
    shipyardRows = [];

    eraSectionStack.clearControls();
    eraSectionStack.isVisible = currentDevelopTarget === homeTarget;
    if (currentDevelopTarget === homeTarget) {
      const eraRow = new StackPanel("eraRow");
      eraRow.isVertical = true;
      eraRow.width = "380px";
      eraRow.spacing = 4;

      const eraNameText = new TextBlock("eraNameText", `Era: ${CURRENT_ERA_NAMES[currentEraIndex]}`);
      eraNameText.color = "#9fd0ff";
      eraNameText.fontSize = 14;
      eraNameText.height = "20px";
      eraNameText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      eraRow.addControl(eraNameText);

      const nextEra = ERAS[currentEraIndex];
      if (nextEra) {
        const costParts: string[] = [];
        if (nextEra.cost.minerals) costParts.push(`${nextEra.cost.minerals} min`);
        if (nextEra.cost.energy) costParts.push(`${nextEra.cost.energy} energy`);
        if (nextEra.cost.alloys) costParts.push(`${nextEra.cost.alloys} alloys`);
        if (nextEra.cost.tools) costParts.push(`${nextEra.cost.tools} tools`);
        if (nextEra.requiredOwnedPlanets) {
          costParts.push(`${ownedPlanetsCount}/${nextEra.requiredOwnedPlanets} planets owned`);
        }
        (nextEra.requiredBuildings ?? []).forEach((req) => {
          const b = homeTarget.buildings.find((bb) => bb.id === req.id);
          costParts.push(`${req.id} Lv.${b?.level ?? 0}/${req.level}`);
        });

        const eraAdvanceRow = new StackPanel("eraAdvanceRow");
        eraAdvanceRow.isVertical = false;
        eraAdvanceRow.width = "380px";
        eraAdvanceRow.height = "36px";
        eraAdvanceRow.spacing = 8;

        const eraButton = Button.CreateSimpleButton("eraAdvanceButton", `Research ${nextEra.name}`);
        eraButton.width = "180px";
        eraButton.height = "32px";
        eraButton.fontSize = 12;
        eraButton.color = "white";
        eraButton.cornerRadius = 5;
        const eraInProgress = productionQueue.some((item) => item.buildingId === "era-advance");
        const eraPlanetsBlocked = Boolean(nextEra.requiredOwnedPlanets && ownedPlanetsCount < nextEra.requiredOwnedPlanets);
        const eraBuildingsBlocked = (nextEra.requiredBuildings ?? []).some((req) => {
          const b = homeTarget.buildings.find((bb) => bb.id === req.id);
          return !b || b.level < req.level;
        });
        eraButton.background = eraInProgress
          ? "#555555"
          : eraPlanetsBlocked || eraBuildingsBlocked
          ? "#5a3a2a"
          : "#2a4a7a";
        eraButton.onPointerUpObservable.add(() => tryAdvanceEra());
        eraAdvanceRow.addControl(eraButton);
        eraRow.addControl(eraAdvanceRow);

        const eraCostText = new TextBlock("eraCostText", eraInProgress ? "Researching…" : `Cost: ${costParts.join(", ")}`);
        eraCostText.color = "#cfd8e6";
        eraCostText.fontSize = 11;
        eraCostText.width = "380px";
        eraCostText.textWrapping = true;
        eraCostText.resizeToFit = true;
        eraCostText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        eraRow.addControl(eraCostText);
      } else {
        const doneText = new TextBlock("eraDoneText", "Intergalactic Empire achieved — your civilization's story here is complete.");
        doneText.color = "#8fe08f";
        doneText.fontSize = 12;
        doneText.height = "18px";
        doneText.textWrapping = true;
        doneText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        eraRow.addControl(doneText);
      }

      eraSectionStack.addControl(eraRow);
    }

    const TILE_COLUMNS = 3;
    const TILE_SIZE = 116;
    const TILE_SPACING = 10;
    let tileRow: StackPanel | null = null;

    currentDevelopTarget.buildings.forEach((b, idx) => {
      if (idx % TILE_COLUMNS === 0) {
        tileRow = new StackPanel(`tileRow-${currentDevelopTarget.key}-${idx}`);
        tileRow.isVertical = false;
        tileRow.spacing = TILE_SPACING;
        tileRow.height = `${TILE_SIZE}px`;
        developRowsStack.addControl(tileRow);
      }

      const tileKey = `${currentDevelopTarget.key}-${b.id}`;
      const tile = new Rectangle(`tile-${tileKey}`);
      tile.width = `${TILE_SIZE}px`;
      tile.height = `${TILE_SIZE}px`;
      tile.cornerRadius = 8;
      tile.thickness = 1;
      tile.color = "#2a3a52";

      const tileStack = new StackPanel(`tileStack-${tileKey}`);
      tileStack.isVertical = true;
      tileStack.spacing = 3;
      tile.addControl(tileStack);

      const buildingIcon = new Image(`tileIcon-${tileKey}`, b.icon);
      buildingIcon.widthInPixels = 44;
      buildingIcon.heightInPixels = 44;
      buildingIcon.stretch = Image.STRETCH_UNIFORM;
      tileStack.addControl(buildingIcon);

      const nameText = new TextBlock(`tileName-${tileKey}`, buildingDisplayName(b));
      nameText.color = "white";
      nameText.fontSize = 11;
      nameText.height = "28px";
      nameText.width = `${TILE_SIZE - 10}px`;
      nameText.textWrapping = true;
      nameText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      tileStack.addControl(nameText);

      const levelText = new TextBlock(`tileLevel-${tileKey}`, `Lv. ${b.level}`);
      levelText.color = "#9fd0ff";
      levelText.fontSize = 11;
      levelText.height = "14px";
      tileStack.addControl(levelText);

      const costText = new TextBlock(`tileCost-${tileKey}`, `${buildingCost(b)}`);
      costText.color = "#cfd8e6";
      costText.fontSize = 10;
      costText.height = "14px";
      tileStack.addControl(costText);

      tile.isPointerBlocker = true;
      tile.onPointerClickObservable.add(() => upgradeBuilding(currentDevelopTarget, b));

      tileRow!.addControl(tile);
      buildingRows.push({ b, tile, nameText, levelText, costText });
    });

    shipyardSectionStack.clearControls();
    // Always visible, even before any ship kind unlocks — locked tiles show what's coming and
    // at which era, instead of hiding the whole section until Space Age.
    shipyardSectionStack.isVisible = true;
    {
      const shipyardHeader = new TextBlock("shipyardHeader", "Shipyard");
      shipyardHeader.color = "#9fd0ff";
      shipyardHeader.fontSize = 13;
      shipyardHeader.height = "20px";
      shipyardHeader.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      shipyardSectionStack.addControl(shipyardHeader);

      // All ship kinds fit in a single, narrower row (not TILE_COLUMNS=3 at building size) so
      // this always-visible section stays short enough to never get clipped by the panel height.
      const SHIP_TILE_WIDTH = 84;
      const SHIP_TILE_HEIGHT = 128;
      const SHIP_TILE_SPACING = 8;
      const shipTileRow = new StackPanel(`shipTileRow-${currentDevelopTarget.key}`);
      shipTileRow.isVertical = false;
      shipTileRow.spacing = SHIP_TILE_SPACING;
      shipTileRow.height = `${SHIP_TILE_HEIGHT}px`;
      shipyardSectionStack.addControl(shipTileRow);

      SHIP_DEFS.forEach((def) => {
        const tileKey = `${currentDevelopTarget.key}-ship-${def.kind}`;
        const tile = new Rectangle(`tile-${tileKey}`);
        tile.width = `${SHIP_TILE_WIDTH}px`;
        tile.height = `${SHIP_TILE_HEIGHT}px`;
        tile.cornerRadius = 8;
        tile.thickness = 1;
        tile.color = "#2a3a52";

        const tileStack = new StackPanel(`tileStack-${tileKey}`);
        tileStack.isVertical = true;
        tileStack.spacing = 3;
        tile.addControl(tileStack);

        const shipIcon = createIconBadge(`tileIcon-${tileKey}`, def.icon, def.color, 32);
        tileStack.addControl(shipIcon);

        const nameText = new TextBlock(`tileName-${tileKey}`, def.label);
        nameText.color = "white";
        nameText.fontSize = 10;
        nameText.height = "26px";
        nameText.width = `${SHIP_TILE_WIDTH - 6}px`;
        nameText.textWrapping = true;
        nameText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        tileStack.addControl(nameText);

        const costText = new TextBlock(`tileCost-${tileKey}`, "");
        costText.color = "#cfd8e6";
        costText.fontSize = 9;
        costText.height = "48px";
        costText.width = `${SHIP_TILE_WIDTH - 6}px`;
        costText.textWrapping = true;
        tileStack.addControl(costText);

        tile.isPointerBlocker = true;
        tile.onPointerClickObservable.add(() => buildShip(currentDevelopTarget, def));

        shipTileRow!.addControl(tile);
        shipyardRows.push({ def, tile, costText });
      });
    }

    refreshDevelopPanel();
  }

  function openDevelopmentPanel(target: DevelopTarget) {
    currentDevelopTarget = target;
    developPanel.isVisible = true;
    rebuildDevelopRows();
  }

  function toggleDevelopmentPanel(target: DevelopTarget) {
    if (developPanel.isVisible && currentDevelopTarget === target) {
      developPanel.isVisible = false;
    } else {
      openDevelopmentPanel(target);
    }
  }

  rebuildDevelopRows();

  // ---------------------------------------------------------------------
  // GUI: action buttons
  // ---------------------------------------------------------------------
  const colonizeButton = Button.CreateSimpleButton("colonizePlanetButton", "Colonize Planet");
  colonizeButton.width = "220px";
  colonizeButton.height = "48px";
  colonizeButton.color = "white";
  colonizeButton.fontSize = 15;
  colonizeButton.background = "#4a90e2";
  colonizeButton.cornerRadius = 6;
  colonizeButton.thickness = 1;
  colonizeButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  colonizeButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  colonizeButton.left = "-16px";
  colonizeButton.top = "-16px";
  colonizeButton.onPointerUpObservable.add(() => {
    tryColonizeFromSelectedShip();
  });
  colonizeButton.isVisible = false;
  ui.addControl(colonizeButton);

  // Click-based zoom, as a guaranteed fallback for scroll-wheel/trackpad gestures that don't
  // fire a native "wheel" event reliably on every device.
  const zoomOutButton = Button.CreateSimpleButton("zoomOutButton", "Zoom −");
  zoomOutButton.width = "80px";
  zoomOutButton.height = "36px";
  zoomOutButton.fontSize = 13;
  zoomOutButton.color = "white";
  zoomOutButton.background = "#3a4a66";
  zoomOutButton.cornerRadius = 6;
  zoomOutButton.thickness = 1;
  zoomOutButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  zoomOutButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  zoomOutButton.leftInPixels = -106;
  zoomOutButton.topInPixels = 116;
  zoomOutButton.onPointerUpObservable.add(() => {
    const newScale = Math.max(dynamicMinZoom, mapRoot.scaleX / 1.2);
    mapRoot.scaleX = newScale;
    mapRoot.scaleY = newScale;
    applyZoomCounterScale(newScale);
    revealVisibleBodies();
  });
  ui.addControl(zoomOutButton);

  const zoomInButton = Button.CreateSimpleButton("zoomInButton", "Zoom +");
  zoomInButton.width = "80px";
  zoomInButton.height = "36px";
  zoomInButton.fontSize = 13;
  zoomInButton.color = "white";
  zoomInButton.background = "#3a4a66";
  zoomInButton.cornerRadius = 6;
  zoomInButton.thickness = 1;
  zoomInButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  zoomInButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  zoomInButton.leftInPixels = -16;
  zoomInButton.topInPixels = 116;
  zoomInButton.onPointerUpObservable.add(() => {
    const newScale = Math.min(MAX_ZOOM, mapRoot.scaleX * 1.2);
    mapRoot.scaleX = newScale;
    mapRoot.scaleY = newScale;
    applyZoomCounterScale(newScale);
    revealVisibleBodies();
  });
  ui.addControl(zoomInButton);

  const fitViewButton = Button.CreateSimpleButton("fitViewButton", "Fit Whole System");
  fitViewButton.width = "170px";
  fitViewButton.height = "36px";
  fitViewButton.fontSize = 13;
  fitViewButton.color = "white";
  fitViewButton.background = "#3a4a66";
  fitViewButton.cornerRadius = 6;
  fitViewButton.thickness = 1;
  fitViewButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  fitViewButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  fitViewButton.leftInPixels = -16;
  fitViewButton.topInPixels = 160;
  fitViewButton.onPointerUpObservable.add(() => {
    mapRoot.leftInPixels = 0;
    mapRoot.topInPixels = 0;
    mapRoot.scaleX = dynamicMinZoom;
    mapRoot.scaleY = dynamicMinZoom;
    applyZoomCounterScale(dynamicMinZoom);
    revealAllBodies();
  });
  ui.addControl(fitViewButton);

  // ---------------------------------------------------------------------
  // Planet List: a guaranteed way to see and reach every one of the system's
  // bodies regardless of how crowded or overlapping the spatial map gets at
  // low zoom — pick one from the list and the map jumps straight to it.
  // ---------------------------------------------------------------------
  function focusOnPlanet(pos: Vector3) {
    mapRoot.leftInPixels = -pos.x * BASE_SCALE * mapRoot.scaleX;
    mapRoot.topInPixels = -pos.z * BASE_SCALE * mapRoot.scaleY;
  }

  const planetListPanel = new Rectangle("planetListPanel");
  planetListPanel.width = "300px";
  planetListPanel.height = "420px";
  planetListPanel.cornerRadius = 10;
  planetListPanel.thickness = 1;
  planetListPanel.color = "#3a4a66";
  planetListPanel.background = "#0a0e18";
  planetListPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  planetListPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  planetListPanel.leftInPixels = 16;
  planetListPanel.topInPixels = 80;
  planetListPanel.isVisible = false;
  ui.addControl(planetListPanel);

  const planetListOuter = new StackPanel("planetListOuter");
  planetListOuter.isVertical = true;
  planetListOuter.spacing = 8;
  planetListOuter.paddingTop = "10px";
  planetListPanel.addControl(planetListOuter);

  const planetListTitle = new TextBlock("planetListTitle", "Discovered Bodies");
  planetListTitle.color = "white";
  planetListTitle.fontSize = 16;
  planetListTitle.height = "22px";
  planetListOuter.addControl(planetListTitle);

  const planetListScroll = new ScrollViewer("planetListScroll");
  planetListScroll.width = "280px";
  planetListScroll.height = "350px";
  planetListScroll.thickness = 0;
  planetListOuter.addControl(planetListScroll);

  const planetListStack = new StackPanel("planetListStack");
  planetListStack.isVertical = true;
  planetListStack.spacing = 2;
  planetListStack.width = "260px";
  planetListScroll.addControl(planetListStack);

  function rebuildPlanetListRows() {
    planetListStack.clearControls();
    planetListTitle.text = `Discovered Bodies (${discoveredCount}/${solarSystem.length})`;
    solarSystem.forEach((body, i) => {
      if (!discovered[i]) return;
      const row = Button.CreateSimpleButton(`planetListRow-${body.name}`, "");
      row.width = "255px";
      row.height = "26px";
      row.thickness = 0;
      row.background = "transparent";
      row.cornerRadius = 3;
      if (row.textBlock) {
        row.textBlock.text = `${body.mineable ? (body.yieldType === "tools" ? "⚙" : "⛏") : body.kind === "planet" ? "●" : "·"} ${body.name}`;
        row.textBlock.color = body.mineable ? "#ffd98a" : "#cfd8e6";
        row.textBlock.fontSize = 13;
        row.textBlock.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        row.textBlock.paddingLeft = "6px";
      }
      row.onPointerUpObservable.add(() => focusOnPlanet(body.pos));
      row.onPointerEnterObservable.add(() => {
        row.background = "#223148";
      });
      row.onPointerOutObservable.add(() => {
        row.background = "transparent";
      });
      planetListStack.addControl(row);
    });
  }

  const planetListCloseButton = Button.CreateSimpleButton("planetListCloseButton", "Close");
  planetListCloseButton.width = "100px";
  planetListCloseButton.height = "30px";
  planetListCloseButton.fontSize = 13;
  planetListCloseButton.color = "white";
  planetListCloseButton.background = "#7a2a2a";
  planetListCloseButton.cornerRadius = 5;
  planetListCloseButton.onPointerUpObservable.add(() => {
    planetListPanel.isVisible = false;
  });
  planetListOuter.addControl(planetListCloseButton);

  const planetListButton = Button.CreateSimpleButton("planetListButton", "Planet List");
  planetListButton.width = "170px";
  planetListButton.height = "36px";
  planetListButton.fontSize = 13;
  planetListButton.color = "white";
  planetListButton.background = "#3a4a66";
  planetListButton.cornerRadius = 6;
  planetListButton.thickness = 1;
  planetListButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  planetListButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  planetListButton.leftInPixels = -16;
  planetListButton.topInPixels = 204;
  planetListButton.onPointerUpObservable.add(() => {
    planetListPanel.isVisible = !planetListPanel.isVisible;
    if (planetListPanel.isVisible) rebuildPlanetListRows();
  });
  ui.addControl(planetListButton);

  // ---------------------------------------------------------------------
  // Tech Tree: the full civilization roadmap at a glance, not just "what's next".
  // ---------------------------------------------------------------------
  const techTreePanel = new Rectangle("techTreePanel");
  techTreePanel.width = "300px";
  // Generous height: era rows now also append which ships unlock at that era (see
  // shipUnlockSuffix), making some rows long enough to wrap to a second line.
  techTreePanel.height = "420px";
  techTreePanel.cornerRadius = 10;
  techTreePanel.thickness = 1;
  techTreePanel.color = "#3a4a66";
  techTreePanel.background = "#0a0e18";
  techTreePanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  techTreePanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  techTreePanel.leftInPixels = 16;
  techTreePanel.topInPixels = 80;
  techTreePanel.isVisible = false;
  ui.addControl(techTreePanel);

  const techTreeStack = new StackPanel("techTreeStack");
  techTreeStack.isVertical = true;
  techTreeStack.spacing = 8;
  techTreeStack.paddingTop = "10px";
  techTreePanel.addControl(techTreeStack);

  const techTreeTitle = new TextBlock("techTreeTitle", "Civilization Roadmap");
  techTreeTitle.color = "white";
  techTreeTitle.fontSize = 16;
  techTreeTitle.height = "22px";
  techTreeStack.addControl(techTreeTitle);

  const techTreeRowsStack = new StackPanel("techTreeRowsStack");
  techTreeRowsStack.isVertical = true;
  techTreeRowsStack.spacing = 6;
  techTreeStack.addControl(techTreeRowsStack);

  function rebuildTechTreeRows() {
    techTreeRowsStack.clearControls();

    function addRow(text: string, color: string) {
      const row = new TextBlock(`techRow-${text}`, text);
      row.color = color;
      row.fontSize = 13;
      row.height = "20px";
      row.textWrapping = true;
      row.resizeToFit = true;
      row.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      techTreeRowsStack.addControl(row);
    }

    // Ships unlock progressively across eras (see SHIP_UNLOCK_ERA_INDEX) — tagging that onto the
    // relevant era row here, inline, instead of as extra rows the fixed-height panel can't fit.
    function shipUnlockSuffix(idx: number): string {
      const unlocked = SHIP_DEFS.filter((d) => SHIP_UNLOCK_ERA_INDEX[d.kind] === idx + 1);
      return unlocked.length > 0 ? ` [unlocks ${unlocked.map((d) => d.label).join(", ")}]` : "";
    }

    addRow("✓ Stone Age", "#8fe08f");
    ERAS.forEach((era, idx) => {
      if (idx < currentEraIndex) {
        addRow(`✓ ${era.name}${shipUnlockSuffix(idx)}`, "#8fe08f");
      } else if (idx === currentEraIndex) {
        const costParts: string[] = [];
        if (era.cost.minerals) costParts.push(`${era.cost.minerals} min`);
        if (era.cost.energy) costParts.push(`${era.cost.energy} nrg`);
        if (era.cost.alloys) costParts.push(`${era.cost.alloys} alloys`);
        if (era.cost.tools) costParts.push(`${era.cost.tools} tools`);
        if (era.requiredOwnedPlanets) costParts.push(`${ownedPlanetsCount}/${era.requiredOwnedPlanets} planets`);
        (era.requiredBuildings ?? []).forEach((req) => {
          const b = homeTarget.buildings.find((bb) => bb.id === req.id);
          costParts.push(`${req.id} Lv.${b?.level ?? 0}/${req.level}`);
        });
        addRow(`▶ ${era.name} — ${costParts.join(", ")}${shipUnlockSuffix(idx)}`, "#ffd98a");
      } else {
        addRow(`🔒 ${era.name}${shipUnlockSuffix(idx)}`, "#6a7488");
      }
    });
  }

  const techTreeCloseButton = Button.CreateSimpleButton("techTreeCloseButton", "Close");
  techTreeCloseButton.width = "100px";
  techTreeCloseButton.height = "30px";
  techTreeCloseButton.fontSize = 13;
  techTreeCloseButton.color = "white";
  techTreeCloseButton.background = "#7a2a2a";
  techTreeCloseButton.cornerRadius = 5;
  techTreeCloseButton.onPointerUpObservable.add(() => {
    techTreePanel.isVisible = false;
  });
  techTreeStack.addControl(techTreeCloseButton);

  const techTreeButton = Button.CreateSimpleButton("techTreeButton", "Tech Tree");
  techTreeButton.width = "170px";
  techTreeButton.height = "36px";
  techTreeButton.fontSize = 13;
  techTreeButton.color = "white";
  techTreeButton.background = "#3a4a66";
  techTreeButton.cornerRadius = 6;
  techTreeButton.thickness = 1;
  techTreeButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  techTreeButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  techTreeButton.leftInPixels = -16;
  techTreeButton.topInPixels = 248;
  techTreeButton.onPointerUpObservable.add(() => {
    techTreePanel.isVisible = !techTreePanel.isVisible;
    if (techTreePanel.isVisible) rebuildTechTreeRows();
  });
  ui.addControl(techTreeButton);

  // ---------------------------------------------------------------------
  // GUI: settings panel — audio, performance mode, accessibility, hotkey reference.
  // No live-browser testing is possible in this environment, so each control here only
  // touches isolated, easily-verified state (volume numbers, a hardware scaling level, a
  // color-string flag) rather than anything that could silently break click/hit-testing math.
  // ---------------------------------------------------------------------
  const settingsPanel = new Rectangle("settingsPanel");
  settingsPanel.width = "300px";
  settingsPanel.height = "520px";
  settingsPanel.cornerRadius = 10;
  settingsPanel.thickness = 1;
  settingsPanel.color = "#3a4a66";
  settingsPanel.background = "#0a0e18";
  settingsPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  settingsPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  settingsPanel.leftInPixels = 16;
  settingsPanel.topInPixels = 80;
  settingsPanel.isVisible = false;
  ui.addControl(settingsPanel);

  const settingsStack = new StackPanel("settingsStack");
  settingsStack.isVertical = true;
  settingsStack.spacing = 10;
  settingsStack.paddingTop = "10px";
  settingsPanel.addControl(settingsStack);

  const settingsTitle = new TextBlock("settingsTitle", "Settings");
  settingsTitle.color = "white";
  settingsTitle.fontSize = 16;
  settingsTitle.height = "22px";
  settingsStack.addControl(settingsTitle);

  function addSettingsLabel(text: string) {
    const label = new TextBlock(`settingsLabel-${text}`, text);
    label.color = "#9fd0ff";
    label.fontSize = 12;
    label.height = "16px";
    label.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    settingsStack.addControl(label);
  }

  function addSettingsToggleButton(initialLabel: () => string, onClick: () => string): Button {
    const button = Button.CreateSimpleButton(`settingsToggle-${Math.random()}`, initialLabel());
    button.width = "260px";
    button.height = "32px";
    button.fontSize = 13;
    button.color = "white";
    button.background = "#2a4a66";
    button.cornerRadius = 5;
    button.onPointerUpObservable.add(() => {
      playSfx("click");
      if (button.textBlock) button.textBlock.text = onClick();
    });
    settingsStack.addControl(button);
    return button;
  }

  // --- Audio ---
  addSettingsLabel("Audio");
  const volumeRow = new StackPanel("volumeRow");
  volumeRow.isVertical = false;
  volumeRow.height = "28px";
  volumeRow.spacing = 8;
  settingsStack.addControl(volumeRow);

  const volumeSlider = new Slider("volumeSlider");
  volumeSlider.width = "190px";
  volumeSlider.height = "18px";
  volumeSlider.minimum = 0;
  volumeSlider.maximum = 1;
  volumeSlider.value = getMasterVolume();
  volumeSlider.color = "#3a7a4a";
  volumeSlider.background = "#1c2330";
  volumeRow.addControl(volumeSlider);

  const volumeValueText = new TextBlock("volumeValueText", `${Math.round(getMasterVolume() * 100)}%`);
  volumeValueText.color = "white";
  volumeValueText.fontSize = 12;
  volumeValueText.width = "50px";
  volumeRow.addControl(volumeValueText);

  volumeSlider.onValueChangedObservable.add((value) => {
    setMasterVolume(value);
    volumeValueText.text = `${Math.round(value * 100)}%`;
  });

  addSettingsToggleButton(
    () => (isMuted() ? "Unmute" : "Mute"),
    () => {
      setMuted(!isMuted());
      if (!isMuted()) playSfx("click");
      return isMuted() ? "Unmute" : "Mute";
    }
  );

  // --- Performance ---
  addSettingsLabel("Performance");
  let lowPerformanceMode = false;
  addSettingsToggleButton(
    () => "Performance Mode: Normal",
    () => {
      lowPerformanceMode = !lowPerformanceMode;
      engine.setHardwareScalingLevel(lowPerformanceMode ? 1.6 : 1);
      return `Performance Mode: ${lowPerformanceMode ? "Low" : "Normal"}`;
    }
  );

  let showFps = false;
  const fpsText = new TextBlock("fpsText", "");
  fpsText.color = "#8fe08f";
  fpsText.fontSize = 12;
  fpsText.height = "16px";
  fpsText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  fpsText.isVisible = false;
  fpsText.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  fpsText.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  fpsText.leftInPixels = 20;
  fpsText.topInPixels = 76;
  fpsText.widthInPixels = 90;
  ui.addControl(fpsText);
  let fpsAccumulatorMs = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (!showFps) return;
    fpsAccumulatorMs += scene.getEngine().getDeltaTime();
    if (fpsAccumulatorMs >= 500) {
      fpsAccumulatorMs = 0;
      fpsText.text = `${Math.round(engine.getFps())} FPS`;
    }
  });
  addSettingsToggleButton(
    () => "Show FPS: Off",
    () => {
      showFps = !showFps;
      fpsText.isVisible = showFps;
      return `Show FPS: ${showFps ? "On" : "Off"}`;
    }
  );

  // --- Accessibility ---
  addSettingsLabel("Accessibility");
  addSettingsToggleButton(
    () => `Colorblind Palette: ${colorblindMode ? "On" : "Off"}`,
    () => {
      colorblindMode = !colorblindMode;
      localStorage.setItem("orbitalConquest.accessibility.colorblind", colorblindMode ? "1" : "0");
      refreshDevelopPanel();
      return `Colorblind Palette: ${colorblindMode ? "On" : "Off"}`;
    }
  );

  // --- Hotkeys reference ---
  addSettingsLabel("Hotkeys");
  const hotkeysText = new TextBlock(
    "hotkeysText",
    "Arrows: pan map · C: select Combat fleet · R: select Radar fleet\nEsc: close panels · T: Tech Tree · G: Settings\nShift-click a planet: queue it as a rally waypoint"
  );
  hotkeysText.color = "#c9d6e8";
  hotkeysText.fontSize = 11;
  hotkeysText.textWrapping = true;
  hotkeysText.height = "56px";
  hotkeysText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  settingsStack.addControl(hotkeysText);

  const settingsCloseButton = Button.CreateSimpleButton("settingsCloseButton", "Close");
  settingsCloseButton.width = "100px";
  settingsCloseButton.height = "30px";
  settingsCloseButton.fontSize = 13;
  settingsCloseButton.color = "white";
  settingsCloseButton.background = "#7a2a2a";
  settingsCloseButton.cornerRadius = 5;
  settingsCloseButton.onPointerUpObservable.add(() => {
    settingsPanel.isVisible = false;
  });
  settingsStack.addControl(settingsCloseButton);

  const settingsButton = Button.CreateSimpleButton("settingsButton", "Settings");
  settingsButton.width = "170px";
  settingsButton.height = "36px";
  settingsButton.fontSize = 13;
  settingsButton.color = "white";
  settingsButton.background = "#3a4a66";
  settingsButton.cornerRadius = 6;
  settingsButton.thickness = 1;
  settingsButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  settingsButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  settingsButton.leftInPixels = -16;
  settingsButton.topInPixels = 490;
  settingsButton.onPointerUpObservable.add(() => {
    settingsPanel.isVisible = !settingsPanel.isVisible;
  });
  ui.addControl(settingsButton);

  // ---------------------------------------------------------------------
  // GUI: stats / achievements panel — a historical counter readout, since nothing
  // elsewhere in the UI tracks totals across the whole game (only current levels/stock).
  // ---------------------------------------------------------------------
  const statsPanel = new Rectangle("statsPanel");
  statsPanel.width = "300px";
  statsPanel.height = "320px";
  statsPanel.cornerRadius = 10;
  statsPanel.thickness = 1;
  statsPanel.color = "#3a4a66";
  statsPanel.background = "#0a0e18";
  statsPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  statsPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  statsPanel.leftInPixels = 16;
  statsPanel.topInPixels = 80;
  statsPanel.isVisible = false;
  ui.addControl(statsPanel);

  const statsStack = new StackPanel("statsStack");
  statsStack.isVertical = true;
  statsStack.spacing = 8;
  statsStack.paddingTop = "10px";
  statsPanel.addControl(statsStack);

  const statsTitle = new TextBlock("statsTitle", "Empire Record");
  statsTitle.color = "white";
  statsTitle.fontSize = 16;
  statsTitle.height = "22px";
  statsStack.addControl(statsTitle);

  const statsRowsStack = new StackPanel("statsRowsStack");
  statsRowsStack.isVertical = true;
  statsRowsStack.spacing = 5;
  statsStack.addControl(statsRowsStack);

  function rebuildStatsRows() {
    statsRowsStack.clearControls();
    const rows: Array<[string, number]> = [
      ["Resource nodes claimed", stats.nodesClaimed],
      ["Planets colonized", stats.planetsColonized],
      ["Ships built", stats.shipsBuilt],
      ["Buildings upgraded", stats.buildingsUpgraded],
      ["Eras completed", stats.erasCompleted],
      ["Raids repelled", stats.raidsRepelled],
      ["Raids that dealt damage", stats.raidsTakenDamage],
      ["Enemy bases destroyed", stats.aiBasesDestroyed],
    ];
    rows.forEach(([label, value]) => {
      const row = new TextBlock(`statsRow-${label}`, `${label}: ${value}`);
      row.color = "#c9d6e8";
      row.fontSize = 13;
      row.height = "20px";
      row.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      statsRowsStack.addControl(row);
    });
  }

  const statsCloseButton = Button.CreateSimpleButton("statsCloseButton", "Close");
  statsCloseButton.width = "100px";
  statsCloseButton.height = "30px";
  statsCloseButton.fontSize = 13;
  statsCloseButton.color = "white";
  statsCloseButton.background = "#7a2a2a";
  statsCloseButton.cornerRadius = 5;
  statsCloseButton.onPointerUpObservable.add(() => {
    statsPanel.isVisible = false;
  });
  statsStack.addControl(statsCloseButton);

  const statsButton = Button.CreateSimpleButton("statsButton", "Empire Record");
  statsButton.width = "170px";
  statsButton.height = "36px";
  statsButton.fontSize = 13;
  statsButton.color = "white";
  statsButton.background = "#3a4a66";
  statsButton.cornerRadius = 6;
  statsButton.thickness = 1;
  statsButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  statsButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  statsButton.leftInPixels = -16;
  statsButton.topInPixels = 534;
  statsButton.onPointerUpObservable.add(() => {
    statsPanel.isVisible = !statsPanel.isVisible;
    if (statsPanel.isVisible) rebuildStatsRows();
  });
  ui.addControl(statsButton);

  // ---------------------------------------------------------------------
  // Victory: a real moment for reaching the end of the tech tree, not just a
  // line of text tucked inside the Develop Planet panel.
  // ---------------------------------------------------------------------
  const victoryOverlay = new Rectangle("victoryOverlay");
  victoryOverlay.width = "100%";
  victoryOverlay.height = "100%";
  victoryOverlay.thickness = 0;
  victoryOverlay.background = "rgba(0, 0, 0, 0.82)";
  victoryOverlay.isVisible = false;
  ui.addControl(victoryOverlay);

  const victoryStack = new StackPanel("victoryStack");
  victoryStack.isVertical = true;
  victoryStack.spacing = 16;
  victoryOverlay.addControl(victoryStack);

  const victoryTitle = new TextBlock("victoryTitle", "INTERGALACTIC EMPIRE");
  victoryTitle.color = "#ffd98a";
  victoryTitle.fontSize = 36;
  victoryTitle.height = "50px";
  victoryStack.addControl(victoryTitle);

  const victorySubtitle = new TextBlock(
    "victorySubtitle",
    "Your civilization rose from Stone Age to conquer its entire system.\nThis is the story of an empire, told in full."
  );
  victorySubtitle.color = "white";
  victorySubtitle.fontSize = 16;
  victorySubtitle.height = "60px";
  victorySubtitle.textWrapping = true;
  victorySubtitle.resizeToFit = true;
  victoryStack.addControl(victorySubtitle);

  const victoryCloseButton = Button.CreateSimpleButton("victoryCloseButton", "Continue Playing");
  victoryCloseButton.width = "220px";
  victoryCloseButton.height = "48px";
  victoryCloseButton.fontSize = 15;
  victoryCloseButton.color = "white";
  victoryCloseButton.background = "#2a6f3a";
  victoryCloseButton.cornerRadius = 6;
  victoryCloseButton.onPointerUpObservable.add(() => {
    victoryOverlay.isVisible = false;
  });
  victoryStack.addControl(victoryCloseButton);

  function showVictoryOverlay() {
    victoryOverlay.isVisible = true;
  }

  // ---------------------------------------------------------------------
  // Save / Load: restores the exact system layout (not a fresh random one)
  // plus every planet's own progress. In-flight production queue items are
  // the one thing deliberately not persisted.
  // ---------------------------------------------------------------------
  function collectSaveData(): SaveData {
    return {
      version: 1,
      currentEraIndex,
      alloysDiscovered,
      discovered: discovered.slice(),
      solarSystem: solarSystem.map((b) => ({
        x: b.pos.x,
        z: b.pos.z,
        mineable: b.mineable,
        name: b.name,
        kind: b.kind,
        yieldType: b.yieldType,
        specialization: b.specialization,
      })),
      home: {
        buildings: homeTarget.buildings,
        storage: homeTarget.storage,
        capacity: homeTarget.capacity,
        population: homeTarget.population,
        populationCap: homeTarget.populationCap,
      },
      planets: decorativePlanets.map((p) => ({
        index: p.index,
        colonized: p.colonized,
        name: p.name,
        buildings: p.developTarget.buildings,
        storage: p.developTarget.storage,
        capacity: p.developTarget.capacity,
        population: p.developTarget.population,
        populationCap: p.developTarget.populationCap,
        integrity: p.developTarget.integrity,
      })),
      mineables: Array.from(resourceNodeClaims.entries()).map(([index, entry]) => ({
        index,
        owned: entry.isOwned(),
        remaining: entry.getRemaining(),
      })),
      colonistShips: colonistShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z })),
      cargoShips: cargoShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z })),
      combatShips: combatShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z, hp: s.hp })),
      radarShips: radarShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z })),
      aiBases: aiBases.map((b) => ({ planetIndex: b.planetIndex, alive: b.alive, power: b.power })),
      homeIntegrity,
      stats,
      reinforcementSpawned,
    };
  }

  function saveGame() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(collectSaveData()));
    } catch (err) {
      console.warn("[SaveGame] Failed to save.", err);
    }
  }

  function applySavedState() {
    if (!savedData) return;

    homeTarget.population = savedData.home.population ?? homeTarget.population;
    homeTarget.populationCap = savedData.home.populationCap ?? homeTarget.populationCap;

    savedData.planets.forEach((p) => {
      const planet = decorativePlanets.find((dp) => dp.index === p.index);
      if (!planet) return;
      planet.name = p.name;
      planet.nameLabel.text = p.name;
      planet.developTarget.buildings = reconcileBuildings(p.buildings);
      planet.developTarget.storage = p.storage;
      // Fallback keeps the freshly-created default capacity intact for saves made before this field existed.
      planet.developTarget.capacity = p.capacity ?? planet.developTarget.capacity;
      if (p.colonized) {
        markPlanetColonized(planet);
        planet.developTarget.population = p.population ?? planet.developTarget.population;
        planet.developTarget.populationCap = p.populationCap ?? planet.developTarget.populationCap;
        planet.developTarget.integrity = p.integrity ?? planet.developTarget.integrity;
      }
    });

    savedData.mineables.forEach((m) => {
      const entry = resourceNodeClaims.get(m.index);
      if (!entry) return;
      if (m.owned) entry.claim();
      if (m.remaining !== undefined) entry.setRemaining(m.remaining);
    });

    savedData.discovered.forEach((isDiscovered, i) => {
      if (isDiscovered) revealBody(i);
    });

    savedData.colonistShips.forEach((s) => {
      const ship = spawnColonistShip();
      ship.mapPosition.set(s.x, 0, s.z);
      updateColonistVisualPosition(ship);
    });
    (savedData.cargoShips ?? []).forEach((s) => {
      const ship = spawnCargoShip(townCenterPos);
      ship.mapPosition.set(s.x, 0, s.z);
      updateCargoVisualPosition(ship);
    });
    (savedData.combatShips ?? []).forEach((s) => {
      const ship = spawnCombatShip(townCenterPos);
      ship.mapPosition.set(s.x, 0, s.z);
      ship.hp = s.hp ?? COMBAT_SHIP_MAX_HP;
      updateCombatVisualPosition(ship);
    });
    (savedData.radarShips ?? []).forEach((s) => {
      const ship = spawnRadarShip(townCenterPos);
      ship.mapPosition.set(s.x, 0, s.z);
      updateRadarVisualPosition(ship);
    });

    (savedData.aiBases ?? []).forEach((saved) => {
      const base = aiBaseByIndex.get(saved.planetIndex);
      if (!base) return;
      base.power = saved.power;
      if (!saved.alive) destroyAiBase(base);
    });
    homeIntegrity = savedData.homeIntegrity ?? homeIntegrity;

    refreshHud();
    refreshPlanetsStat();
  }
  suppressNotifications = true;
  applySavedState();
  suppressNotifications = false;
  // Restoring replays colonize/destroy actions, which bump the counters a second time.
  if (savedData?.stats) Object.assign(stats, savedData.stats);
  refreshHomeIntegrityStat();
  if (!gameOver && homeIntegrity <= 0) triggerDefeat();

  const AUTOSAVE_INTERVAL_MS = 30000;
  const autosaveIntervalId = window.setInterval(saveGame, AUTOSAVE_INTERVAL_MS);

  const saveButton = Button.CreateSimpleButton("saveGameButton", "Save Game");
  saveButton.width = "170px";
  saveButton.height = "36px";
  saveButton.fontSize = 13;
  saveButton.color = "white";
  saveButton.background = "#2a6f3a";
  saveButton.cornerRadius = 6;
  saveButton.thickness = 1;
  saveButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  saveButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  saveButton.leftInPixels = -16;
  saveButton.topInPixels = 292;
  let saveFeedbackTimeout: number | null = null;
  saveButton.onPointerUpObservable.add(() => {
    saveGame();
    if (saveButton.textBlock) {
      saveButton.textBlock.text = "Saved!";
      if (saveFeedbackTimeout !== null) window.clearTimeout(saveFeedbackTimeout);
      saveFeedbackTimeout = window.setTimeout(() => {
        if (saveButton.textBlock) saveButton.textBlock.text = "Save Game";
      }, 1200);
    }
  });
  ui.addControl(saveButton);

  const newGameButton = Button.CreateSimpleButton("newGameButton", "New Game");
  newGameButton.width = "170px";
  newGameButton.height = "36px";
  newGameButton.fontSize = 13;
  newGameButton.color = "white";
  newGameButton.background = "#7a2a2a";
  newGameButton.cornerRadius = 6;
  newGameButton.thickness = 1;
  newGameButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  newGameButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  newGameButton.leftInPixels = -16;
  newGameButton.topInPixels = 336;
  newGameButton.onPointerUpObservable.add(() => {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch (err) {
      console.warn("[SaveGame] Failed to clear save.", err);
    }
    window.location.reload();
  });
  ui.addControl(newGameButton);

  // ---------------------------------------------------------------------
  // GUI: manual save slots — separate from the autosave/"Save Game" slot above,
  // so you can keep a few distinct checkpoints (e.g. before a risky colonization run).
  // ---------------------------------------------------------------------
  const SAVE_SLOT_COUNT = 3;
  const slotKey = (slot: number) => `${SAVE_KEY}.slot${slot}`;

  const slotsPanel = new StackPanel("slotsPanel");
  slotsPanel.isVertical = true;
  slotsPanel.spacing = 4;
  slotsPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  slotsPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  slotsPanel.leftInPixels = -16;
  slotsPanel.topInPixels = 382;
  slotsPanel.width = "170px";
  ui.addControl(slotsPanel);

  for (let slot = 1; slot <= SAVE_SLOT_COUNT; slot++) {
    const row = new StackPanel(`slotRow-${slot}`);
    row.isVertical = false;
    row.spacing = 4;
    row.height = "30px";
    slotsPanel.addControl(row);

    const saveSlotBtn = Button.CreateSimpleButton(`saveSlot-${slot}`, `Save ${slot}`);
    saveSlotBtn.width = "83px";
    saveSlotBtn.height = "28px";
    saveSlotBtn.fontSize = 11;
    saveSlotBtn.color = "white";
    saveSlotBtn.background = "#2a4a6f";
    saveSlotBtn.cornerRadius = 5;
    saveSlotBtn.thickness = 1;
    saveSlotBtn.onPointerUpObservable.add(() => {
      try {
        window.localStorage.setItem(slotKey(slot), JSON.stringify(collectSaveData()));
        notify(`Saved to slot ${slot}.`);
      } catch (err) {
        console.warn("[SaveGame] Failed to save slot.", err);
      }
    });
    row.addControl(saveSlotBtn);

    const loadSlotBtn = Button.CreateSimpleButton(`loadSlot-${slot}`, `Load ${slot}`);
    loadSlotBtn.width = "83px";
    loadSlotBtn.height = "28px";
    loadSlotBtn.fontSize = 11;
    loadSlotBtn.color = "white";
    loadSlotBtn.background = "#5a5a2a";
    loadSlotBtn.cornerRadius = 5;
    loadSlotBtn.thickness = 1;
    loadSlotBtn.onPointerUpObservable.add(() => {
      const raw = window.localStorage.getItem(slotKey(slot));
      if (!raw) {
        notify(`Slot ${slot} is empty.`);
        return;
      }
      try {
        window.localStorage.setItem(SAVE_KEY, raw);
        window.location.reload();
      } catch (err) {
        console.warn("[SaveGame] Failed to load slot.", err);
      }
    });
    row.addControl(loadSlotBtn);
  }

  // ---------------------------------------------------------------------
  // GUI: first-launch tutorial overlay — explains the basics once, then never again.
  // ---------------------------------------------------------------------
  const TUTORIAL_SEEN_KEY = "orbitalConquest.tutorialSeen";
  if (!window.localStorage.getItem(TUTORIAL_SEEN_KEY)) {
    const tutorialBackdrop = new Rectangle("tutorialBackdrop");
    tutorialBackdrop.width = "100%";
    tutorialBackdrop.height = "100%";
    tutorialBackdrop.thickness = 0;
    tutorialBackdrop.background = "rgba(0,0,0,0.65)";
    tutorialBackdrop.isPointerBlocker = true;
    ui.addControl(tutorialBackdrop);

    const tutorialPanel = new Rectangle("tutorialPanel");
    tutorialPanel.width = "480px";
    tutorialPanel.height = "560px";
    tutorialPanel.cornerRadius = 10;
    tutorialPanel.thickness = 1;
    tutorialPanel.color = "#3a4a66";
    tutorialPanel.background = "#0a0e18";
    tutorialPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    tutorialPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    tutorialPanel.clipChildren = false;
    tutorialPanel.clipContent = false;
    tutorialBackdrop.addControl(tutorialPanel);

    const tutorialStack = new StackPanel("tutorialStack");
    tutorialStack.isVertical = true;
    tutorialStack.spacing = 12;
    tutorialStack.width = "432px";
    tutorialStack.paddingTop = "20px";
    tutorialPanel.addControl(tutorialStack);

    const title = new TextBlock("tutorialTitle", "Welcome, Commander");
    title.color = "#ffd98a";
    title.fontSize = 22;
    title.height = "34px";
    tutorialStack.addControl(title);

    const lines = [
      "Click a mineable node (yellow/grey ring) to claim it — it yields resources passively from then on.",
      "Build a Transport Ship, send it to a planet, then right-click that planet once the ship has arrived to colonize it.",
      "Click a colonized planet to open its Develop panel: upgrade buildings and build ships from the Shipyard there.",
      "Arrow keys pan the map; Zoom +/− and Fit Whole System control zoom; the minimap (bottom-left) jumps anywhere.",
      "Cargo Ships move resources between planets via the Develop panel's transfer rows — transfers take real travel time.",
    ];
    lines.forEach((line, i) => {
      const text = new TextBlock(`tutorialLine-${i}`, `• ${line}`);
      text.color = "#c9d6e8";
      text.fontSize = 14;
      text.textWrapping = true;
      text.height = "72px";
      text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      tutorialStack.addControl(text);
    });

    const dismissButton = Button.CreateSimpleButton("tutorialDismiss", "Got it!");
    dismissButton.width = "140px";
    dismissButton.height = "40px";
    dismissButton.color = "white";
    dismissButton.background = "#2a6f3a";
    dismissButton.cornerRadius = 6;
    dismissButton.thickness = 1;
    dismissButton.onPointerUpObservable.add(() => {
      try {
        window.localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
      } catch (err) {
        console.warn("[Tutorial] Failed to persist seen flag.", err);
      }
      tutorialBackdrop.dispose();
    });
    tutorialStack.addControl(dismissButton);
  }

  return {
    scene,
    dispose() {
      saveGame();
      window.clearInterval(passiveIntervalId);
      window.clearInterval(aiIntervalId);
      if (randomEventTimeoutId !== null) window.clearTimeout(randomEventTimeoutId);
      window.clearInterval(autosaveIntervalId);
      if (saveFeedbackTimeout !== null) window.clearTimeout(saveFeedbackTimeout);
      notificationTimeouts.forEach((id) => window.clearTimeout(id));
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keydown", onShiftKeyDown);
      window.removeEventListener("keyup", onShiftKeyUp);
      window.removeEventListener("keydown", onHotkeyDown);
      scene.onBeforeRenderObservable.remove(renderObserver);
      scene.onPointerObservable.remove(pointerObserver);
      ui.dispose();
      scene.dispose();
    },
  };
}

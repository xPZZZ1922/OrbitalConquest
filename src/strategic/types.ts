import type { Diplomacy } from "./diplomacy";
import type { Profile } from "./profile";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Control } from "@babylonjs/gui/2D/controls/control";
import type { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import type { ResourceCost } from "../core/GameState";
import type { IncursionState } from "./incursions";
import type { EmpireSave } from "./empire";

export type PlanetSpecialization = "mining" | "energy" | "industrial" | "agricultural" | "balanced";

/** Each planet keeps its own stock of raw materials — nothing is shared automatically. */
export interface PlanetStorage {
  minerals: number;
  energy: number;
  alloys: number;
  tools: number;
}

export interface PlanetBuilding {
  id: string;
  name: string;
  icon: string;
  level: number;
  baseCost: number;
  costGrowth: number;
  /** Knocked out by an invasion: no effect until repaired. */
  damaged?: boolean;
    repairGrace?: number;
}

export interface DevelopTarget {
  biome?: import("./biomes").Biome;
  samples?: number;
  key: string;
  getName: () => string;
  /** Only colonized planets can be renamed, not the home Town Center. */
  rename?: (newName: string) => void;
  buildings: PlanetBuilding[];
  storage: PlanetStorage;
  /** Max amount of any single resource this planet's warehouses can hold. */
  capacity: number;
  mapPosition: Vector3;
  population: number;
  populationCap: number;
  /** Fractional accumulator for passive citizen growth. */
  growthProgress: number;
  specialization: PlanetSpecialization;
  /** Raid-damage pool for colonies — Home uses the scene's separate `homeIntegrity`. */
  integrity: number;
  /** Remaining time during which raiders leave this freshly sacked colony alone. */
  graceMs: number;
}

export interface ColonistShip {
  image: Control;
  ring: Ellipse;
  mapPosition: Vector3;
  target: Vector3 | null;
}

/** An in-flight resource haul: pick up `resource` at `from`, carry it, drop it at `to`. */
export interface CargoJob {
  from: DevelopTarget;
  to: DevelopTarget;
  resource: keyof PlanetStorage;
  amount: number;
  carrying: number;
  phase: "toPickup" | "toDropoff";
}

export interface CargoShip extends ColonistShip {
  job: CargoJob | null;
}

export interface CombatShip extends ColonistShip {
  titan?: boolean; escort?:number;
  outfit?: number; squad?: number; modules?: number; callsign?: string;
  veterancy?: number;
  specialty?: number;
  flagship?: boolean;
  hp: number;
  /** A heavy hull: more hull points, worth several fighters in a fight, slower. */
  frigate?: boolean;
  /** A carrier: weighs five fighters and mends the ships around it. */
  carrier?: boolean;
  /** Rally-point waypoints queued via shift-click. */
  queue: Vector3[];
}

export interface RadarShip extends ColonistShip {
  queue: Vector3[];
}

/** A repair ship, drill ship or saboteur: they do not fight, each does its own work where it is sent. */
export interface SupportShip extends ColonistShip {
  role: import("./fleetRules").SupportRole;
  /** Mines left, for a mine layer. */
  charges?: number;
  queue: Vector3[];
}

export interface AiBase {
  planetIndex: number;
  pos: Vector3;
  power: number;
  alive: boolean;
  ring: Ellipse;
  badge: Control;
  raidCooldownMs: number;
  intelUntil?: number;
  alertUntil?: number;
  /** Successful ground assaults suffered. */
  assaults: number;
}

export interface AiRaider extends ColonistShip {
  stun?:number;
  invasion?: number;
  power: number;
  /** Without radar coverage of the launching base, the alert only comes once the raider is close. */
  warned: boolean;
  targetPlanet: DevelopTarget;
}

export type ShipKind =
  | "transport" | "cargo" | "combat" | "radar" | "frigate" | "carrier" | "repair" | "drill" | "saboteur" | "scout" | "troop"
  | "interceptor" | "jammer" | "diplomat" | "minelayer" | "builder";

export interface ShipDef {
  kind: ShipKind;
  label: string;
  icon: string;
  color: string;
  cost: ResourceCost;
  buildMs: number;
}

/** What a queue entry produces: plain data, so the queue survives a reload. */
export type ProductionOrder =
  | { type: "era" }
  | { type: "building"; targetKey: string; buildingId: string }
  | { type: "ship"; targetKey: string; kind: ShipKind };

/** One entry in the production queue; only the front entry actively counts down. */
export interface ProductionItem {
  id: number;
  label: string;
  totalMs: number;
  remainingMs: number;
  order: ProductionOrder;
}

export interface SolarBody {
  pos: Vector3;
  mineable: boolean;
  name: string;
  kind: "planet" | "moon";
  yieldType: "minerals" | "tools";
  specialization: PlanetSpecialization;
}

export interface Era {
  name: string;
  cost: { minerals: number; energy?: number; alloys?: number; tools?: number };
  durationMs: number;
  discoversAlloys?: boolean;
  requiredOwnedPlanets?: number;
  requiredBuildings?: Array<{ id: string; level: number }>;
}

export interface GameStats {
  nodesClaimed: number;
  planetsColonized: number;
  shipsBuilt: number;
  buildingsUpgraded: number;
  erasCompleted: number;
  raidsRepelled: number;
  raidsTakenDamage: number;
  aiBasesDestroyed: number;
  missionsWon: number;
}

export interface JournalEntry {
  at: number;
  text: string;
}

export interface SavedBody {
  x: number;
  z: number;
  mineable: boolean;
  name: string;
  kind: "planet" | "moon";
  yieldType: "minerals" | "tools";
  specialization?: PlanetSpecialization;
}

export interface SavedPlanetState {
  samples?: number;
  index: number;
  colonized: boolean;
  name: string;
  buildings: PlanetBuilding[];
  storage: PlanetStorage;
  capacity: number;
  population?: number;
  populationCap?: number;
  integrity?: number;
  graceMs?: number;
}

export interface SavedMineableState {
  index: number;
  owned: boolean;
  remaining?: number;
}

export interface SavedShip {
  x: number;
  z: number;
  /** Destination, when the ship was on its way somewhere. */
  tx?: number;
  tz?: number;
}

export interface SavedCargoJob {
  from: string;
  to: string;
  resource: keyof PlanetStorage;
  amount: number;
  carrying: number;
  phase: CargoJob["phase"];
}

/** Fields added after v1 are optional so older saves keep loading. */
export interface SaveData {
  expansion?: import('./expansion').Expansion;
  empire?: EmpireSave;
  profile?: Profile;
  diplomacy?: Diplomacy;
  commanderXp?: number;
  /** Index of the story chapter being lived. */
  chapter?: number;
  /** Time played, pauses excluded. */
  playMs?: number;
  stealthLevel?: number;
  version: 1;
  frontiers?: import("./frontiers").Frontiers;
  currentEraIndex: number;
  alloysDiscovered: boolean;
  discovered: boolean[];
  exploration?: string;
  pins?: { x: number; z: number }[];
  debris?: { x: number; y: number }[];
  surveyedSites?: number[];
  fleetOrders?: unknown;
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
  colonistShips: SavedShip[];
  cargoShips?: Array<SavedShip & { job?: SavedCargoJob }>;
  combatShips?: Array<SavedShip & { titan?:boolean; escort?:number; outfit?:number; squad?: number; modules?: number; callsign?: string; veterancy?: number; specialty?: number; flagship?: boolean; hp?: number; frigate?: boolean; carrier?: boolean; queue?: Array<{ x: number; z: number }> }>;
  supportShips?: Array<SavedShip & { role: string; charges?: number; queue?: Array<{ x: number; z: number }> }>;
  radarShips?: Array<SavedShip & { queue?: Array<{ x: number; z: number }> }>;
  /** Enemy raids in flight; `target` is the key of the planet they are heading for. */
  raiders?: Array<{ x: number; z: number; power: number; warned: boolean; stun?:number; invasion?: number; target: string }>;
  aiBases?: Array<{ planetIndex: number; alive: boolean; power: number; assaults?: number; raidCooldownMs?: number; intelUntil?: number; alertUntil?: number }>;
  homeIntegrity?: number;
  stats?: GameStats;
  reinforcementSpawned?: boolean;
  journal?: JournalEntry[];
  missionReadyAt?: number;
  productionQueue?: Array<Omit<ProductionItem, "id">>;
  incursion?: IncursionState;
  objectiveIndex?: number;
}

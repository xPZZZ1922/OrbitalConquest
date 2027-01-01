import { validExploration } from "./exploration.ts";
import { isSupportRole } from "./fleetRules.ts";
import { ERA_NAMES, SHIP_DEFS, SPECIALIZATION_INFO } from "./config.ts";
import { DIFFICULTIES, RULERS } from "./profile.ts";
import type { SaveData } from "./types";
import { CIVILIZATIONS, PROJECTS } from "./empire.ts";

export const SAVE_KEY = "orbitalConquest.save.v1";

type Check = (value: unknown) => boolean;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown) => typeof value === "string";
const isBoolean = (value: unknown) => typeof value === "boolean";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isIndex = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const optional = (check: Check): Check => (value) => value === undefined || check(value);
const list = (check: Check) => (value: unknown): value is unknown[] => Array.isArray(value) && value.every(check);
const shape = (fields: Record<string, Check>) => (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && Object.entries(fields).every(([key, check]) => check(value[key]));

const resourceKeys = ["minerals", "energy", "alloys", "tools"];
const position = { x: isNumber, z: isNumber };
const shipPosition = { ...position, tx: optional(isNumber), tz: optional(isNumber) };
const nonNegative = (value: unknown) => isNumber(value) && value >= 0;
const checkEmpire = shape({
  projects: list((value) => {
    if (!isRecord(value) || !isString(value.kind) || !Object.hasOwn(PROJECTS, value.kind)) return false;
    const spec = PROJECTS[value.kind as keyof typeof PROJECTS];
    return isString(value.colony) && isIndex(value.complete) && value.complete <= spec.stages
      && isNumber(value.remaining) && value.remaining >= 0 && value.remaining <= spec.seconds
      && (value.complete < spec.stages || value.remaining === 0);
  }),
  aliens: (value) => Array.isArray(value) && value.length === Object.keys(CIVILIZATIONS).length
    && value.every(shape({
      id: (id) => isString(id) && Object.hasOwn(CIVILIZATIONS, id),
      claims: list(isIndex),
      tech: (tech) => isIndex(tech) && tech >= 1 && tech <= 6,
      reserve:optional(nonNegative), factories:optional(isIndex), blocked:optional(nonNegative), research:optional(nonNegative),
      age: nonNegative,
      pact: isBoolean,
    })) && new Set(value.map((alien) => alien.id)).size === value.length,
  convoys: list(shape({
    route: isString,
    from: shape(position),
    to: isString,
    resource: (value) => isString(value) && resourceKeys.includes(value),
    amount: nonNegative,
    travel: nonNegative,
    duration: (value) => isNumber(value) && value > 0,
  })),
  elapsed: (value) => isNumber(value) && value >= 0 && value < 2,
});
const development = {
  buildings: list(shape({ id: isString, level: optional(isNumber), damaged: optional(isBoolean), repairGrace: optional(isNumber) })),
  storage: shape({ minerals: isNumber, energy: isNumber, alloys: isNumber, tools: isNumber }),
  capacity: optional(isNumber),
  population: optional(isNumber),
  populationCap: optional(isNumber),
};

const checkOrder = (value: unknown) => {
  if (!isRecord(value)) return false;
  if (value.type === "era") return true;
  if (!isString(value.targetKey)) return false;
  if (value.type === "building") return isString(value.buildingId);
  return value.type === "ship" && SHIP_DEFS.some((ship) => ship.kind === value.kind);
};

const checkSave = shape({
  version: (value) => value === 1,
  empire: optional(checkEmpire),
  currentEraIndex: (value) => isIndex(value) && value < ERA_NAMES.length,
  alloysDiscovered: isBoolean,
  discovered: list(isBoolean),
  exploration: optional(validExploration),
  pins: optional(value => list(shape(position))(value) && value.length <= 12),
  debris: optional(list(shape({ x: isNumber, y: isNumber }))),
  surveyedSites: optional(list(v => typeof v === "number" && Number.isSafeInteger(v))),
  solarSystem: list(shape({
    ...position,
    mineable: isBoolean,
    name: isString,
    kind: (value) => value === "planet" || value === "moon",
    yieldType: (value) => value === "minerals" || value === "tools",
    specialization: optional((value) => typeof value === "string" && Object.hasOwn(SPECIALIZATION_INFO, value)),
  })),
  home: shape(development),
  planets: list(shape({
    ...development,
    index: isIndex,
    colonized: isBoolean,
    name: isString,
    integrity: optional(isNumber),
    graceMs: optional(isNumber),
    samples: optional((v) => isIndex(v) && v <= 3),
  })),
  mineables: list(shape({ index: isIndex, owned: isBoolean, remaining: optional(isNumber) })),
  colonistShips: list(shape(shipPosition)),
  cargoShips: optional(list(shape({
    ...shipPosition,
    job: optional(shape({
      from: isString,
      to: isString,
      resource: (value) => typeof value === "string" && resourceKeys.includes(value),
      amount: isNumber,
      carrying: isNumber,
      phase: (value) => value === "toPickup" || value === "toDropoff",
    })),
  }))),
  combatShips: optional(list(shape({ ...shipPosition, titan:optional(isBoolean), escort:optional(isIndex), squad:optional(isIndex), outfit:optional(isIndex), modules:optional(isIndex), callsign: optional(isString), veterancy: optional(isIndex), specialty: optional(isIndex), flagship: optional(isBoolean), hp: optional(isNumber), frigate: optional(isBoolean), carrier: optional(isBoolean), queue: optional(list(shape(position))) }))),
  supportShips: optional(list(shape({ ...shipPosition, role: isSupportRole, charges: optional(isNumber), queue: optional(list(shape(position))) }))),
  radarShips: optional(list(shape({ ...shipPosition, queue: optional(list(shape(position))) }))),
  raiders: optional(list(shape({ ...position, power: isNumber, warned: isBoolean, stun:optional(isNumber), invasion:optional(isIndex), target: isString }))),
  aiBases: optional(list(shape({
    planetIndex: isIndex, alive: isBoolean, power: isNumber, assaults: optional(isNumber),
    raidCooldownMs: optional((v) => typeof v === "number" && Number.isFinite(v) && v >= 0),
    intelUntil: optional(isNumber),
    alertUntil: optional(isNumber),
  }))),
  profile: optional(shape({
    name: optional(isString),
    ruler: optional((value) => typeof value === "string" && Object.hasOwn(RULERS, value)),
    difficulty: optional((value) => typeof value === "string" && Object.hasOwn(DIFFICULTIES, value)),
  })),
  diplomacy: optional(shape({
    stance: optional((value) => value === "hostile" || value === "truce" || value === "war"),
    truceMs: optional(isNumber),
    tributes: optional(isIndex),
    leader: optional(isIndex),
    said: optional(isString),
    met: optional(isBoolean),
  })),
  commanderXp: optional(isNumber),
  chapter: optional(isIndex),
  playMs: optional(isNumber),
  stealthLevel: optional((v) => isIndex(v) && v <= 3),
  homeIntegrity: optional(isNumber),
  stats: optional((value) => isRecord(value) && Object.values(value).every(isNumber)),
  reinforcementSpawned: optional(isBoolean),
  journal: optional(list(shape({ at: isNumber, text: isString }))),
  missionReadyAt: optional(isNumber),
  productionQueue: optional(list(shape({ order: checkOrder, label: isString, totalMs: isNumber, remainingMs: isNumber }))),
  incursion: optional(shape({ nextInMs: isNumber, remainingMs: isNumber })),
  objectiveIndex: optional(isIndex),
});

export function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!checkSave(data) || !Array.isArray(data.discovered) || !Array.isArray(data.solarSystem)) return null;
    if (data.discovered.length > data.solarSystem.length) return null;
    return data as unknown as SaveData;
  } catch {
    return null;
  }
}

export function storeImportedSave(storage: Pick<Storage, "getItem" | "setItem">, raw: string): boolean {
  if (!parseSave(raw)) return false;
  const current = storage.getItem(SAVE_KEY);
  if (current) storage.setItem(`${SAVE_KEY}.beforeImport`, current);
  storage.setItem(SAVE_KEY, raw);
  return true;
}

export function loadSaveData(): SaveData | null {
  return parseSave(window.localStorage.getItem(SAVE_KEY));
}

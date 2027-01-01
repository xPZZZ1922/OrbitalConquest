// Pure game rules: no Babylon or DOM.
import { applyBiomeProduction, type Biome } from "./biomes.ts";
import type { ResourceCost } from "../core/GameState";
import type { GameStats, PlanetBuilding, PlanetSpecialization, PlanetStorage } from "./types";

export const COMBAT_SHIP_POWER = 10;
export const FLAK_POWER_PER_LEVEL = 6;
export const SATELLITE_POWER_PER_LEVEL = 8;
export const SHIELD_ABSORB_PER_LEVEL = 10;
export const MINEFIELD_REDUCTION_PER_LEVEL = 4;
export const MISSILE_DAMAGE_PER_LEVEL = 3;
/** Batteries support an attacking fleet, never initiate an attack. */
export function baseAssaultPower(fleetPower: number, batteryLevels: number): number {
  return fleetPower > 0 ? fleetPower + batteryLevels * MISSILE_DAMAGE_PER_LEVEL : 0;
}

export const SACK_LOSS_RATIO = 0.3;
export const MISSION_COOLDOWN_MS = 180_000;

export function emptyStorage(): PlanetStorage {
  return { minerals: 0, energy: 0, alloys: 0, tools: 0 };
}

export function canAffordFrom(storage: PlanetStorage, cost: ResourceCost): boolean {
  const { minerals = 0, energy = 0, alloys = 0, tools = 0 } = cost;
  return storage.minerals >= minerals && storage.energy >= energy && storage.alloys >= alloys && storage.tools >= tools;
}

export function spendFrom(storage: PlanetStorage, cost: ResourceCost): boolean {
  if (!canAffordFrom(storage, cost)) return false;
  storage.minerals -= cost.minerals ?? 0;
  storage.energy -= cost.energy ?? 0;
  storage.alloys -= cost.alloys ?? 0;
  storage.tools -= cost.tools ?? 0;
  return true;
}

/** Adds up to `capacity`; a stock already above the cap is never reduced. */
export function depositTo(storage: PlanetStorage, resource: keyof PlanetStorage, amount: number, capacity: number) {
  storage[resource] = Math.max(storage[resource], Math.min(capacity, storage[resource] + amount));
}

export function createDefaultStats(): GameStats {
  return {
    nodesClaimed: 0,
    planetsColonized: 0,
    shipsBuilt: 0,
    buildingsUpgraded: 0,
    erasCompleted: 0,
    raidsRepelled: 0,
    raidsTakenDamage: 0,
    aiBasesDestroyed: 0,
    missionsWon: 0,
  };
}

export function buildingCost(b: PlanetBuilding, capacity = Infinity): number {
  const cost = Math.round(b.baseCost * Math.pow(b.costGrowth, b.level));
  // Storage expansion must fit into the stock available before construction.
  return b.id === "warehouse" ? Math.min(cost, capacity) : cost;
}

/** The first level only needs minerals; further levels also need Tools. */
export function buildingToolsCost(b: PlanetBuilding): number {
  return b.level >= 1 ? 5 + b.level * 3 : 0;
}

export function buildingLevel(buildings: PlanetBuilding[], id: string): number {
  const building = buildings.find((b) => b.id === id);
  // A damaged building keeps its level but does nothing.
  return !building || building.damaged ? 0 : building.level;
}

/** Passive output per tick, shared by the economy tick and the displayed rates. */
export function computeProduction(
  buildings: PlanetBuilding[],
  specialization: PlanetSpecialization,
  alloysDiscovered: boolean,
  biome?: Biome,
  samples = 0,
): PlanetStorage {
  // A damaged extractor keeps half its output so repairs remain affordable.
  const mine = buildings.find(b => b.id === "extractor");
  const extractor = (mine?.level ?? 0) * (mine?.damaged ? 0.5 : 1);
  const miningMult = specialization === "mining" ? 1.5 : 1;
  const energyMult = specialization === "energy" ? 1.5 : 1;
  const toolsMult = specialization === "industrial" ? 1.5 : 1;
  const factoryMult = 1 + buildingLevel(buildings, "factory") * 0.5;
  const rates = {
    minerals: Math.ceil(extractor * 4 * miningMult),
    energy:
      Math.ceil(buildingLevel(buildings, "generator") * 3 * energyMult) +
      Math.ceil(buildingLevel(buildings, "powerplant") * 5 * energyMult),
    alloys: alloysDiscovered ? Math.ceil(extractor * 1.5 * miningMult) : 0,
    tools: extractor > 0 ? Math.max(1, Math.ceil(extractor * 0.8 * factoryMult * toolsMult)) : 0,
  };
  if (!biome) return rates;
  const output = applyBiomeProduction(rates, biome);
  // Samples improve an active production chain without unlocking alloys or bypassing damage.
  if (output[biome.bonus] > 0) output[biome.bonus] += samples;
  return output;
}

/** Focus fire: drains one ship before the next. A resulting HP of 0 means destroyed. */
export function distributeDamage(hps: number[], damage: number): number[] {
  let remaining = Math.max(0, damage);
  return hps.map((hp) => {
    const dealt = Math.min(hp, remaining);
    remaining -= dealt;
    return hp - dealt;
  });
}

export function raidOutcome(input: {
  raiderPower: number;
  stationPower?: number;
  minefield: number;
  flak: number;
  satellite?: number;
  shield: number;
  defenders: number;
  /** Multiplier from the ruler's bonus. */
  shipPowerFactor?: number;
}) {
  const effectivePower = Math.max(0, input.raiderPower - input.minefield * MINEFIELD_REDUCTION_PER_LEVEL);
  const defensePower =
    (input.stationPower ?? 0) +
    input.defenders * COMBAT_SHIP_POWER * (input.shipPowerFactor ?? 1) +
    input.flak * FLAK_POWER_PER_LEVEL +
    (input.satellite ?? 0) * SATELLITE_POWER_PER_LEVEL;
  const repelled = defensePower >= effectivePower;
  const damage = repelled
    ? 0
    : Math.max(0, effectivePower - defensePower - input.shield * SHIELD_ABSORB_PER_LEVEL);
  return { effectivePower, repelled, damage };
}

export function sackStorage(storage: PlanetStorage) {
  for (const resource of ["minerals", "energy", "alloys", "tools"] as const) {
    storage[resource] = Math.floor(storage[resource] * (1 - SACK_LOSS_RATIO));
  }
}

export function missionCooldownRemaining(readyAt: number, now: number): number {
  return Math.max(0, readyAt - now);
}

export function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(totalSec / 60)}:${(totalSec % 60).toString().padStart(2, "0")}`;
}

/** What the next level of a building brings, in the player's words. */
export function buildingEffect(
  buildings: PlanetBuilding[],
  id: string,
  specialization: PlanetSpecialization,
  alloysDiscovered: boolean,
  ticksPerMinute: number,
  biome?: Biome,
  samples = 0,
): string {
  switch (id) {
    case "habitat":
      return "+2 citoyens maximum";
    case "farm":
      return "+1 citoyen maximum";
    case "warehouse":
      return "+200 de stockage";
    case "flak":
      return `+${FLAK_POWER_PER_LEVEL} de tir contre les raids`;
    case "satellite":
      return `+${SATELLITE_POWER_PER_LEVEL} de tir contre les raids`;
    case "shield":
      return `+${SHIELD_ABSORB_PER_LEVEL} de dégâts absorbés`;
    case "minefield":
      return `+${MINEFIELD_REDUCTION_PER_LEVEL} de dégâts évités`;
    case "missileBattery":
      return `+${MISSILE_DAMAGE_PER_LEVEL} en appui d’un assaut de flotte`;
  }
  const upgraded = buildings.map((b) => (b.id === id ? { ...b, level: b.level + 1 } : b));
  const before = computeProduction(buildings, specialization, alloysDiscovered, biome, samples);
  const after = computeProduction(upgraded, specialization, alloysDiscovered, biome, samples);
  const names = { minerals: "minerais", energy: "énergie", tools: "outils", alloys: "alliages" } as const;
  const gains = (["minerals", "energy", "alloys", "tools"] as const)
    .filter((r) => after[r] > before[r])
    .map((r) => `+${Math.round((after[r] - before[r]) * ticksPerMinute)} ${names[r]}`);
  // The factory only multiplies the extractor's tools, so it does nothing on its own.
  return gains.length ? `${gains.join(", ")} /min` : "Sans effet sans extracteur";
}

// What an invasion breaks and what mending it costs. Pure, so `node --test` can load it.
import type { PlanetBuilding } from "./types";

/** Only buildings whose effect is read from their level can be knocked out. */
const BREAKABLE = ["extractor", "generator", "powerplant", "factory", "farm", "shield", "flak", "minefield", "missileBattery", "satellite"];
const REPAIR_COST_RATIO = 0.5;
export const MINERALS_PER_INTEGRITY = 2;

/** Knocks out up to `count` working buildings, picked at random, and returns them. */
export function damageBuildings(buildings: PlanetBuilding[], count: number, random: () => number = Math.random): PlanetBuilding[] {
  const targets = buildings.filter((b) => BREAKABLE.includes(b.id) && b.level > 0 && !b.damaged && !(b.repairGrace && b.repairGrace > 0));
  const hit: PlanetBuilding[] = [];
  while (hit.length < count && targets.length > 0) {
    const [building] = targets.splice(Math.floor(random() * targets.length), 1);
    building.damaged = true;
    hit.push(building);
  }
  return hit;
}

/** Half of what the current level cost to build, in minerals. */
export function repairCost(b: PlanetBuilding): number {
  return Math.round(b.baseCost * Math.pow(b.costGrowth, Math.max(0, b.level - 1)) * REPAIR_COST_RATIO);
}

export const integrityRepairCost = (missing: number) => Math.ceil(Math.max(0, missing) * MINERALS_PER_INTEGRITY);

export function totalRepairCost(buildings: PlanetBuilding[], missingIntegrity: number): number {
  return buildings.filter((b) => b.damaged).reduce((sum, b) => sum + repairCost(b), integrityRepairCost(missingIntegrity));
}

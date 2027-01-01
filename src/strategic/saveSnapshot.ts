import type {
  AiBase, AiRaider, CargoShip, ColonistShip, CombatShip, DevelopTarget, ProductionItem,
  RadarShip, SaveData, SavedShip, SolarBody, SupportShip,
} from "./types";

type Progress = Pick<SaveData,
  | "expansion" | "frontiers" | "profile" | "diplomacy" | "commanderXp" | "chapter" | "playMs" | "stealthLevel" | "currentEraIndex"
  | "alloysDiscovered" | "pins" | "debris" | "surveyedSites" | "fleetOrders" | "exploration" | "discovered" | "homeIntegrity" | "stats" | "journal"
  | "missionReadyAt" | "incursion" | "objectiveIndex" | "empire"
>;

interface WorldState {
  solarSystem: SolarBody[];
  homeTarget: DevelopTarget;
  decorativePlanets: { index: number; colonized: boolean; name: string; developTarget: DevelopTarget }[];
  resourceNodeClaims: ReadonlyMap<number, { isOwned(): boolean; getRemaining(): number }>;
  fleet: {
    colonistShips: ColonistShip[];
    cargoShips: CargoShip[];
    combatShips: CombatShip[];
    radarShips: RadarShip[];
    supportShips: SupportShip[];
  };
  enemy: { raiders: AiRaider[]; bases: AiBase[]; reinforced(): boolean };
  productionQueue: ProductionItem[];
}

function savedShip(ship: ColonistShip): SavedShip {
  const { x, z } = ship.mapPosition;
  return ship.target ? { x, z, tx: ship.target.x, tz: ship.target.z } : { x, z };
}

/** Strip scene references and runtime identifiers before writing a version 1 save. */
export function collectSaveData(progress: Progress, world: WorldState): SaveData {
  const { solarSystem, homeTarget, decorativePlanets, resourceNodeClaims, fleet, enemy, productionQueue } = world;
  const { colonistShips, cargoShips, combatShips, radarShips, supportShips = [] } = fleet;
  return {
    ...progress,
    version: 1,
    discovered: progress.discovered.slice(),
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
      graceMs: p.developTarget.graceMs,
      samples: p.developTarget.samples,
    })),
    mineables: Array.from(resourceNodeClaims.entries()).map(([index, entry]) => ({
      index,
      owned: entry.isOwned(),
      remaining: entry.getRemaining(),
    })),
    colonistShips: colonistShips.map(savedShip),
    cargoShips: cargoShips.map((s) => ({
      ...savedShip(s),
      job: s.job ? { ...s.job, from: s.job.from.key, to: s.job.to.key } : undefined,
    })),
    combatShips: combatShips.map((s) => ({ ...savedShip(s), hp: s.hp, titan:s.titan, escort:s.escort, outfit:s.outfit,modules:s.modules,squad:s.squad,callsign: s.callsign, veterancy: s.veterancy, specialty: s.specialty, flagship: s.flagship, ...(s.frigate ? { frigate: true } : {}), ...(s.carrier ? { carrier: true } : {}), queue: s.queue.map(({ x, z }) => ({ x, z })) })),
    supportShips: supportShips.map((s) => ({ ...savedShip(s), role: s.role, ...(s.charges !== undefined ? { charges: s.charges } : {}), queue: s.queue.map(({ x, z }) => ({ x, z })) })),
    radarShips: radarShips.map((s) => ({ ...savedShip(s), queue: s.queue.map(({ x, z }) => ({ x, z })) })),
    raiders: enemy.raiders.map((r) => ({
      x: r.mapPosition.x,
      z: r.mapPosition.z,
      power: r.power,
      stun:r.stun,invasion:r.invasion,warned: r.warned,
      target: r.targetPlanet.key,
    })),
    aiBases: enemy.bases.map(({ planetIndex, alive, power, assaults, raidCooldownMs, intelUntil, alertUntil }) =>
      ({ planetIndex, alive, power, assaults, raidCooldownMs, intelUntil, alertUntil })),
    reinforcementSpawned: enemy.reinforced(),
    productionQueue: productionQueue.map(({ order, label, totalMs, remainingMs }) => ({ order, label, totalMs, remainingMs })),
  };
}

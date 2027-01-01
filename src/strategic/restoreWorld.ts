import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { COMBAT_SHIP_MAX_HP, reconcileBuildings } from "./config.ts";
import type { createEnemy } from "./enemy";
import type { createFleet } from "./fleet";
import { isSupportRole, maxHpOf } from "./fleetRules.ts";
import type { ColonistShip, DevelopTarget, SaveData, SavedShip } from "./types";

interface Planet {
  index: number;
  name: string;
  nameLabel: { text: string };
  developTarget: DevelopTarget;
}

interface RestoreWorld<P extends Planet> {
  homeTarget: DevelopTarget;
  decorativePlanets: P[];
  resourceNodeClaims: ReadonlyMap<number, { claim(): void; setRemaining(value: number): void }>;
  allDevelopTargets: DevelopTarget[];
  townCenterPos: Vector3;
  fleet: Pick<ReturnType<typeof createFleet>, "spawnColonistShip" | "spawnCargoShip" | "spawnCombatShip" | "spawnRadarShip" | "spawnSupportShip">;
  enemy: Pick<ReturnType<typeof createEnemy>, "baseByIndex" | "destroyBase" | "createRaider">;
  markPlanetColonized(planet: P): void;
  revealBody(index: number): void;
  placeMarker(ship: ColonistShip): void;
  setHomeIntegrity(value: number): void;
}

/** Puts a restored ship back where it was, still heading where it was going. */
function placeShip(ship: ColonistShip, saved: SavedShip) {
  ship.mapPosition.set(saved.x, 0, saved.z);
  if (saved.tx !== undefined && saved.tz !== undefined) ship.target = new Vector3(saved.tx, 0, saved.tz);
}

/** Restore colonies before ships so cargo routes and raids can resolve their destinations. */
export function applySavedState<P extends Planet>(savedData: SaveData, world: RestoreWorld<P>) {
  const {
    homeTarget, decorativePlanets, resourceNodeClaims, allDevelopTargets, townCenterPos,
    fleet, enemy, markPlanetColonized, revealBody, placeMarker,
  } = world;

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
      planet.developTarget.graceMs = p.graceMs ?? 0;
      planet.developTarget.samples = p.samples ?? 0;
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
    const ship = fleet.spawnColonistShip();
    placeShip(ship, s);
    placeMarker(ship);
  });
  (savedData.cargoShips ?? []).forEach((s) => {
    const ship = fleet.spawnCargoShip(townCenterPos);
    placeShip(ship, s);
    const from = allDevelopTargets.find((t) => t.key === s.job?.from);
    const to = allDevelopTargets.find((t) => t.key === s.job?.to);
    if (s.job && from && to) ship.job = { ...s.job, from, to };
    placeMarker(ship);
  });
  (savedData.combatShips ?? []).forEach((s) => {
    const ship = fleet.spawnCombatShip(townCenterPos, s.frigate === true, s.carrier === true);
    placeShip(ship, s);
    ship.queue = (s.queue ?? []).map(({ x, z }) => new Vector3(x, 0, z));
    ship.titan=s.titan;ship.escort=s.escort;ship.squad=s.squad;ship.modules=s.modules;ship.outfit=s.outfit && s.outfit<=81?s.outfit:undefined;
    ship.callsign = s.callsign?.slice(0, 22);
    ship.veterancy = s.veterancy ?? 0;
    ship.specialty = s.specialty ?? 0;
    ship.flagship = s.flagship;
    ship.hp = s.hp ?? maxHpOf(ship, COMBAT_SHIP_MAX_HP);
    placeMarker(ship);
  });
  (savedData.supportShips ?? []).forEach((s) => {
    if (!isSupportRole(s.role)) return;
    const ship = fleet.spawnSupportShip(s.role, townCenterPos);
    if (typeof s.charges === "number") ship.charges = s.charges;
    placeShip(ship, s);
    ship.queue = (s.queue ?? []).map(({ x, z }) => new Vector3(x, 0, z));
    placeMarker(ship);
  });
  (savedData.radarShips ?? []).forEach((s) => {
    const ship = fleet.spawnRadarShip(townCenterPos);
    placeShip(ship, s);
    ship.queue = (s.queue ?? []).map(({ x, z }) => new Vector3(x, 0, z));
    placeMarker(ship);
  });

  (savedData.aiBases ?? []).forEach((saved) => {
    const base = enemy.baseByIndex.get(saved.planetIndex);
    if (!base) return;
    base.power = saved.power;
    base.assaults = saved.assaults ?? 0;
    base.raidCooldownMs = saved.raidCooldownMs ?? base.raidCooldownMs;
    base.intelUntil = saved.intelUntil;
    base.alertUntil = saved.alertUntil;
    if (!saved.alive) enemy.destroyBase(base, true);
  });
  if (savedData.homeIntegrity != null) world.setHomeIntegrity(savedData.homeIntegrity);
  for (const r of savedData.raiders ?? []) {
    const target = allDevelopTargets.find((t) => t.key === r.target) ?? homeTarget;
    const restoredRaid=enemy.createRaider(new Vector3(r.x, 0, r.z), target, r.power, r.warned, r.invasion);
    if(restoredRaid && r.stun)restoredRaid.stun=Math.max(0,Math.min(15,r.stun));
  }
}

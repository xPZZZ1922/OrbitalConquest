import type { Container } from "@babylonjs/gui/2D/controls/container";
import type { Control } from "@babylonjs/gui/2D/controls/control";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import {
  ARRIVE_EPSILON,
  CARGO_ICON,
  CARGO_SPEED,
  COLONIST_ICON,
  COLONIST_SPEED,
  COLONIZE_RANGE,
  COMBAT_ICON,
  COMBAT_SHIP_MAX_HP,
  COMBAT_SPEED,
  RADAR_ICON,
  RADAR_SPEED,
} from "./config";
import { depositTo, distributeDamage } from "./rules";
import { createShipMarker, placeMarker } from "./shipMarkers";
import type { CargoShip, ColonistShip, CombatShip, DevelopTarget, PlanetStorage, RadarShip } from "./types";

interface FleetContext {
  mapRoot: Container;
  zoomIndependentControls: Control[];
  refreshZoom: () => void;
  isShiftDown: () => boolean;
  homePos: () => Vector3;
  notify: (message: string) => void;
  /** A cargo run has moved resources in or out of a planet. */
  onStockChanged: () => void;
}

/** Moves `pos` towards `target`; true once there. */
function advance(pos: Vector3, target: Vector3, speed: number, dt: number): boolean {
  const toTarget = target.subtract(pos);
  toTarget.y = 0;
  const distance = toTarget.length();
  if (distance <= ARRIVE_EPSILON) {
    pos.x = target.x;
    pos.z = target.z;
    return true;
  }
  pos.addInPlace(toTarget.scale(Math.min(speed * dt, distance) / distance));
  return false;
}

function spawnPointNear(origin: Vector3): Vector3 {
  const angle = Math.random() * Math.PI * 2;
  const r = 2 + Math.random() * 1.3;
  return new Vector3(origin.x + Math.cos(angle) * r, 0, origin.z + Math.sin(angle) * r);
}

function highlight(ship: ColonistShip, selected: boolean) {
  ship.ring.isVisible = selected;
  ship.image.scaleX = ship.image.scaleY = selected ? 1.25 : 1;
}

/** The player's ships: creation, selection, orders, movement and cargo runs. */
export function createFleet(context: FleetContext) {
  const colonistShips: ColonistShip[] = [];
  const cargoShips: CargoShip[] = [];
  const combatShips: CombatShip[] = [];
  const radarShips: RadarShip[] = [];
  /** Single selections; combats and radars can be selected in groups. */
  const selection: { colonist: ColonistShip | null; cargo: CargoShip | null } = { colonist: null, cargo: null };
  const selectedCombats = new Set<CombatShip>();
  const selectedRadars = new Set<RadarShip>();
  let counter = 0;

  function createShip(name: string, icon: string, color: string, origin: Vector3) {
    const { ring, image } = createShipMarker(context.mapRoot, `${name}-${counter++}`, icon, color, 30);
    context.zoomIndependentControls.push(ring, image);
    context.refreshZoom();
    return { ring, image, mapPosition: spawnPointNear(origin), target: null };
  }

  function removeMarker(ship: ColonistShip) {
    for (const control of [ship.image, ship.ring]) {
      const index = context.zoomIndependentControls.indexOf(control);
      if (index !== -1) context.zoomIndependentControls.splice(index, 1);
      control.dispose();
    }
  }

  // ---- Selection and orders ----
  function setColonistSelected(ship: ColonistShip, selected: boolean) {
    highlight(ship, selected);
  }

  function selectColonist(ship: ColonistShip) {
    if (selection.colonist && selection.colonist !== ship) highlight(selection.colonist, false);
    selection.colonist = ship;
    highlight(ship, true);
  }

  function clearColonist() {
    if (selection.colonist) highlight(selection.colonist, false);
    selection.colonist = null;
  }

  function selectCargo(ship: CargoShip) {
    if (selection.cargo && selection.cargo !== ship) highlight(selection.cargo, false);
    selection.cargo = ship;
    highlight(ship, true);
  }

  /** Plain click replaces the group; shift-click adds or removes one. */
  function toggleInGroup<T extends ColonistShip>(group: Set<T>, ship: T) {
    if (!context.isShiftDown()) {
      group.forEach((s) => highlight(s, false));
      group.clear();
    } else if (group.has(ship)) {
      group.delete(ship);
      highlight(ship, false);
      return;
    }
    group.add(ship);
    highlight(ship, true);
  }

  function selectAll<T extends ColonistShip>(group: Set<T>, ships: T[]) {
    for (const ship of ships) {
      group.add(ship);
      highlight(ship, true);
    }
  }

  function clearGroup<T extends ColonistShip>(group: Set<T>) {
    group.forEach((s) => highlight(s, false));
    group.clear();
  }

  /** Shift-click queues the destination as a rally waypoint instead of replacing the order. */
  function orderGroup(group: Set<CombatShip> | Set<RadarShip>, destination: Vector3, append: boolean) {
    group.forEach((ship) => {
      if (append && ship.target) {
        ship.queue.push(destination.clone());
      } else {
        ship.target = destination.clone();
        ship.queue = [];
      }
    });
  }

  // ---- Creation ----
  function spawnColonistShip(origin: Vector3 = context.homePos()): ColonistShip {
    const ship: ColonistShip = createShip("colonist", COLONIST_ICON, "#4a90e2", origin);
    ship.image.onPointerClickObservable.add(() => selectColonist(ship));
    placeMarker(ship);
    colonistShips.push(ship);
    return ship;
  }

  function spawnCargoShip(origin: Vector3): CargoShip {
    const ship: CargoShip = { ...createShip("cargo", CARGO_ICON, "#e2b24a", origin), job: null };
    ship.image.onPointerClickObservable.add(() => selectCargo(ship));
    placeMarker(ship);
    cargoShips.push(ship);
    return ship;
  }

  function spawnCombatShip(origin: Vector3): CombatShip {
    const ship: CombatShip = { ...createShip("combat", COMBAT_ICON, "#e24a4a", origin), hp: COMBAT_SHIP_MAX_HP, queue: [] };
    ship.image.onPointerClickObservable.add(() => toggleInGroup(selectedCombats, ship));
    placeMarker(ship);
    combatShips.push(ship);
    return ship;
  }

  function spawnRadarShip(origin: Vector3): RadarShip {
    const ship: RadarShip = { ...createShip("radar", RADAR_ICON, "#4ae2d0", origin), queue: [] };
    ship.image.onPointerClickObservable.add(() => toggleInGroup(selectedRadars, ship));
    placeMarker(ship);
    radarShips.push(ship);
    return ship;
  }

  // ---- Damage ----
  /** Returns how many ships were destroyed. */
  function applyDamageToFleet(ships: CombatShip[], totalDamage: number): number {
    const fleet = ships.slice();
    const after = distributeDamage(fleet.map((ship) => ship.hp), totalDamage);
    let destroyed = 0;
    fleet.forEach((ship, i) => {
      ship.hp = after[i];
      const index = combatShips.indexOf(ship);
      if (ship.hp > 0 || index === -1) return;
      combatShips.splice(index, 1);
      selectedCombats.delete(ship);
      removeMarker(ship);
      destroyed++;
    });
    return destroyed;
  }

  // ---- Cargo runs ----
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
    context.onStockChanged();
  }

  function completeCargoDropoff(ship: CargoShip) {
    const job = ship.job;
    if (!job) return;
    depositTo(job.to.storage, job.resource, job.carrying, job.to.capacity);
    ship.job = null;
    context.onStockChanged();
  }

  /** Sends the nearest idle cargo ship to haul `resource` from `from` to `to`. */
  function dispatchCargoShip(from: DevelopTarget, to: DevelopTarget, resource: keyof PlanetStorage, amount: number) {
    const distanceTo = (s: CargoShip) => Vector3.Distance(s.mapPosition, from.mapPosition);
    const [ship] = cargoShips.filter((s) => s.job === null && s.target === null).sort((a, b) => distanceTo(a) - distanceTo(b));
    if (!ship) {
      context.notify("Aucun cargo libre : construisez-en un au chantier spatial.");
      return;
    }
    ship.job = { from, to, resource, amount, carrying: 0, phase: "toPickup" };
    if (distanceTo(ship) <= ARRIVE_EPSILON) beginCargoPickup(ship);
    else ship.target = from.mapPosition.clone();
  }

  // ---- Movement ----
  function move(dt: number) {
    for (const ship of colonistShips) {
      if (!ship.target) continue;
      if (advance(ship.mapPosition, ship.target, COLONIST_SPEED, dt)) ship.target = null;
      placeMarker(ship);
    }
    for (const ship of cargoShips) {
      if (!ship.target) continue;
      const arrived = advance(ship.mapPosition, ship.target, CARGO_SPEED, dt);
      if (arrived) ship.target = null;
      placeMarker(ship);
      if (arrived && ship.job) {
        if (ship.job.phase === "toPickup") beginCargoPickup(ship);
        else completeCargoDropoff(ship);
      }
    }
    for (const [ships, speed] of [[combatShips, COMBAT_SPEED], [radarShips, RADAR_SPEED]] as const) {
      for (const ship of ships) {
        if (!ship.target) continue;
        if (advance(ship.mapPosition, ship.target, speed, dt)) ship.target = ship.queue.shift() ?? null;
        placeMarker(ship);
      }
    }
  }

  return {
    colonistShips,
    cargoShips,
    combatShips,
    radarShips,
    selection,
    selectedCombats,
    selectedRadars,
    spawnColonistShip,
    spawnCargoShip,
    spawnCombatShip,
    spawnRadarShip,
    setColonistSelected,
    clearColonist,
    clearCombats: () => clearGroup(selectedCombats),
    clearRadars: () => clearGroup(selectedRadars),
    selectAllCombats: () => selectAll(selectedCombats, combatShips),
    selectAllRadars: () => selectAll(selectedRadars, radarShips),
    orderColonistTo(ship: ColonistShip, destination: Vector3) {
      ship.target = destination.clone();
    },
    orderCombatTo: (destination: Vector3, append = false) => orderGroup(selectedCombats, destination, append),
    orderRadarTo: (destination: Vector3, append = false) => orderGroup(selectedRadars, destination, append),
    isColonistShipAt: (pos: Vector3) => colonistShips.some((s) => Vector3.Distance(s.mapPosition, pos) <= COLONIZE_RANGE),
    applyDamageToFleet,
    dispatchCargoShip,
    move,
  };
}

export type Fleet = ReturnType<typeof createFleet>;

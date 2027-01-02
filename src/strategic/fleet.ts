import {armorFactor} from "./expansion";
import type { Container } from "@babylonjs/gui/2D/controls/container";
import type { Control } from "@babylonjs/gui/2D/controls/control";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import {
  ARRIVE_EPSILON,
  CARGO_SPEED,
  COLONIST_SPEED,
  COLONIZE_RANGE,
  COMBAT_SHIP_MAX_HP,
  COMBAT_SPEED,
  DRILL_SPEED,
  FRIGATE_SPEED,
  RADAR_SCAN_RANGE,
  RADAR_SPEED,
  REPAIR_SPEED,
  SABOTEUR_SPEED,
  SCOUT_SPEED,
  TROOP_SPEED,
  INTERCEPTOR_SPEED,
  CARRIER_SPEED,
  JAMMER_SPEED,
  DIPLOMAT_SPEED,
  MINELAYER_SPEED,
  BUILDER_SPEED,
  SHIP_DEFS,
} from "./config";
import type { createExploration } from "./exploration";
import { combatKind, fightingWeight, maxHpOf, MINE_CHARGES, SCOUT_SCAN_RANGE, type SupportRole } from "./fleetRules";
import { canStrikeBase, formationPositions, isFormation, isStance, type Formation, type Stance } from "./fleetTactics";
import { COMBAT_SHIP_POWER, depositTo, distributeDamage } from "./rules";
import type { Hull } from "./shipArt";
import { createVesselMarker, placeMarker } from "./shipMarkers";
import type { AiRaider, CargoShip, ColonistShip, CombatShip, DevelopTarget, PlanetStorage, RadarShip, ShipKind, SupportShip } from "./types";

interface FleetContext {
  shipBonus:(ship:CombatShip)=>number;
  mapRoot: Container;
  zoomIndependentControls: Control[];
  refreshZoom: () => void;
  isShiftDown: () => boolean;
  homePos: () => Vector3;
  notify: (message: string) => void;
  /** A cargo run has moved resources in or out of a planet. */
  onStockChanged: () => void;
  exploration?: () => ReturnType<typeof createExploration>;
  threats?: () => readonly AiRaider[];
  speedFactor?: () => number;
  weaponFactor?: () => number;
  shieldFactor?: () => number;
  surveyCenter?: () => Vector3;
}

type FleetShip = CombatShip | RadarShip | SupportShip;
type ShipTactics = {
  stance: Stance;
  anchor?: Vector3;
  attackIndex?: number;
  patrol: Vector3[];
  patrolIndex: number;
  explore: boolean;
  area?: Vector3;
};
const FORMATION_KEY = "orbitalConquest.fleetFormation";
const AGGRO_RANGE = 14;

function deserializePoint(value: unknown) {
  if (!value || typeof value !== "object" || !("x" in value) || !("z" in value)) return undefined;
  if (typeof value.x !== "number" || typeof value.z !== "number" || !Number.isFinite(value.x) || !Number.isFinite(value.z)) return undefined;
  return new Vector3(value.x, 0, value.z);
}

const serializePoint = ({ x, z }: Vector3) => ({ x, z });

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
  ship.image.scaleX = ship.image.scaleY = ship.ring.scaleX * (selected ? 1.15 : 1);
}

/** The player's ships: creation, selection, orders, movement and cargo runs. */
const SUPPORT_SPEED: Record<SupportRole, number> = {
  repair: REPAIR_SPEED, drill: DRILL_SPEED, saboteur: SABOTEUR_SPEED, scout: SCOUT_SPEED, troop: TROOP_SPEED,
  interceptor: INTERCEPTOR_SPEED, jammer: JAMMER_SPEED, diplomat: DIPLOMAT_SPEED, minelayer: MINELAYER_SPEED, builder: BUILDER_SPEED,
};

export function createFleet(context: FleetContext) {
  const colonistShips: ColonistShip[] = [];
  const cargoShips: CargoShip[] = [];
  const combatShips: CombatShip[] = [];
  const radarShips: RadarShip[] = [];
  const supportShips: SupportShip[] = [];
  /** Single selections; combats and radars can be selected in groups. */
  const selection: { colonist: ColonistShip | null; cargo: CargoShip | null } = { colonist: null, cargo: null };
  const selectedColonists = new Set<ColonistShip>();
  const selectedCargos = new Set<CargoShip>();
  const selectedCombats = new Set<CombatShip>();
  const selectedRadars = new Set<RadarShip>();
  const selectedSupports = new Set<SupportShip>();
  const groups = new Map<number, Set<ColonistShip>>();
  const tactics = new WeakMap<FleetShip, ShipTactics>();
  const animatedShips = new WeakSet<ColonistShip>();
  const savedFormation = localStorage.getItem(FORMATION_KEY);
  let formation: Formation = isFormation(savedFormation) ? savedFormation : "loose";
  let explorationTimer = 0;
  let counter = 0;

  function shipTactics(ship: FleetShip) {
    let state = tactics.get(ship);
    if (!state) {
      state = { stance: "defensive", patrol: [], patrolIndex: 0, explore: false };
      tactics.set(ship, state);
    }
    return state;
  }

  const selectedFleet = () => [...selectedCombats, ...selectedRadars, ...selectedSupports];
  const fleetShips = () => [...combatShips, ...radarShips, ...supportShips];
  const allShips = () => [...colonistShips, ...cargoShips, ...fleetShips()];

  function createShip(name: Exclude<Hull, "raider">, origin: Vector3) {
    const { ring, image } = createVesselMarker(context.mapRoot, `${name}-${counter++}`, name);
    context.zoomIndependentControls.push(ring, image);
    context.refreshZoom();
    return { ring, image, mapPosition: spawnPointNear(origin), target: null };
  }

  function removeMarker(ship: ColonistShip) {
    for (const group of groups.values()) group.delete(ship);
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
    toggleInGroup(selectedColonists, ship);
    selection.colonist = selectedColonists.has(ship) ? ship : selectedColonists.values().next().value ?? null;
  }

  function clearColonist() {
    clearGroup(selectedColonists);
    selection.colonist = null;
  }

  function selectCargo(ship: CargoShip) {
    toggleInGroup(selectedCargos, ship);
    selection.cargo = selectedCargos.has(ship) ? ship : selectedCargos.values().next().value ?? null;
  }

  /** Plain click replaces the group; shift-click adds or removes one. */
  function toggleInGroup<T extends ColonistShip>(group: Set<T>, ship: T) {
    if (!context.isShiftDown()) {
      clearSelection();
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

  function clearSelection() {
    clearColonist();
    clearGroup(selectedCargos);
    selection.cargo = null;
    clearGroup(selectedCombats);
    clearGroup(selectedRadars);
    clearGroup(selectedSupports);
  }

  function selectShips(matches: ReadonlySet<ColonistShip>, append: boolean) {
    if (!append) clearSelection();
    selectAll(selectedCombats, combatShips.filter((ship) => matches.has(ship)));
    selectAll(selectedRadars, radarShips.filter((ship) => matches.has(ship)));
    selectAll(selectedSupports, supportShips.filter((ship) => matches.has(ship)));
    selectAll(selectedColonists, colonistShips.filter((ship) => matches.has(ship)));
    selectAll(selectedCargos, cargoShips.filter((ship) => matches.has(ship)));
    selection.colonist = selectedColonists.values().next().value ?? null;
    selection.cargo = selectedCargos.values().next().value ?? null;
  }

  function selectedShips() {
    return [...selectedColonists, ...selectedCargos, ...selectedSupports, ...selectedRadars, ...selectedCombats];
  }

  /** Shift-click queues the destination as a rally waypoint instead of replacing the order. */
  function orderGroup(ships: ColonistShip[], destination: Vector3, append: boolean, converge = false) {
    if (!ships.length) return;
    const origin = ships.reduce((sum, ship) => sum.addInPlace(ship.mapPosition), Vector3.Zero()).scaleInPlace(1 / ships.length);
    // Keep transports at the exact rendezvous so they can still colonize.
    const slots = formationPositions(converge ? "loose" : formation, origin, destination, ships.length);
    ships.forEach((entry, index) => {
      const point = new Vector3(slots[index].x, 0, slots[index].z);
      if (!("queue" in entry)) {
        entry.target = destination.clone();
        return;
      }
      const ship = entry as FleetShip;
      if("hp" in ship)delete ship.escort;
      const state = shipTactics(ship);
      state.explore = false;
      state.attackIndex = undefined;
      state.anchor = point;
      if (state.stance === "patrol") {
        if (!append || !state.patrol.length) {
          state.patrol = [ship.mapPosition.clone(), point];
          state.patrolIndex = 1;
          ship.target = point;
          ship.queue = [];
        } else {
          state.patrol.push(point);
        }
        return;
      }
      if (append && ship.target) {
        ship.queue.push(point);
      } else {
        ship.target = point;
        ship.queue = [];
      }
    });
  }

  function setStance(stance: Stance) {
    for (const ship of selectedFleet()) {
      const state = shipTactics(ship);
      if (stance === state.stance && stance !== "hold") continue;
      state.attackIndex = undefined;
      state.stance = stance;
      state.anchor = (ship.queue.at(-1) ?? ship.target ?? ship.mapPosition).clone();
      if (stance === "hold") {
        state.anchor = ship.mapPosition.clone();
        ship.target = null;
        ship.queue = [];
        state.explore = false;
      }
      state.patrol = [];
      state.patrolIndex = 0;
      if (stance === "patrol") {
        state.explore = false;
        if (ship.target) {
          state.patrol = [ship.mapPosition.clone(), ship.target, ...ship.queue];
          state.patrolIndex = 1;
          ship.queue = [];
        }
      }
    }
  }

  // ---- Creation ----
  function spawnColonistShip(origin: Vector3 = context.homePos()): ColonistShip {
    const ship: ColonistShip = createShip("colonist", origin);
    ship.image.onPointerClickObservable.add(() => selectColonist(ship));
    placeMarker(ship);
    colonistShips.push(ship);
    return ship;
  }

  function spawnCargoShip(origin: Vector3): CargoShip {
    const ship: CargoShip = { ...createShip("cargo", origin), job: null };
    ship.image.onPointerClickObservable.add(() => selectCargo(ship));
    placeMarker(ship);
    cargoShips.push(ship);
    return ship;
  }

  function spawnCombatShip(origin: Vector3, frigate = false, carrier = false): CombatShip {
    const ship: CombatShip = {
      ...createShip(carrier ? "carrier" : frigate ? "frigate" : "combat", origin),
      hp: maxHpOf({ frigate, carrier }, COMBAT_SHIP_MAX_HP),
      queue: [],
    };
    if (carrier) ship.carrier = true;
    else if (frigate) ship.frigate = true;
    ship.image.onPointerClickObservable.add(() => toggleInGroup(selectedCombats, ship));
    placeMarker(ship);
    combatShips.push(ship);
    return ship;
  }

  function spawnRadarShip(origin: Vector3): RadarShip {
    const ship: RadarShip = { ...createShip("radar", origin), queue: [] };
    ship.image.onPointerClickObservable.add(() => toggleInGroup(selectedRadars, ship));
    placeMarker(ship);
    radarShips.push(ship);
    return ship;
  }

  function spawnSupportShip(role: SupportRole, origin: Vector3): SupportShip {
    const ship: SupportShip = { ...createShip(role, origin), role, queue: [] };
    if (role === "minelayer") ship.charges = MINE_CHARGES;
    ship.image.onPointerClickObservable.add(() => toggleInGroup(selectedSupports, ship));
    placeMarker(ship);
    supportShips.push(ship);
    return ship;
  }

  /** A saboteur is lost with the base it reaches. */
  function removeSupportShip(ship: SupportShip) {
    const index = supportShips.indexOf(ship);
    if (index === -1) return;
    supportShips.splice(index, 1);
    selectedSupports.delete(ship);
    removeMarker(ship);
  }

  // ---- Damage ----
  /** Returns how many ships were destroyed. */
  function applyDamageToFleet(ships: CombatShip[], totalDamage: number): number {
    const fleet = ships.slice();
    const after = distributeDamage(fleet.map((ship) => ship.hp), totalDamage);
    let destroyed = 0;
    fleet.forEach((ship, i) => {
      ship.hp = Math.max(0,ship.hp-(ship.hp-after[i])*armorFactor(ship)/(context.shieldFactor?.() ?? 1));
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
  function shipSpeed(ship: ColonistShip) {
    return baseSpeed(ship) * (context.speedFactor?.() ?? 1);
  }
  function baseSpeed(ship: ColonistShip) {
    if ("hp" in ship) {
      const combat = ship as CombatShip;
      return context.shipBonus(combat)*(combat.carrier ? CARRIER_SPEED : combat.frigate ? FRIGATE_SPEED : COMBAT_SPEED);
    }
    if ("role" in ship) return SUPPORT_SPEED[(ship as SupportShip).role];
    if ("queue" in ship) return RADAR_SPEED;
    return "job" in ship ? CARGO_SPEED : COLONIST_SPEED;
  }

  function shipKind(ship: ColonistShip): ShipKind {
    if ("hp" in ship) return combatKind(ship as CombatShip);
    if ("role" in ship) return (ship as SupportShip).role;
    if ("queue" in ship) return "radar";
    return "job" in ship ? "cargo" : "transport";
  }

  const scoutsSelected = () => [...[...selectedSupports].filter((ship) => ship.role === "scout"), ...selectedRadars];

  function toggleExploration() { setExploration(); }
  function setExploration(area?:Vector3) {
    const scouts = scoutsSelected();
    const enabled = !!area || scouts.some((ship) => !shipTactics(ship).explore);
    for (const ship of scouts) {
      const state = shipTactics(ship);
      state.explore = enabled;
      state.area = area;
      state.patrol = [];
      if (state.stance === "hold" || state.stance === "patrol") state.stance = "defensive";
      ship.target = null;
      ship.queue = [];
    }
    explorationTimer = 0;
  }

  function assignExploration(dt: number) {
    explorationTimer -= dt;
    if (explorationTimer > 0) return;
    explorationTimer = 0.5;
    const survey = context.exploration?.();
    if (!survey) return;
    const scouts = [...supportShips.filter((ship) => ship.role === "scout"), ...radarShips].filter((ship) => tactics.get(ship)?.explore);
    const reserved = scouts.flatMap((ship) => ship.target ? [ship.target] : []);
    let finished = false;
    for (const ship of scouts) {
      if (ship.target) continue;
      const area = tactics.get(ship)?.area;
      const range = "role" in ship ? SCOUT_SCAN_RANGE : RADAR_SCAN_RANGE;
      const point = survey.nearestUnknown(ship.mapPosition, range, reserved, area);
      if (point) {
        ship.target = new Vector3(point.x, 0, point.z);
        reserved.push(ship.target);
      } else if (!reserved.length || (area && !survey.nearestUnknown(ship.mapPosition, range, [], area))) {
        shipTactics(ship).explore = false;
        finished = true;
      }
    }
    if (finished) context.notify("Exploration automatique terminée.");
  }

  function updateCombatTactics(ship: CombatShip, threats: readonly AiRaider[]) {
    const state = tactics.get(ship);
    if (ship.escort!==undefined || !state?.anchor || state.attackIndex !== undefined || state.stance !== "aggressive" || ship.queue.length) return;
    let distance = AGGRO_RANGE;
    let closest: AiRaider | undefined;
    for (const threat of threats) {
      const toShip = Vector3.Distance(ship.mapPosition, threat.mapPosition);
      if (toShip < distance && Vector3.Distance(state.anchor, threat.mapPosition) <= AGGRO_RANGE) {
        closest = threat;
        distance = toShip;
      }
    }
    if (closest) ship.target = closest.mapPosition;
    else {
      if (Vector3.Distance(ship.mapPosition, state.anchor) > ARRIVE_EPSILON) ship.target = state.anchor;
      else ship.target = null;
    }
  }

  function move(dt: number) {
    assignExploration(dt);
    for (const ship of colonistShips) {
      if (!ship.target) {
        if (animatedShips.delete(ship)) placeMarker(ship);
        continue;
      }
      animatedShips.add(ship);
      if (advance(ship.mapPosition, ship.target, shipSpeed(ship), dt)) ship.target = null;
      placeMarker(ship);
    }
    for (const ship of cargoShips) {
      if (!ship.target) {
        if (animatedShips.delete(ship)) placeMarker(ship);
        continue;
      }
      animatedShips.add(ship);
      const arrived = advance(ship.mapPosition, ship.target, shipSpeed(ship), dt);
      if (arrived) ship.target = null;
      placeMarker(ship);
      if (arrived && ship.job) {
        if (ship.job.phase === "toPickup") beginCargoPickup(ship);
        else completeCargoDropoff(ship);
      }
    }
    const threats = context.threats?.() ?? [];
    for (const ship of combatShips) updateCombatTactics(ship, threats);
    for (const ship of fleetShips()) {
      if (!ship.target) {
        if (animatedShips.delete(ship)) placeMarker(ship);
        continue;
      }
      animatedShips.add(ship);
      if (advance(ship.mapPosition, ship.target, shipSpeed(ship), dt)) {
        const state = tactics.get(ship);
        if (state?.stance === "patrol" && state.patrol.length > 1) {
          state.patrolIndex = (state.patrolIndex + 1) % state.patrol.length;
          ship.target = state.patrol[state.patrolIndex];
        } else {
          ship.target = ship.queue.shift() ?? null;
        }
      }
      placeMarker(ship);
    }
  }

  function exportOrders() {
    const ships = allShips();
    return {
      tactics: fleetShips().map((ship) => {
        const state = tactics.get(ship);
        return state && {
          ...state,
          area: state.explore && state.area ? serializePoint(state.area) : undefined,
          anchor: state.anchor && serializePoint(state.anchor),
          patrol: state.patrol.map(serializePoint),
        };
      }),
      groups: Array.from(groups, ([digit, group]) => [digit, [...group].map((ship) => ships.indexOf(ship)).filter((index) => index >= 0)]),
    };
  }

  function restoreOrders(raw: unknown) {
    if (!raw || typeof raw !== "object") return;
    if ("tactics" in raw && Array.isArray(raw.tactics)) {
      const entries = raw.tactics as unknown[];
      fleetShips().forEach((ship, index) => {
        const entry = entries[index];
        if (!entry || typeof entry !== "object" || !("stance" in entry) || !isStance(entry.stance)) return;
        const state = shipTactics(ship);
        state.stance = entry.stance;
        if ("attackIndex" in entry && typeof entry.attackIndex === "number" && Number.isInteger(entry.attackIndex)) {
          state.attackIndex = entry.attackIndex;
        }
        state.area = "area" in entry ? deserializePoint(entry.area) : undefined;
        state.anchor = "anchor" in entry ? deserializePoint(entry.anchor) : undefined;
        state.explore = "explore" in entry && entry.explore === true && (radarShips.includes(ship as RadarShip) || ("role" in ship && ship.role === "scout"));
        if ("patrol" in entry && Array.isArray(entry.patrol)) {
          state.patrol = (entry.patrol as unknown[]).map(deserializePoint).filter((point) => point !== undefined);
        }
        if ("patrolIndex" in entry && Number.isInteger(entry.patrolIndex) && typeof entry.patrolIndex === "number" && entry.patrolIndex >= 0 && entry.patrolIndex < state.patrol.length) {
          state.patrolIndex = entry.patrolIndex;
        }
        if (state.stance === "patrol" && state.patrol.length > 1) ship.target = state.patrol[state.patrolIndex];
      });
    }
    if ("groups" in raw && Array.isArray(raw.groups)) {
      const ships = allShips();
      for (const entry of raw.groups as unknown[]) {
        if (!Array.isArray(entry) || !Number.isInteger(entry[0]) || entry[0] < 0 || entry[0] > 9 || !Array.isArray(entry[1])) continue;
        const members = (entry[1] as unknown[]).filter((index): index is number => typeof index === "number" && Number.isInteger(index) && index >= 0 && index < ships.length).map((index) => ships[index]);
        if (members.length) groups.set(entry[0], new Set(members));
      }
    }
  }

  return {
    colonistShips,
    cargoShips,
    combatShips,
    radarShips,
    supportShips,
    selection,
    selectedCombats,
    selectedRadars,
    selectedSupports,
    spawnColonistShip,
    spawnCargoShip,
    spawnCombatShip,
    spawnRadarShip,
    spawnSupportShip,
    removeSupportShip,
    setColonistSelected,
    clearColonist,
    clearSelection,
    allShips, selectShips, shipKind,
    selectRectangle(a: Vector3, b: Vector3, append = false) {
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const minZ = Math.min(a.z, b.z);
      const maxZ = Math.max(a.z, b.z);
      selectShips(new Set(allShips().filter(({ mapPosition }) =>
        mapPosition.x >= minX && mapPosition.x <= maxX && mapPosition.z >= minZ && mapPosition.z <= maxZ
      )), append);
    },
    handleGroupKey(event: KeyboardEvent) {
      const match = /^(?:Digit|Numpad)([0-9])$/.exec(event.code) ?? (!event.code && /^([0-9])$/.exec(event.key));
      if (!match || event.altKey || event.metaKey || event.shiftKey) return false;
      const digit = Number(match[1]);
      if (event.ctrlKey) {
        const ships = selectedShips();
        if (ships.length) groups.set(digit, new Set(ships));
      } else {
        const group = groups.get(digit);
        if (!group?.size) return false;
        selectShips(group, false);
      }
      return true;
    },
    clearCombats: () => clearGroup(selectedCombats),
    clearRadars: () => clearGroup(selectedRadars),
    clearSupports: () => clearGroup(selectedSupports),
    recallSquad: (id:number)=>selectShips(new Set(combatShips.filter(u=>u.squad===id)),false),
    selectAllCombats: () => selectAll(selectedCombats, combatShips),
    selectAllRadars: () => selectAll(selectedRadars, radarShips),
    selectAllSupports: () => selectAll(selectedSupports, supportShips),
    /** Replaces the selection with every ship of one kind. */
    selectKind(kind: string) {
      clearSelection();
      if (kind === "radar") selectAll(selectedRadars, radarShips);
      else if (kind === "combat" || kind === "frigate" || kind === "carrier") selectAll(selectedCombats, combatShips.filter((ship) => combatKind(ship) === kind));
      else selectAll(selectedSupports, supportShips.filter((ship) => ship.role === kind));
    },
    orderColonistTo(ship: ColonistShip, destination: Vector3) {
      ship.target = destination.clone();
    },
    orderCombatTo: (destination: Vector3, append = false) => orderGroup([...selectedCombats], destination, append),
    orderRadarTo: (destination: Vector3, append = false) => orderGroup([...selectedRadars], destination, append),
    orderSupportTo: (destination: Vector3, append = false) => orderGroup([...selectedSupports], destination, append),
    attackBase(destination: Vector3, append: boolean, planetIndex: number) {
      for (const ship of selectedCombats) {
        const state = shipTactics(ship);
        if (state.stance !== "aggressive") state.stance = "defensive";
        state.patrol = [];
      }
      // Slots wider than the contact radius would leave part of a formation unable to attack.
      orderGroup([...selectedCombats, ...selectedSupports, ...selectedRadars], destination, append, true);
      for (const ship of selectedCombats) shipTactics(ship).attackIndex = planetIndex;
    },
    attacking(ship: CombatShip, planetIndex: number) {
      return canStrikeBase(tactics.get(ship)?.attackIndex, planetIndex, !!ship.target, ship.queue.length);
    },
    clearAttack(planetIndex: number) {
      for (const ship of combatShips) {
        const state = tactics.get(ship);
        if (state?.attackIndex === planetIndex) state.attackIndex = undefined;
      }
    },
    orderSelectedTo(destination: Vector3, append = false) {
      orderGroup(selectedShips().filter((ship) => !("job" in ship) || !ship.job), destination, append);
    },
    setFormation(value: Formation) {
      formation = value;
      localStorage.setItem(FORMATION_KEY, value);
    },
    setStance,
    canDefend: (ship: CombatShip) => tactics.get(ship)?.stance !== "passive",
    canIntercept: (ship: CombatShip) => tactics.get(ship)?.stance === "aggressive",
    stopSelected() {
      setStance("hold");
      for (const ship of selectedColonists) ship.target = null;
      for (const ship of selectedCargos) {
        if (!ship.job) ship.target = null;
      }
    },
    toggleExploration,
    surveyArea:()=>setExploration(context.surveyCenter?.()),
    surveyDestination(ship:ColonistShip) {
      const state=tactics.get(ship as FleetShip);
      return state?.explore ? state.area : undefined;
    },
    commandState() {
      const ships = selectedFleet();
      const selection = selectedShips();
      const stances = new Set(ships.map((ship) => tactics.get(ship)?.stance ?? "defensive"));
      const scouts = scoutsSelected();
      const combats = [...selectedCombats];
      const kinds = new Set(selection.map(shipKind));
      const speeds = selection.map(shipSpeed);
      const orders = new Set(selection.map((ship) => {
        const state = tactics.get(ship as FleetShip);
        if (state?.explore) return state.area ? "Prospection locale · 24 u" : "Auto-exploration";
        if (state?.stance === "patrol" && state.patrol.length > 1) return "En patrouille";
        if ("job" in ship && ship.job) return "Transport de ressources";
        if (ship.target && context.threats?.().some((threat) => threat.mapPosition === ship.target)) return "Interception";
        if (ship.target) return "En déplacement";
        return "En attente";
      }));
      return {
        total: selection.length,
        fleet: ships.length,
        formation,
        stance: stances.size === 1 ? stances.values().next().value : undefined,
        scouts: scouts.length,
        exploring: scouts.length > 0 && scouts.every((ship) => tactics.get(ship)?.explore),
        shipTypes: combats.length===1 && combats[0].callsign && kinds.size===1 ? [combats[0].callsign] : [...kinds].map((kind) => SHIP_DEFS.find((def) => def.kind === kind)?.label ?? kind),
        hp: combats.reduce((sum, ship) => sum + ship.hp, 0),
        maxHp: combats.reduce((sum, ship) => sum + maxHpOf(ship, COMBAT_SHIP_MAX_HP), 0),
        weaponPower: fightingWeight(combats) * COMBAT_SHIP_POWER * (context.weaponFactor?.() ?? 1),
        speedMin: Math.min(...speeds),
        speedMax: Math.max(...speeds),
        orders: [...orders],
      };
    },
    shipSpeed,
    selectedShips,
    waypoints(ship: ColonistShip) {
      const state = tactics.get(ship as FleetShip);
      if (state?.stance === "patrol" && state.patrol.length > 1) {
        return [...state.patrol.slice(state.patrolIndex + 1), ...state.patrol.slice(0, state.patrolIndex + 1)];
      }
      return "queue" in ship ? (ship as FleetShip).queue : [];
    },
    exportOrders,
    restoreOrders,
    isColonistShipAt: (pos: Vector3) => colonistShips.some((s) => Vector3.Distance(s.mapPosition, pos) <= COLONIZE_RANGE),
    applyDamageToFleet,
    dispatchCargoShip,
    move,
  };
}

export type Fleet = ReturnType<typeof createFleet>;

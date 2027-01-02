import type { ResourceCost } from "../core/GameState";
import type { PlanetSpecialization, PlanetStorage } from "./types";
import { canAffordFrom, depositTo, spendFrom } from "./rules.ts";
import { SPACE_AGE_ERA_INDEX } from "./config.ts";

export interface MapPoint { x: number; z: number }
export interface EmpireWorld {
  index: number;
  name: string;
  pos: MapPoint;
  specialization: PlanetSpecialization;
  colonized: boolean;
  visible: boolean;
  reserved: boolean;
}
export interface EmpireColony {
  key: string;
  getName(): string;
  mapPosition: MapPoint;
  storage: PlanetStorage;
  capacity: number;
  specialization: PlanetSpecialization;
}

type Resource = keyof PlanetStorage;
export const PROJECTS = {
  station: { era: SPACE_AGE_ERA_INDEX, cost: { minerals: 210, alloys: 45, tools: 30 }, stages: 1, seconds: 24 },
  mining: { era: SPACE_AGE_ERA_INDEX, cost: { minerals: 180, alloys: 35, tools: 45 }, stages: 1, seconds: 27 },
  defense: { era: SPACE_AGE_ERA_INDEX, cost: { minerals: 230, alloys: 70, energy: 60 }, stages: 1, seconds: 32 },
  observatory: { era: SPACE_AGE_ERA_INDEX, cost: { minerals: 160, alloys: 40, tools: 55 }, stages: 1, seconds: 28 },
  swarm: { era: 5, cost: { minerals: 300, alloys: 75, tools: 55 }, stages: 3, seconds: 44 },
  foundry: { era: 6, cost: { minerals: 380, alloys: 110, energy: 120 }, stages: 3, seconds: 54 },
  gate: { era: 6, cost: { minerals: 300, alloys: 120, energy: 180, tools: 75 }, stages: 3, seconds: 52 },
} satisfies Record<string, { era: number; cost: ResourceCost; stages: number; seconds: number }>;
export type ProjectKind = keyof typeof PROJECTS;
export const STATION_KINDS = ["station", "mining", "defense", "observatory"] as const;
export const MEGASTRUCTURE_KINDS = ["swarm", "foundry", "gate"] as const;

export const CIVILIZATIONS = {
  consortium: { color: "#e9bb62", focus: "industrial", ageSeconds: 150, initialTech: 1, limit: 2, influence: 14, startDistance: 52, export: "tools", price: 55 },
  synod: { color: "#bf99fb", focus: "energy", ageSeconds: 100, initialTech: 2, limit: 3, influence: 18, startDistance: 72, export: "energy", price: 80 },
  dominion: { color: "#ef8274", focus: "mining", ageSeconds: 220, initialTech: 1, limit: 4, influence: 23, startDistance: 92, export: "minerals", price: 120 },
} as const;
export type Civilization = keyof typeof CIVILIZATIONS;
const civilizationIds = Object.keys(CIVILIZATIONS) as Civilization[];
const resources: Resource[] = ["minerals", "energy", "alloys", "tools"];
const distance = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.z - b.z);
const SIMULATION_STEP = 2;

interface Project {
  colony: string;
  kind: ProjectKind;
  complete: number;
  remaining: number;
}
interface AlienState {
  embargo?:boolean; frozen?:boolean;
  port?:string;
  reserve?:number; factories?:number; blocked?:number; research?:number;
  id: Civilization;
  claims: number[];
  tech: number;
  age: number;
  pact: boolean;
}
interface Convoy {
  route: string;
  from: MapPoint;
  to: string;
  resource: Resource;
  amount: number;
  travel: number;
  duration: number;
}
export interface EmpireSave {
  projects: Project[];
  aliens: AlienState[];
  convoys: Convoy[];
  elapsed: number;
}
export interface Border {
  id: string;
  owner: Civilization | "player";
  pos: MapPoint;
  radius: number;
}

export function influenceAt(position: MapPoint, borders: readonly Border[]): Border["owner"] | undefined {
  let strongest = 0;
  let owner: Border["owner"] | undefined;
  for (const border of borders) {
    const strength = 1 - distance(position, border.pos) / border.radius;
    if (strength <= strongest) continue;
    strongest = strength;
    owner = border.owner;
  }
  return owner;
}

export function convoyPosition(convoy: Convoy, destination: MapPoint): MapPoint {
  const fraction = Math.min(1, convoy.travel / convoy.duration);
  return {
    x: convoy.from.x + (destination.x - convoy.from.x) * fraction,
    z: convoy.from.z + (destination.z - convoy.from.z) * fraction,
  };
}

export function createEmpire(saved?: EmpireSave) {
  const state: EmpireSave = saved ? structuredClone(saved) : {
    projects: [],
    aliens: civilizationIds.map((id) => ({ id, claims: [], tech: CIVILIZATIONS[id].initialTech, age: 0, pact: false })),
    convoys: [],
    elapsed: 0,
  };
  let claimed = new Set(state.aliens.flatMap((alien) => alien.claims));

  function project(colony: string, kind: ProjectKind) {
    return state.projects.find((item) => item.colony === colony && item.kind === kind);
  }

  function hasStation(colony: string) {
    return STATION_KINDS.some((kind) => project(colony, kind)?.complete === 1);
  }

  function researchTimeFactor(colonies: readonly EmpireColony[]) {
    const labs = colonies.filter(colony => project(colony.key,"observatory")?.complete === 1).length;
    return 1 - .05 * Math.min(4,labs);
  }

  function canBuild(colony: EmpireColony, kind: ProjectKind, era: number) {
    const spec = PROJECTS[kind];
    const current = project(colony.key, kind);
    return era >= spec.era && !current?.remaining && (current?.complete ?? 0) < spec.stages
      && (spec.stages === 1 || hasStation(colony.key))
      && canAffordFrom(colony.storage, spec.cost);
  }

  function build(colony: EmpireColony, kind: ProjectKind, era: number) {
    if (!canBuild(colony, kind, era) || !spendFrom(colony.storage, PROJECTS[kind].cost)) return false;
    const current = project(colony.key, kind);
    if (current) current.remaining = PROJECTS[kind].seconds;
    else state.projects.push({ colony: colony.key, kind, complete: 0, remaining: PROJECTS[kind].seconds });
    return true;
  }

  function borders(colonies: readonly EmpireColony[], worlds: readonly EmpireWorld[], includeHidden = false): Border[] {
    const result: Border[] = colonies.map((colony) => ({
      id: colony.key, owner: "player", pos: colony.mapPosition,
      radius: 11 + (hasStation(colony.key) ? 9 : 0) + (project(colony.key, "defense")?.complete ? 4 : 0)
        + 2 * ((project(colony.key, "swarm")?.complete ?? 0) + (project(colony.key, "foundry")?.complete ?? 0)),
    }));
    for (const world of worlds) {
      if (!includeHidden && !world.visible) continue;
      const alien = state.aliens.find((item) => item.claims.includes(world.index));
      if (alien) result.push({
        id: `alien-${world.index}`, owner: alien.id, pos: world.pos,
        radius: CIVILIZATIONS[alien.id].influence + alien.tech * 2,
      });
    }
    return result;
  }

  function contact(id: Civilization, worlds: readonly EmpireWorld[]) {
    const alien = state.aliens.find((item) => item.id === id);
    return alien && worlds.some((world) => world.visible && alien.claims.includes(world.index)) ? alien : undefined;
  }

  function signPact(id: Civilization, worlds: readonly EmpireWorld[], home: EmpireColony) {
    const alien = contact(id, worlds);
    if (!alien || alien.embargo || alien.pact || project(home.key, "station")?.complete !== 1) return false;
    if (!spendFrom(home.storage, { alloys: CIVILIZATIONS[id].price })) return false;
    alien.pact = true;
    return true;
  }

  function developAliens(home: EmpireColony, worlds: readonly EmpireWorld[], playerBorders: readonly Border[], exchange:(index:number)=>boolean) {
    const eligible = worlds.filter((world) => !world.colonized && !world.reserved);
    for (const alien of state.aliens) {
      const spec = CIVILIZATIONS[alien.id];
      alien.claims = alien.claims.filter((index) => eligible.some((world) => world.index === index));
      alien.age += SIMULATION_STEP;
      alien.reserve ??= 100;
      alien.factories ??= 0;
      alien.research ??= Math.max(0,alien.tech-spec.initialTech);
      alien.blocked=Math.max(0,(alien.blocked??0)-SIMULATION_STEP);
      if(alien.blocked)continue;
      alien.reserve+=2+alien.claims.length*3+alien.factories*2;
      if(alien.reserve>=140 && alien.factories<alien.claims.length){
        alien.reserve-=60;alien.factories++;
      }
      if(alien.age>=(alien.research+1)*spec.ageSeconds && alien.reserve>=100 && alien.tech<6){
        alien.reserve-=100;alien.research++;
      }
      alien.tech=Math.min(6,spec.initialTech+alien.research+Number(exchange(state.aliens.indexOf(alien))));
      const targetCount = Math.min(spec.limit, 1 + alien.tech - spec.initialTech);
      if (alien.frozen || alien.claims.length >= targetCount) continue;
      const centers = eligible.filter((world) => alien.claims.includes(world.index));
      const candidates = eligible.filter((world) => !state.aliens.some((other) => other.claims.includes(world.index))
        && distance(home.mapPosition, world.pos) > 26 && influenceAt(world.pos, playerBorders) !== "player");
      const score = (world: EmpireWorld) => {
        const proximity = centers.length
          ? Math.min(...centers.map((center) => distance(center.pos, world.pos)))
          : Math.abs(distance(home.mapPosition, world.pos) - spec.startDistance);
        return proximity - (world.specialization === spec.focus ? 22 : 0);
      };
      candidates.sort((a, b) => score(a) - score(b) || a.index - b.index);
      if(candidates[0] && alien.reserve>=70){alien.reserve-=70;alien.claims.push(candidates[0].index);}
    }
    claimed = new Set(state.aliens.flatMap((alien) => alien.claims));
  }

  function launch(route: string, from: MapPoint, destination: EmpireColony, resource: Resource, amount: number, speed: number) {
    state.convoys.push({
      route, from: { x: from.x, z: from.z }, to: destination.key, resource, amount, travel: 0,
      duration: Math.max(12, distance(from, destination.mapPosition) / speed),
    });
  }

  function launchDomestic(colony: EmpireColony, home: EmpireColony) {
    const route = `colony-${colony.key}`;
    if (state.convoys.some((convoy) => convoy.route === route)) return;
    const amountAvailable = (resource: Resource) =>
      Math.floor(Math.min(colony.storage[resource] - 50, home.capacity - home.storage[resource], 42));
    const resource = resources.reduce((best, next) => amountAvailable(next) > amountAvailable(best) ? next : best);
    const amount = amountAvailable(resource);
    if (amount < 12) return;
    colony.storage[resource] -= amount;
    launch(route, colony.mapPosition, home, resource, amount, 5);
  }

  function launchForeign(home: EmpireColony, worlds: readonly EmpireWorld[],colonies:readonly EmpireColony[]) {
    for (const alien of state.aliens) {
      if (alien.embargo || alien.blocked || !alien.pact || state.convoys.some((convoy) => convoy.route === alien.id)) continue;
      const capital = worlds.find((world) => world.visible && alien.claims.includes(world.index));
      const spec = CIVILIZATIONS[alien.id];
      const port=colonies.find(p=>p.key===alien.port)??home;
      if (capital && port.storage[spec.export] < port.capacity) {
        launch(alien.id, capital.pos, port, spec.export, 10 + alien.tech * 3, 4 + alien.tech * 0.4);
      }
    }
  }

  function update(dt: number, era: number, home: EmpireColony, colonies: readonly EmpireColony[], worlds: readonly EmpireWorld[], exchange = (_index:number)=>false) {
    if (era < SPACE_AGE_ERA_INDEX || !Number.isFinite(dt) || dt <= 0) return;
    const byKey = new Map(colonies.map((colony) => [colony.key, colony]));
    for (const item of state.projects) {
      if (!item.remaining) continue;
      item.remaining = Math.max(0, item.remaining - dt);
      if (!item.remaining) item.complete++;
    }
    state.convoys = state.convoys.filter((convoy) => {
      const destination = byKey.get(convoy.to);
      if (!destination) return false;
      const available = Math.max(0, destination.capacity - destination.storage[convoy.resource]);
      convoy.travel = Math.min(convoy.duration, convoy.travel + dt);
      if (convoy.travel < convoy.duration) return true;
      const unloaded = Math.min(available, convoy.amount);
      depositTo(destination.storage, convoy.resource, unloaded, destination.capacity);
      convoy.amount -= unloaded;
      return convoy.amount > 0;
    });
    state.elapsed += dt;
    if (state.elapsed < SIMULATION_STEP) return;
    state.elapsed %= SIMULATION_STEP;
    developAliens(home, worlds, borders(colonies, [], false), exchange);
    for (const item of state.projects) {
      const colony = byKey.get(item.colony);
      if (!colony || !item.complete) continue;
      if (item.kind === "station" && colony !== home) launchDomestic(colony, home);
      if (item.kind === "mining") depositTo(colony.storage, "minerals", colony.specialization === "mining" ? 12 : 8, colony.capacity);
      if (item.kind === "swarm") depositTo(colony.storage, "energy", item.complete * 6, colony.capacity);
      if (item.kind === "foundry") depositTo(colony.storage, "alloys", item.complete * 3, colony.capacity);
    }
    launchForeign(home, worlds,colonies);
  }

  function portalArrival(from: MapPoint, to: MapPoint, colonies: readonly EmpireColony[]): MapPoint | undefined {
    if (distance(from, to) <= 16) return undefined;
    const gates = colonies.filter((colony) => project(colony.key, "gate")?.complete === PROJECTS.gate.stages);
    const entrance = gates.find((colony) => distance(from, colony.mapPosition) <= 5);
    if (!entrance) return undefined;
    return gates.filter((colony) => colony !== entrance && distance(to, colony.mapPosition) <= 12)
      .sort((a, b) => distance(to, a.mapPosition) - distance(to, b.mapPosition))[0]?.mapPosition;
  }

  return {
    state, project, build, canBuild, hasStation, borders, update, contact, signPact, portalArrival, researchTimeFactor,
    surveillanceRange: (key: string) => project(key, "observatory")?.complete ? 10 : 0,
    defensePower: (key: string) => project(key, "defense")?.complete ? 16 : 0,
    shipTimeFactor: (key: string) => 1 - 0.12 * (project(key, "foundry")?.complete ?? 0),
    isClaimed: (index: number) => claimed.has(index),
    save: () => structuredClone(state),
  };
}

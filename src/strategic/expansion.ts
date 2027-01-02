import { freshIntrigue, readIntrigue } from "./intrigue.ts";
import {readPower} from "./surveyRules.ts";
import { assembly, restoreAssembly } from "./assembly.ts";
import { emptyRegions, readRegions } from "./districts.ts";
import { cosmos as readCosmos } from "./cosmos.ts";
import { productivity, type ColonyLife, type Passenger } from "./colonyLife.ts";
import type { PlanetStorage, CombatShip } from "./types";
import type { EmpireColony, MapPoint } from "./empire";
import { distance, resources } from "./frontiers.ts";

export type Goods = keyof PlanetStorage;
export interface Merchant {
  den?: import("./shipping").Corsairs;
  safe?: number;
  from: string;
  to: string;
  goods: Goods;
  back: Goods | null;
  load: number;
  returning: boolean;
  progress: number;
  amount: number;
  delivered: number;
  paused: boolean;
}
export interface Squad {
  name: string;
  emblem: string;
  leader: number;
  commander?: string;
  formation: string;
}
export interface Sector {
  salvaged?: boolean;
  terraform: number;
  focus: number;
  wonder: number;
  former?: number;
  occupied?: boolean;
}
export function expansion() {
  return {
    intrigue: freshIntrigue(),
    power: readPower(null),
    cosmos: readCosmos(),
    routes: [] as Merchant[],
    sectors: {} as Record<string, Sector>,
    forts: [] as MapPoint[],
    squads: [] as Squad[],
    revenue: 0,
    victories: 0,
    regions: emptyRegions(),
    spyTimer: 0,
    gear: 0,
    armor: 0,
    vehicle: 0,
    life: {} as Record<string, ColonyLife>,
    passengers: [] as Passenger[],
    congress: assembly(),
    distress: [0, 0, 0],
    borders: true,
    captured: 0,
    fortClock: 0,
    operations: 0,
  };
}
export type Expansion = ReturnType<typeof expansion>;
export const sector = (s: Expansion, key: string) =>
  (s.sectors[key] ??= { terraform: 0, focus: 0, wonder: 0 });
const validKey = (k: unknown) =>
  typeof k === "string" && /^(home|planet-\d+)$/.test(k);
export function loadExpansion(raw?: Expansion) {
  const s = expansion();
  s.power = readPower(raw?.power);
  s.cosmos = readCosmos(raw?.cosmos);
  s.intrigue = readIntrigue(raw?.intrigue);
  if (!raw || typeof raw !== "object") return s;
  const nat = (n: number, max = 1e9) =>
    Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;
  for (const key of [
    "revenue",
    "victories",
    "spyTimer",
    "gear",
    "captured",
    "operations",
  ] as const)
    s[key] = nat(raw[key]);
  s.congress = restoreAssembly(raw.congress);
  s.distress = s.distress.map((_, i) => nat(raw.distress?.[i] ?? 0, 60));
  s.regions = readRegions(raw.regions);
  s.armor = nat(raw.armor, 3);
  s.vehicle = nat(raw.vehicle, 3);
  s.borders = raw.borders !== false;
  if (Array.isArray(raw.forts))
    s.forts = raw.forts
      .filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z))
      .slice(0, 12);
  if (Array.isArray(raw.squads))
    s.squads = raw.squads.slice(0, 8).map((g) => ({
      name: String(g?.name ?? "").slice(0, 22),
      emblem: String(g?.emblem ?? "").slice(0, 2),
      leader: nat(g?.leader, 2),
      ...(g?.commander ? {commander:String(g.commander).slice(0,22)} : {}),
      formation: String(g?.formation ?? "loose"),
    }));
  for (const [key, v] of Object.entries(raw.sectors ?? {})) {
    if (!validKey(key) || !v) continue;
    s.sectors[key] = {
      salvaged: !!v.salvaged,
      terraform: nat(v.terraform, 3),
      focus: nat(v.focus, 4),
      wonder: nat(v.wonder, 2),
      former: v.former === undefined ? undefined : nat(v.former, 2),
      occupied: !!v.occupied,
    };
  }
  if (Array.isArray(raw.routes))
    for (const r of raw.routes.slice(0, 12)) {
      if (
        !r ||
        !validKey(r.from) ||
        !validKey(r.to) ||
        r.from === r.to ||
        !resources.includes(r.goods) ||
        (r.back !== null && !resources.includes(r.back))
      )
        continue;
      const load = Math.max(1, nat(r.load, 100));
      const d = r.den;
      const den =
        d && Number.isFinite(d.x) && Number.isFinite(d.z)
          ? {
              x: d.x,
              z: d.z,
              warning: nat(d.warning, 10),
              stolen: nat(d.stolen),
            }
          : undefined;
      s.routes.push({
        den,
        safe: r.safe === undefined ? 55 : nat(r.safe, 90),
        from: r.from,
        to: r.to,
        goods: r.goods,
        back: r.back,
        load,
        amount: nat(r.amount, load),
        returning: !!r.returning,
        progress: Number.isFinite(r.progress)
          ? Math.min(1, Math.max(0, r.progress))
          : 0,
        delivered: nat(r.delivered),
        paused: !!r.paused,
      });
    }
  for (const [key, v] of Object.entries(raw.life ?? {}))
    if (validKey(key) && v)
      s.life[key] = {
        happiness: nat(v.happiness, 100),
        hazardWait: v.hazardWait === undefined ? 600 : nat(v.hazardWait, 600),
        festival: nat(v.festival, 120),
        clock: nat(v.clock, 30),
        disaster: nat(v.disaster, 1),
        kind: nat(v.kind, 2),
      };
  if (Array.isArray(raw.passengers))
    s.passengers = raw.passengers
      .filter((p) => p && validKey(p.from) && validKey(p.to) && p.from !== p.to)
      .slice(0, 12)
      .map((p) => ({
        ...p,
        people: nat(p.people, 10),
        progress: Number.isFinite(p.progress)
          ? Math.max(0, Math.min(1, p.progress))
          : 0,
      }));
  return s;
}
export function routeEnds(r: Merchant, ports: readonly EmpireColony[]) {
  const a = ports.find((p) => p.key === r.from),
    b = ports.find((p) => p.key === r.to);
  return {
    start: r.returning ? b : a,
    end: r.returning ? a : b,
    resource: r.returning ? r.back : r.goods,
  };
}
/** A ship must actually reach the port. Unloaded goods are credited exactly once.
 * When docks are full, the ship waits with its remaining cargo. */
export function sail(
  r: Merchant,
  ports: readonly EmpireColony[],
  dt: number,
  s: Expansion,
) {
  if (r.paused || r.den?.warning || !Number.isFinite(dt) || dt <= 0) return 0;
  const { start, end, resource } = routeEnds(r, ports);
  if (
    !start ||
    !end ||
    s.sectors[start.key]?.occupied ||
    s.sectors[end.key]?.occupied
  )
    return 0;
  if (!r.progress && !r.amount && resource) {
    r.amount = Math.max(
      0,
      Math.floor(
        Math.min(
          r.load,
          start.storage[resource] - 20,
          end.capacity - end.storage[resource],
        ),
      ),
    );
    if (!r.amount && !r.returning) return 0;
    start.storage[resource] -= r.amount;
  }
  r.progress = Math.min(
    1,
    r.progress +
      dt / Math.max(4, distance(start.mapPosition, end.mapPosition) / 7),
  );
  if (r.progress < 1) return 0;
  let delivered = 0;
  if (resource && r.amount) {
    delivered = Math.max(
      0,
      Math.min(r.amount, Math.floor(end.capacity - end.storage[resource])),
    );
    end.storage[resource] += delivered;
    r.amount -= delivered;
    r.delivered += delivered;
  }
  if (!r.amount) {
    r.returning = !r.returning;
    r.progress = 0;
  }
  return delivered;
}
export function production(
  s: Expansion,
  key: string,
  rates: PlanetStorage,
  penalty?: Goods,
) {
  const a = s.sectors[key];
  for (const id of resources)
    rates[id] *= s.life[key] ? productivity(s.life[key]) : 1;
  if (!a) return rates;
  for (const id of resources)
    rates[id] = a.occupied ? 0 : rates[id] * (1 + a.terraform * 0.1);
  if (!a.occupied) {
    if (a.terraform === 3 && penalty) rates[penalty] /= 0.75;
    if (a.focus === 1) {
      rates.minerals *= 1.5;
      rates.alloys *= 1.5;
    }
    if (a.focus === 3) rates.tools *= 1.6;
    if (a.wonder === 1) rates.energy += 40;
  }
  return rates;
}
import { shipStats } from "./armada.ts";
export const squadLeader = (s: Expansion, u: CombatShip) =>
  s.squads[(u.squad ?? 0) - 1]?.leader;
export const factor = (s: Expansion, u: CombatShip) =>
  shipStats(u).damage *
  (1 + ((u.modules ?? 0) & 1 ? 0.3 : 0) + (squadLeader(s, u) === 1 ? 0.12 : 0));
export const armorFactor = (u: CombatShip) =>
  shipStats(u).received *
  (1 - ((u.modules ?? 0) & 2 ? 0.2 : 0) - ((u.modules ?? 0) & 4 ? 0.15 : 0));
export const speedBonus = (s: Expansion, u: CombatShip) =>
  shipStats(u).speed *
  (1 + ((u.modules ?? 0) & 8 ? 0.3 : 0) + (squadLeader(s, u) === 2 ? 0.2 : 0));

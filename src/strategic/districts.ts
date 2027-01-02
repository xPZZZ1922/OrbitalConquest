import type { DevelopTarget, PlanetStorage } from "./types";
import { nearestSun, systems } from "./frontiers.ts";
import type { Site } from "./settlements.ts";

function readSites(sites?: Record<string, Site>) {
  if (!sites) return;
  return Object.fromEntries(Object.entries(sites).filter(([id, p]) =>
    /^[a-zA-Z]{1,24}$/.test(id) && p && Number.isFinite(p.x) && Number.isFinite(p.z)
    && Math.hypot(p.x, p.z) <= 22,
  ).slice(0, 12).map(([id, { x, z }]) => [id, { x, z }]));
}

export type District = { jobs: number[]; services: number; sites?: Record<string, Site>; daylight?: number };
export type Regions = {
  towns: Record<string, District>;
  seats: Record<number, string>;
};
export const regionOf = (p: Pick<DevelopTarget, "mapPosition">) =>
  systems.indexOf(nearestSun(p.mapPosition));
export const emptyRegions = (): Regions => ({ towns: {}, seats: {} });
export function readRegions(raw?: Regions) {
  const state = emptyRegions();
  const valid = (k: unknown) =>
    typeof k === "string" && /^(home|planet-\d+)$/.test(k);
  for (const [k, v] of Object.entries(raw?.towns ?? {})) {
    if (!valid(k) || !v) continue;
    state.towns[k] = {
      jobs: Array.from({ length: 4 }, (_, i) =>
        Math.max(0, Math.min(10000, Math.floor(Number(v.jobs?.[i]) || 0))),
      ),
      services: Number(v.services) & 31,
      sites: readSites(v.sites),
      daylight: Number.isFinite(v.daylight) ? Math.max(0, Number(v.daylight)) % 120 : 0,
    };
  }
  for (const [i, k] of Object.entries(raw?.seats ?? {}))
    if (/^\d+$/.test(i) && Number(i) < 50 && valid(k))
      state.seats[Number(i)] = k;
  return state;
}
export function town(s: Regions, p: Pick<DevelopTarget, "key" | "population">) {
  const d = (s.towns[p.key] ??= { jobs: [0, 0, 0, 0], services: 0 });
  let available = Math.floor(p.population);
  for (let i = 0; i < 4; i++) {
    d.jobs[i] = Math.min(available, d.jobs[i]);
    available -= d.jobs[i];
  }
  return d;
}
export const staffed = (d: District) => d.jobs.reduce((sum, n) => sum + n, 0);
export const serviceCost = [120, 240, 180, 270, 220];
export function buildService(
  d: District,
  i: number,
  budget: { credits: number },
) {
  if (
    !Number.isInteger(i) ||
    !serviceCost[i] ||
    d.services & (1 << i) ||
    budget.credits < serviceCost[i]
  )
    return false;
  budget.credits -= serviceCost[i];
  d.services |= 1 << i;
  return true;
}
export function bonuses(
  s: Regions,
  p: DevelopTarget,
  occupied: (k: string) => boolean,
) {
  const d = town(s, p),
    seat = s.seats[regionOf(p)];
  const base = seat && !occupied(seat) ? 1.1 : 1;
  const [miners, workers, scientists, soldiers] = d.jobs;
  return {
    mines: base * (1 + Math.min(0.75, 0.05 * miners)),
    factory: base * (1 + Math.min(0.75, 0.05 * workers)),
    research: Math.min(0.3, 0.02 * scientists + (d.services & 2 ? 0.1 : 0)),
    defense: Math.min(40, soldiers * 2),
    growth: d.services & 1 ? 1.4 : 1,
    income: d.services & 4 ? 5 : 0,
    shipTime: d.services & 8 ? 0.75 : 1,
    maintenance: !!(d.services & 16),
  };
}
export function districtOutput(
  s: Regions,
  p: DevelopTarget,
  r: PlanetStorage,
  occupied: (k: string) => boolean,
) {
  const b = bonuses(s, p, occupied);
  r.minerals *= b.mines;
  r.tools *= b.factory;
  r.alloys *= b.factory;
  return r;
}

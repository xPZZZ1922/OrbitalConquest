import type { DevelopTarget, PlanetBuilding } from "./types";
import { buildService, type District } from "./districts.ts";
import { buildingCost, buildingToolsCost, canAffordFrom } from "./rules.ts";

export interface Site { x: number; z: number }
export interface Lot extends Site { radius: number }
export const distance = (a: Site, b: Site) => Math.hypot(a.x - b.x, a.z - b.z);
export const polar = (angle: number, radius: number) =>
  ({ x: Math.sin(angle) * radius, z: Math.cos(angle) * radius });

export function vacant(site: Site, occupied: Lot[]) {
  const d = Math.hypot(site.x, site.z);
  return d >= 6 && d <= 22 && occupied.every(p => distance(site, p) >= p.radius + 4);
}

// Reserve service sites even before construction so a later service never displaces a building.
export const serviceLots = Array.from({ length: 5 }, (_, i) =>
  ({ ...polar(i * Math.PI * 2 / 5, 24), radius: 2.5 }));

export function layout(buildings: PlanetBuilding[], district: District, queued: (b: PlanetBuilding) => boolean) {
  const taken = serviceLots.slice();
  const sites = district.sites ??= {};
  const active = buildings.filter(b => b.level || queued(b));
  const placed = new Map<PlanetBuilding, Lot>();
  function add(b: PlanetBuilding, p: Site) {
    const lot = { x: p.x, z: p.z, radius: 3.8 };
    sites[b.id] = { x: p.x, z: p.z };
    placed.set(b, lot);
    taken.push(lot);
  }
  for (const b of active) {
    const saved = sites[b.id];
    if (saved && vacant(saved, taken)) add(b, saved);
  }
  for (const b of active) {
    if (placed.has(b)) continue;
    const a = buildings.indexOf(b) * Math.PI * 2 / buildings.length;
    // The map can finish orders while the player is away. Try the old ring first.
    for (const r of [16.5, 8.5, 20, 12.5, 6, 22]) {
      for (let i = 0; i < 120; i++) {
        const p = polar(a + i * Math.PI / 60, r);
        if (vacant(p, taken)) { add(b, p); break; }
      }
      if (placed.has(b)) break;
    }
  }
  return placed;
}

// A minimum spanning tree anchored at the central roundabout. Trim each street
// at the curbs, so shuttles turn around before entering a building.
export function streets(lots: Lot[]) {
  const connected: Lot[] = [{ x: 0, z: 0, radius: 1.5 }];
  const pending = lots.slice();
  const roads = [];
  while (pending.length) {
    let length = Infinity, a = connected[0], b = pending[0];
    for (const from of connected) for (const to of pending) {
      const d = distance(from, to);
      if (d < length) { length = d; a = from; b = to; }
    }
    const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
    roads.push({
      x: a.x + dx * a.radius, z: a.z + dz * a.radius,
      dx, dz, length: length - a.radius - b.radius, angle: Math.atan2(dx, dz),
    });
    connected.push(b);
    pending.splice(pending.indexOf(b), 1);
  }
  return roads;
}

const policies = [
  ["extractor", "factory", "warehouse", "generator", "farm"],
  ["flak", "shield", "missileBattery", "minefield", "satellite"],
  ["habitat", "generator", "powerplant", "farm"],
];

// Return false for legacy single-building policies and manual management.
export function govern(
  d: District, p: DevelopTarget, state: { credits: number; governors: Record<string, number> },
  queued: (b: PlanetBuilding) => boolean, build: (b: PlanetBuilding) => void,
) {
  const mode = state.governors[p.key] - 5;
  const ids = policies[mode];
  if (!ids) return false;
  const n = Math.floor(p.population);
  const specialists = Math.min(mode === 1 ? 20 : 15, Math.ceil(n * 0.6));
  const miners = Math.ceil((mode === 0 ? n : n - specialists) / 2);
  d.jobs = [miners, n - miners - (mode ? specialists : 0), mode === 2 ? specialists : 0, mode === 1 ? specialists : 0];
  if (mode === 2) buildService(d, 1, state);
  const candidate = p.buildings.filter(b => ids.includes(b.id) && !b.damaged &&
    b.level < 10 && !queued(b) && canAffordFrom(p.storage, {
      minerals: buildingCost(b, p.capacity), tools: buildingToolsCost(b),
    })).sort((a, b) => a.level - b.level || ids.indexOf(a.id) - ids.indexOf(b.id))[0];
  if (candidate) build(candidate);
  return true;
}

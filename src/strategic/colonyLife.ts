import type { DevelopTarget } from "./types";
export interface ColonyLife {
  hazardWait?: number;
  happiness: number;
  festival: number;
  clock: number;
  disaster: number;
  kind: number;
}
export interface Passenger {
  from: string;
  to: string;
  people: number;
  progress: number;
}
export const life = (s: { life: Record<string, ColonyLife> }, key: string) =>
  (s.life[key] ??= {
    happiness: 70,
    festival: 0,
    clock: 0,
    disaster: 0,
    kind: 0,
  });
export const productivity = (v: ColonyLife) =>
  v.happiness < 20
    ? 0.35
    : v.happiness < 40
      ? 0.65
      : v.happiness >= 80
        ? 1.15
        : 1;
export function embark(
  s: { passengers: Passenger[] },
  from: DevelopTarget,
  to: DevelopTarget,
) {
  const people = Math.min(
    10,
    Math.floor(from.population) - 5,
    to.populationCap -
      to.population -
      s.passengers
        .filter((p) => p.to === to.key)
        .reduce((n, p) => n + p.people, 0),
  );
  if (from === to || people < 1 || s.passengers.length >= 12) return false;
  from.population -= people;
  s.passengers.push({ from: from.key, to: to.key, people, progress: 0 });
  return true;
}
export function colonyTick(
  s: { life: Record<string, ColonyLife>; passengers: Passenger[] },
  ports: DevelopTarget[],
  dt: number,
  random = Math.random,
  report?: (planet:DevelopTarget, cause:"unrest"|"disaster")=>void,
) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  for (const p of ports) {
    for (const b of p.buildings) b.repairGrace = Math.max(0, (b.repairGrace ?? 0) - dt);
    const v = life(s, p.key);
    const previousHappiness = v.happiness;
    v.hazardWait = Math.max(0, (v.hazardWait ?? 600) - dt);
    v.festival = Math.max(0, v.festival - dt);
    v.clock += dt;
    if (v.clock < 30) continue;
    v.clock %= 30;
    const crowded = p.population >= p.populationCap;
    const broken = p.buildings.some((b) => b.damaged);
    v.happiness = Math.max(
      0,
      Math.min(
        100,
        v.happiness +
          (v.festival > 0 ? 12 : broken ? -1 : crowded ? 0 : 2) -
          (v.disaster ? 8 : 0),
      ),
    );
    if (v.happiness < 20 && previousHappiness >= 20) {
      p.storage.tools *= 0.95;
      const b = p.buildings.find((b) => b.level && !b.damaged && !(b.repairGrace && b.repairGrace > 0));
      if (b) { b.damaged = true; report?.(p,"unrest"); }
    }
    if (!v.disaster && v.hazardWait === 0 && random() < 0.01) {
      v.disaster = 1;
      v.hazardWait = 600;
      v.kind = Math.floor(random() * 3);
      const b = p.buildings.find((b) => b.level && !b.damaged && !(b.repairGrace && b.repairGrace > 0));
      if (b) { b.damaged = true; report?.(p,"disaster"); }
    }
  }
  for (let i = s.passengers.length - 1; i >= 0; i--) {
    const ship = s.passengers[i],
      a = ports.find((p) => p.key === ship.from),
      b = ports.find((p) => p.key === ship.to);
    if (!a || !b) continue;
    ship.progress = Math.min(
      1,
      ship.progress +
        dt /
          Math.max(
            8,
            Math.hypot(
              a.mapPosition.x - b.mapPosition.x,
              a.mapPosition.z - b.mapPosition.z,
            ) / 5,
          ),
    );
    if (ship.progress === 1) {
      const n = Math.max(
        0,
        Math.min(ship.people, b.populationCap - b.population),
      );
      b.population += n;
      ship.people -= n;
      if (!ship.people) s.passengers.splice(i, 1);
    }
  }
}

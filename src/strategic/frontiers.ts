import type { CombatShip, DevelopTarget, PlanetStorage } from "./types";
export const systems = [
  { name: "Sol", x: 0, z: 0 },
  { name: "Altaïr", x: 245, z: -102 },
  { name: "Mira", x: -213, z: 163 },
];
export function configureSystems(count = 3) {
  if (count === 3) {
    systems.splice(0, systems.length, {name:"Sol",x:0,z:0}, {name:"Altaïr",x:245,z:-102}, {name:"Mira",x:-213,z:163});
    return;
  }
  const total = [5, 10, 25, 50].includes(count) ? count : 5;
  systems.splice(0, systems.length, ...Array.from({length: total}, (_, i) => {
    const angle = i * 2.399963229728653, radius = i ? 340 * Math.sqrt(i) : 0;
    return {name: i ? `Orion ${i + 1}` : "Sol", x: Math.round(Math.cos(angle) * radius), z: Math.round(Math.sin(angle) * radius)};
  }));
}
export const distance = (
  a: { x: number; z: number },
  b: { x: number; z: number },
) => Math.hypot(a.x - b.x, a.z - b.z);
export const nearestSun = (
  p: (typeof systems)[number] | { x: number; z: number },
) => systems.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
export const resources = ["minerals", "energy", "tools", "alloys"] as const;
export const prices = [2, 1, 4, 6];
export const branches = [
  ["Balistique", "Blindage orbital", "Canons à plasma"],
  ["Logistique", "Robotique", "Synthèse"],
  ["Astrométrie", "Xénologie", "Propulsion"],
];
export const effects = [
  "+15 % de puissance",
  "Défense +6 par monde",
  "Puissance +25 %",
  "Production +15 %",
  "Construction −20 %",
  "Alliages +2 par cycle",
  "Capteurs +2",
  "Recherche −20 %",
  "Vitesse +25 %",
];
export function freshFrontiers() {
  return {
    research: 0,
    credits: 240,
    demand: [0, 0, 0, 0],
    government: 0,
    law: 0,
    tax: 1,
    morale: 75,
    governors: {} as Record<string, number>,
    modules: {} as Record<string, number>,
    officers: 0,
    color: 0,
    emblem: 0,
    flag: 0,
    banner: "Orion",
    archaeology: 0,
    relics: 0,
    event: 0,
    nextEvent: 105,
    eventLeft: 0,
    cycles: 0,
    survival: false,
    wave: 0,
    nextWave: 30,
    crisis: 0,
    crisisClock: 0,
    relations: [0, 0, 0],
    exchanges: 0,
    siege: {} as Record<string, number>,
    cinema: true,
    cooldown: 0,
    wars: 0,
    stars: true,
    flagship: 0,
  };
}
export type Frontiers = ReturnType<typeof freshFrontiers>;
export function readFrontiers(raw: unknown, legacy = false): Frontiers {
  const state = freshFrontiers();
  state.stars = !legacy;
  if (!raw || typeof raw !== "object") return state;
  for (const [key, def] of Object.entries(state)) {
    const value = (raw as Record<string, unknown>)[key];
    if (
      typeof def === "number" &&
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= 1e9
    )
      Object.assign(state, { [key]: value });
    if (typeof def === "boolean" && typeof value === "boolean")
      Object.assign(state, { [key]: value });
    if (
      Array.isArray(def) &&
      Array.isArray(value) &&
      value.length === def.length &&
      value.every((v) => Number.isInteger(v) && Math.abs(v) <= 100)
    )
      Object.assign(state, { [key]: value.slice() });
    if (
      typeof def === "object" &&
      !Array.isArray(def) &&
      value &&
      typeof value === "object"
    ) {
      for (const [id, v] of Object.entries(value))
        if (
          /^(home|planet-\d+|\d+)$/.test(id) &&
          Number.isInteger(v) &&
          v >= 0 &&
          v <= 255
        )
          Object.assign(def, { [id]: v });
    }
  }
  if ("banner" in raw && typeof raw.banner === "string")
    state.banner = raw.banner.slice(0, 22);
  for (const key of [
    "tax",
    "law",
    "government",
    "emblem",
    "flag",
    "color",
    "event",
    "flagship",
    "archaeology",
  ] as const) {
    const max =
      key === "color"
        ? 5
        : key === "event"
          ? 4
          : key === "emblem" || key === "archaeology"
            ? 3
            : 2;
    state[key] = Math.min(max, Math.floor(state[key]));
  }
  return state;
}
export const hasTech = (s: Frontiers, n: number) =>
  Boolean(s.research & (1 << n));
export function learn(s: Frontiers, n: number) {
  if (
    !Number.isInteger(n) ||
    n < 0 ||
    n > 8 ||
    hasTech(s, n) ||
    (n % 3 !== 0 && !hasTech(s, n - 1))
  )
    return false;
  const price = 80 + 80 * (n % 3);
  if (s.credits < price) return false;
  s.credits -= price;
  s.research |= 1 << n;
  return true;
}
export function quote(s: Frontiers, i: number, buy: boolean, pressure=1) {
  const mid = prices[i] * (1 + s.demand[i] / 100) * (s.event === 3 ? 1.4 : 1);
  return Math.round(20 * mid * pressure * (buy ? 1.1 : 0.9));
}
export function trade(
  s: Frontiers,
  home: Pick<DevelopTarget, "storage" | "capacity">,
  i: number,
  buy: boolean,
  pressure=1,
) {
  const key = resources[i],
    price = quote(s, i, buy, pressure);
  if (
    !key ||
    (buy
      ? s.credits < price || home.storage[key] + 20 > home.capacity
      : home.storage[key] < 20)
  )
    return false;
  s.credits += buy ? -price : price;
  home.storage[key] += buy ? 20 : -20;
  s.demand[i] = Math.max(-60, Math.min(85, s.demand[i] + (buy ? 8 : -8)));
  return true;
}
export const moduleDefense = (s: Frontiers, key: string) => {
  const bits = s.modules[key] ?? 0;
  return (
    (bits & 1 ? 7 : 0) +
    (bits & 2 ? 11 : 0) +
    (bits & 4 ? 14 : 0) +
    (hasTech(s, 1) ? 6 : 0) +
    s.relations.filter((v) => v === 1 || v === 4).length * 4
  );
};
export const rank = (ship: CombatShip) =>
  Math.min(5, Math.floor((ship.veterancy ?? 0) / 2));
export function fireFactor(s: Frontiers, ship: CombatShip) {
  return (
    1 +
    rank(ship) * 0.08 +
    (ship.specialty === 1 ? 0.25 : 0) +
    (ship.flagship ? [0.6, 0.35, 0.2][s.flagship] : 0) +
    (hasTech(s, 0) ? 0.15 : 0) +
    (hasTech(s, 2) ? 0.25 : 0) +
    (s.officers & 1 ? 0.15 : 0) +
    (s.government === 2 ? 0.12 : 0)
  );
}
export function income(s: Frontiers, output: PlanetStorage) {
  const factor =
    (1 +
      (hasTech(s, 3) ? 0.15 : 0) +
      (s.government === 1 ? 0.2 : 0) +
      (s.law === 1 ? 0.2 : 0)) *
    (s.morale < 25 ? 0.45 : 1);
  for (const k of resources) output[k] *= factor;
  if (hasTech(s, 5)) output.alloys += 2;
  if (s.event === 1) output.energy *= 0.25;
  if (s.event === 2) output.minerals *= 0.5;
  return output;
}
export function councilCycle(s: Frontiers, population: number) {
  s.cycles++;
  if (s.cycles % 5) return false;
  s.credits +=
    Math.floor(population * [0.4, 1, 2][s.tax]) +
    s.relations.filter((v) => v === 4).length * 10;
  s.morale = Math.max(
    0,
    Math.min(
      100,
      s.morale +
        [3, 0, -4][s.tax] +
        [0, -1, 2][s.law] +
        (s.government === 0 ? 1 : 0),
    ),
  );
  s.demand = s.demand.map((n) => n - Math.sign(n));
  if (s.morale > 10) return false;
  s.morale = 40;
  s.credits = Math.floor(s.credits * 0.65);
  return true;
}

export function systemKnown(index: number, bodies: readonly {pos: {x:number,z:number}}[], discovered: readonly boolean[]) {
  return index === 0 || bodies.some((body, n) => discovered[n] && nearestSun(body.pos) === systems[index]);
}

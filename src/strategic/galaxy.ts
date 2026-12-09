import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { PlanetSpecialization, SavedBody, SolarBody } from "./types";

const PLANET_NAME_POOL = [
  "Kepler", "Xenara", "Thalos", "Vyrn", "Caldera", "Nyxis", "Orrin", "Zephyra",
  "Draven", "Myrrah", "Solace", "Ithaka", "Vornak", "Celestine", "Draxis", "Halyx",
  "Ashar", "Belmara", "Corvex", "Dynara", "Ergos", "Fennir", "Galvex", "Helyx",
  "Irithia", "Jorvane", "Kyrion", "Lunessa", "Morvax", "Nebryx", "Orvalis", "Pyralis",
];

const SOLAR_SYSTEM_BODY_COUNT = 50;
const SECOND_SYSTEM_BODY_COUNT = 24;
const SECOND_SYSTEM_GAP = 25;
/** Keeps icons (fixed pixel size) from landing on top of each other. */
const MIN_BODY_SEPARATION = 5.5;
const PLACEMENT_ATTEMPTS = 30;

const SPECIALIZATION_KINDS: PlanetSpecialization[] = ["mining", "energy", "industrial", "agricultural", "balanced"];
function rollSpecialization(): PlanetSpecialization {
  return SPECIALIZATION_KINDS[Math.floor(Math.random() * SPECIALIZATION_KINDS.length)];
}

function pickUniqueNames(count: number): string[] {
  const shuffled = [...PLANET_NAME_POOL].sort(() => Math.random() - 0.5);
  return Array.from({ length: count }, (_, i) => {
    const base = shuffled[i % shuffled.length];
    const cycle = Math.floor(i / shuffled.length);
    return cycle === 0 ? base : `${base}-${cycle + 1}`;
  });
}

function generateSolarSystem(bodyCount: number, startRadius: number, nameSuffix: string) {
  const names = pickUniqueNames(bodyCount).map((n) => `${n}${nameSuffix}`);
  const bodies: SolarBody[] = [];
  let radius = startRadius;
  for (let i = 0; i < bodyCount; i++) {
    radius += 3.4 + Math.random() * 2.6;
    let pos = new Vector3(radius, 0, 0);
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      pos = new Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      if (!bodies.some((b) => Vector3.Distance(b.pos, pos) < MIN_BODY_SEPARATION)) break;
    }
    bodies.push({
      pos,
      mineable: false,
      name: names[i],
      kind: Math.random() < 0.35 ? "planet" : "moon",
      yieldType: "minerals",
      specialization: rollSpecialization(),
    });
  }
  const mineableCount = Math.min(bodies.length, Math.round(bodies.length * 0.22) + Math.floor(Math.random() * 5));
  const order = bodies.map((_, idx) => idx).sort(() => Math.random() - 0.5);
  order.slice(0, mineableCount).forEach((idx, rank) => {
    bodies[idx].mineable = true;
    bodies[idx].yieldType = rank % 3 === 0 ? "tools" : "minerals";
  });
  return { bodies, endRadius: radius };
}

/** Two systems laid out back-to-back on one continuous map. */
export function generateGalaxy(): SolarBody[] {
  const system1 = generateSolarSystem(SOLAR_SYSTEM_BODY_COUNT, 6, "");
  const system2 = generateSolarSystem(SECOND_SYSTEM_BODY_COUNT, system1.endRadius + SECOND_SYSTEM_GAP, " II");
  return [...system1.bodies, ...system2.bodies];
}

export function reconstructSolarSystem(saved: SavedBody[]): SolarBody[] {
  return saved.map((b) => ({
    pos: new Vector3(b.x, 0, b.z),
    mineable: b.mineable,
    name: b.name,
    kind: b.kind,
    yieldType: b.yieldType,
    specialization: b.specialization ?? rollSpecialization(),
  }));
}

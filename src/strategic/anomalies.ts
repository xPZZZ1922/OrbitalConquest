export type Point = { x: number; z: number };
export const phenomena = [
  { name: "Ruines extraterrestres", resource: "tools", amount: 30, color: "#d6a4ff", glyph: "◇" },
  { name: "Épave orbitale", resource: "minerals", amount: 90, color: "#ffcf83", glyph: "✧" },
  { name: "Trou noir", resource: "energy", amount: 120, color: "#ff88bc", glyph: "◎" },
  { name: "Technologie ancienne", resource: "xp", amount: 30, color: "#8effcf", glyph: "⚛" },
] as const;

// The same world always gets the same sites, even in pre-survey saves.
export function sitesFor(bodies: readonly Point[]) {
  return bodies.flatMap((p, i) => {
    if (i % 3 !== 1) return [];
    const pos = { x: -p.z, z: p.x };
    if (bodies.some(b => Math.hypot(b.x - pos.x, b.z - pos.z) < 3)) return [];
    return [{ id: i, pos, ...phenomena[Math.floor(i / 3) % phenomena.length] }];
  });
}

export function surveySite(site: Point, sensors: readonly {pos: Point; range: number}[]) {
  let seen = false;
  for (const {pos, range} of sensors) {
    const distance = Math.hypot(pos.x - site.x, pos.z - site.z);
    if (distance <= 2) return "collected";
    if (distance <= range) seen = true;
  }
  return seen ? "seen" : "unknown";
}

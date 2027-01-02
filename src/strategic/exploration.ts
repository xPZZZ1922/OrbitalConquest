import {SURVEY_RADIUS} from "./surveyRules.ts";
// One bit per cell, 24 KiB in a JSON save regardless of flight time.
export const GRID = 384;
const BYTES = GRID * GRID / 8;
export const validExploration = (value: unknown): value is string =>
  typeof value === "string" && value.length === BYTES * 4 / 3 && /^[A-Za-z0-9+/]+$/.test(value);

export function createExploration(radius: number, saved?: string) {
  const cells = new Uint8Array(BYTES);
  if (validExploration(saved)) {
    const raw = atob(saved);
    for (let i = 0; i < BYTES; i++) cells[i] = raw.charCodeAt(i);
  }
  const scale = GRID / (2 * radius);
  const positionOf = (index: number) => ({
    x: (index % GRID + 0.5 - GRID / 2) / scale,
    z: (Math.floor(index / GRID) + 0.5 - GRID / 2) / scale,
  });
  const known = (index: number) => (cells[index >> 3] & (1 << (index & 7))) !== 0;
  const indexOf = (pos: { x: number; z: number }) => {
    const x = Math.floor(GRID / 2 + pos.x * scale);
    const z = Math.floor(GRID / 2 + pos.z * scale);
    return x >= 0 && x < GRID && z >= 0 && z < GRID ? z * GRID + x : -1;
  };
  let revision = 0;
  return {
    get revision() { return revision; },
    known,
    isCharted(pos: { x: number; z: number }) {
      const index = indexOf(pos);
      return index >= 0 && known(index);
    },
    nearestUnknown(pos: { x: number; z: number }, range: number, reserved: readonly { x: number; z: number }[], area?: {x:number;z:number}) {
      const stride = Math.max(1, Math.floor(range * scale / 2));
      const minDistance = Math.min(range * 0.45, radius);
      for (const step of new Set([stride, 1])) {
        let nearest: ReturnType<typeof positionOf> | undefined;
        let best = Infinity;
        // Local orders need only the cells intersecting the survey disk.
        const first = Math.floor(step / 2);
        const start = (p: number) => Math.max(0, Math.floor(GRID/2+(p-SURVEY_RADIUS)*scale));
        const end = (p: number) => Math.min(GRID, Math.ceil(GRID/2+(p+SURVEY_RADIUS)*scale));
        const x0 = area ? start(area.x) : first, x1 = area ? end(area.x) : GRID;
        const z0 = area ? start(area.z) : first, z1 = area ? end(area.z) : GRID;
        for (let z = z0; z < z1; z += step) {
          for (let x = x0; x < x1; x += step) {
            const index = z * GRID + x;
            if (known(index)) continue;
            const point = positionOf(index);
            if (point.x ** 2 + point.z ** 2 > radius ** 2) continue;
            if (area && (point.x-area.x)**2 + (point.z-area.z)**2 > SURVEY_RADIUS**2) continue;
            const distance = (pos.x - point.x) ** 2 + (pos.z - point.z) ** 2;
            if (distance >= best || (step > 1 && distance < minDistance ** 2)) continue;
            if (reserved.some((other) => (other.x - point.x) ** 2 + (other.z - point.z) ** 2 < range ** 2)) continue;
            nearest = point;
            best = distance;
          }
        }
        if (nearest) return nearest;
      }
      return undefined;
    },
    encode: () => btoa(String.fromCharCode(...cells)),
    scan(pos: { x: number; z: number }, range: number) {
      const cx = GRID / 2 + pos.x * scale - 0.5;
      const cy = GRID / 2 + pos.z * scale - 0.5;
      const r = range * scale;
      for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(GRID - 1, cy + r); y++) {
        const dx = Math.sqrt(r * r - (y - cy) ** 2);
        for (let x = Math.max(0, Math.ceil(cx - dx)); x <= Math.min(GRID - 1, cx + dx); x++) {
          const index = y * GRID + x;
          const bit = 1 << (index & 7);
          if (cells[index >> 3] & bit) continue;
          cells[index >> 3] |= bit;
          revision++;
        }
      }
    },
  };
}

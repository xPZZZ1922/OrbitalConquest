export const FORMATIONS = ["loose", "line", "wedge", "column", "circle", "escort"] as const;
export type Formation = typeof FORMATIONS[number];
export const STANCES = ["defensive", "aggressive", "passive", "hold", "patrol"] as const;
export type Stance = typeof STANCES[number];

export type MapPoint = { x: number; z: number };

const SPACING = 0.85;

export function formationPositions(
  formation: Formation,
  origin: MapPoint,
  destination: MapPoint,
  count: number,
): MapPoint[] {
  const dx = destination.x - origin.x;
  const dz = destination.z - origin.z;
  const distance = Math.hypot(dx, dz);
  const forward = distance > 0 ? { x: dx / distance, z: dz / distance } : { x: 0, z: -1 };
  if (count > 1 && (formation === "circle" || formation === "escort")) {
    const escorts = formation === "escort" ? count - 1 : count;
    const radius = Math.max(SPACING, escorts * SPACING / (2 * Math.PI));
    const heading = Math.atan2(forward.z, forward.x);
    return Array.from({ length: count }, (_, index) => {
      if (formation === "escort" && index === 0) return { ...destination };
      const slot = formation === "escort" ? index - 1 : index;
      const angle = heading + 2 * Math.PI * slot / escorts;
      return { x: destination.x + Math.cos(angle) * radius, z: destination.z + Math.sin(angle) * radius };
    });
  }
  return Array.from({ length: count }, (_, index) => {
    let side = 0;
    let depth = 0;
    const centered = index - (count - 1) / 2;
    if (formation === "line") side = centered;
    if (formation === "column") depth = -centered;
    if (formation === "wedge" && index > 0) {
      depth = -Math.ceil(index / 2);
      side = Math.abs(depth) * (index % 2 ? -1 : 1);
    }
    return {
      x: destination.x + (side * -forward.z + depth * forward.x) * SPACING,
      z: destination.z + (side * forward.x + depth * forward.z) * SPACING,
    };
  });
}

export function isFormation(value: unknown): value is Formation {
  return FORMATIONS.some((formation) => formation === value);
}

export function isStance(value: unknown): value is Stance {
  return STANCES.some((stance) => stance === value);
}

/** Only a completed, explicit order authorizes a strike, never proximity alone. */
export function canStrikeBase(order: number | undefined, baseIndex: number, moving: boolean, queued: number) {
  return order === baseIndex && !moving && queued === 0;
}

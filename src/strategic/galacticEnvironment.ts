/** Persistent physical phenomena, distinct from one-shot survey rewards. */
export interface Position {
  x: number;
  z: number;
}
export interface EnvironmentShip {
  mapPosition: Position;
  target: Position | null;
}
export type ZoneKind = "blackhole" | "temporal" | "emp" | "portal";
export interface GalacticZone {
  kind: ZoneKind;
  pos: Position;
  exit?: Position;
  radius: number;
}
export function galacticZones(stars: readonly Position[]): GalacticZone[] {
  return stars.flatMap((star, i) => {
    const pos = { x: star.x + 24, z: star.z - 28 };
    const kind: ZoneKind = (
      ["blackhole", "temporal", "emp", "portal"] as const
    )[i % 4];
    return [
      {
        kind,
        pos,
        radius: kind === "blackhole" ? 13 : 9,
        ...(kind === "portal"
          ? {
              exit: {
                x: stars[(i + 1) % stars.length].x + 30,
                z: stars[(i + 1) % stars.length].z,
              },
            }
          : {}),
      },
    ];
  });
}
export const zoneLabels = {
  blackhole: "Trou noir · gravité · alliages rares",
  temporal: "Faille temporelle · vitesse ×2",
  emp: "Champ IEM · vitesse ÷4",
  portal: "Portail instable",
};
export const zoneGlyphs = {
  blackhole: "◉",
  temporal: "◷",
  emp: "ϟ",
  portal: "◎",
};
/** Apply after normal travel. Pause is handled by the world update caller. */
export function createEnvironment(zones: readonly GalacticZone[]) {
  const previous = new WeakMap<EnvironmentShip, Position>();
  const cooldown = new WeakMap<EnvironmentShip, number>();
  return <T extends EnvironmentShip>(
    ships: readonly T[],
    dt: number,
    moved?: (ship: T) => void,
  ) => {
    if (!Number.isFinite(dt) || dt <= 0) return;
    for (const ship of ships) {
      let remaining = Math.max(0, (cooldown.get(ship) ?? 0) - dt);
      const p = ship.mapPosition,
        old = previous.get(ship);
      const { x, z } = p;
      for (const zone of zones) {
        const d = Math.hypot(p.x - zone.pos.x, p.z - zone.pos.z);
        if (d > zone.radius) continue;
        if (zone.kind === "blackhole" && d > 2) {
          const pull = Math.min(d - 2, dt * 2 * (1 - d / zone.radius));
          p.x += ((zone.pos.x - p.x) / d) * pull;
          p.z += ((zone.pos.z - p.z) / d) * pull;
        }
        if (
          old &&
          ship.target &&
          Math.hypot(p.x - old.x, p.z - old.z) < Math.max(1, dt * 30) &&
          (zone.kind === "temporal" || zone.kind === "emp")
        ) {
          const scale = zone.kind === "temporal" ? 1 : -0.75;
          p.x += (p.x - old.x) * scale;
          p.z += (p.z - old.z) * scale;
        }
        if (zone.kind === "portal" && zone.exit && d < 3 && !remaining) {
          p.x = zone.exit.x;
          p.z = zone.exit.z;
          remaining = 15;
        }
      }
      if (x !== p.x || z !== p.z) moved?.(ship);
      cooldown.set(ship, remaining);
      previous.set(ship, { x: p.x, z: p.z });
    }
  };
}

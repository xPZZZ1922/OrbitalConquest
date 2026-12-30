import { distance, resources } from "./frontiers.ts";
import type { Merchant } from "./expansion";
import type { MapPoint } from "./empire";
import type { CombatShip, DevelopTarget } from "./types";

export interface Corsairs extends MapPoint {
  warning: number;
  stolen: number;
}
export function marketPressure(
  ports: Pick<DevelopTarget, "storage" | "capacity">[],
  i: number,
  wars: number,
  piracy: number,
) {
  const stock = ports.reduce((n, p) => n + p.storage[resources[i]], 0);
  const capacity = ports.reduce((n, p) => n + p.capacity, 0);
  const fill = capacity ? Math.min(1, stock / capacity) : 0.5;
  return (
    1.3 -
    0.6 * fill +
    wars * (i === 3 ? 0.16 : 0.08) +
    0.04 * Math.min(5, piracy)
  );
}
export function convoyPoint(a: MapPoint, b: MapPoint, t: number) {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
export function pirateTick(
  route: Merchant,
  point: MapPoint,
  dt: number,
  guarded: boolean,
) {
  if (route.paused || dt <= 0) return;
  if (route.den) {
    if (route.den.warning <= 0) return;
    route.den.warning = Math.max(0, route.den.warning - dt);
    if (route.den.warning > 0) return;
    if (guarded) {
      delete route.den;
      route.safe = 90;
      return "repelled";
    }
    const lost = Math.ceil(route.amount / 2);
    route.amount -= lost;
    route.den.stolen += lost;
    return "robbed";
  }
  if (!route.amount || route.progress <= 0 || route.progress >= 1) return;
  route.safe = Math.max(0, (route.safe ?? 55) - dt);
  if (route.safe > 0) return;
  route.den = { x: point.x + 2, z: point.z + 2, warning: 10, stolen: 0 };
  return "ambush";
}
export function removeLine(
  routes: Merchant[],
  ships: CombatShip[],
  index: number,
) {
  if (!routes[index] || routes[index].amount || routes[index].den) return false;
  routes.splice(index, 1);
  for (const ship of ships) {
    if (ship.escort === index) delete ship.escort;
    else if (ship.escort !== undefined && ship.escort > index) ship.escort--;
  }
  return true;
}
export function isBlockaded(
  point: MapPoint,
  ships: Pick<CombatShip, "mapPosition" | "hp">[],
) {
  return (
    ships.filter((u) => u.hp > 0 && distance(u.mapPosition, point) <= 8)
      .length >= 3
  );
}

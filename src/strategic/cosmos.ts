import { distance } from "./frontiers.ts";

export type Point = { x: number; z: number };
export type Policy = "protect" | "teach" | "conquer" | "machine" | "habitat";
export type Cosmos = {
  settlements: Record<number, Policy>;
  ruins: number[];
  clouds: number[];
};
export function cosmos(raw?: Cosmos): Cosmos {
  const valid = (n: number) => Number.isSafeInteger(n) && n >= 0 && n < 10000;
  const list = (v: number[] | undefined) =>
    Array.isArray(v) ? [...new Set(v.filter(valid))] : [];
  const settlements: Record<number, Policy> = {};
  for (const [k, v] of Object.entries(raw?.settlements ?? {})) {
    if (
      valid(+k) &&
      ["protect", "teach", "conquer", "machine", "habitat"].includes(v)
    )
      settlements[+k] = v;
  }
  return {
    settlements,
    ruins: list(raw?.ruins).slice(0, 3),
    clouds: list(raw?.clouds),
  };
}
export const primitive = (index: number) => index % 8 === 2;
export const ancient = (index: number) => index % 6 === 1;
export function mist(suns: readonly Point[]) {
  return suns.map(({ x, z }, i) => ({
    x: x + Math.cos(i + 2) * 43,
    z: z + Math.sin(i + 2) * 43,
  }));
}
export const hidden = (clouds: Point[], p: Point) =>
  clouds.some((c) => distance(p, c) < 12);
export function surveyRuins(
  state: Cosmos,
  id: number,
  visible: boolean,
  ships: Point[],
  point: Point,
) {
  if (
    !visible ||
    !ancient(id) ||
    state.ruins.length >= 3 ||
    state.ruins.includes(id) ||
    !ships.some((s) => distance(s, point) < 5)
  )
    return false;
  state.ruins.push(id);
  return true;
}
export function orbit(
  center: Point,
  radius: number,
  phase: number,
  time: number,
) {
  const angle = phase + time / (5 + radius * 0.18);
  return {
    x: center.x + radius * Math.cos(angle),
    z: center.z + 0.65 * radius * Math.sin(angle),
  };
}
export function influence(state: Cosmos) {
  const policies = Object.values(state.settlements);
  return policies.reduce(
    (n, p) => n + (p === "protect" ? 5 : p === "teach" ? 10 : 0),
    0,
  );
}

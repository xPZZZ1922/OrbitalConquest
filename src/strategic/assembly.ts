import type { EmpireSave } from "./empire";
import type { Frontiers } from "./frontiers";

export const pairs = [
  [0, 1],
  [0, 2],
  [1, 2],
];
type Nations = EmpireSave["aliens"];
export function assembly() {
  return {
    reputation: [0, 0, 0],
    bonds: [0, 0, 0],
    subjects: [false, false, false],
    clock: 0,
    turn: 0,
    cooldown: 0,
    motion: -1,
    target: -1,
    yes: 0,
    total: 0,
    remaining: 0,
    tribute: 0,
    breaches: [0, 0, 0],
  };
}
export type Assembly = ReturnType<typeof assembly>;
const number = (x: number, min: number, max: number) =>
  Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : min;
export function restoreAssembly(raw?: Assembly) {
  const s = assembly();
  if (!raw) return s;
  for (let i = 0; i < 3; i++) {
    s.reputation[i] = number(raw.reputation?.[i] || 0, -100, 100);
    s.bonds[i] = number(raw.bonds?.[i] || 0, -2, 2);
    s.subjects[i] = raw.subjects?.[i] === true;
    s.breaches[i] = number(raw.breaches?.[i] || 0, 0, 3);
  }
  for (const k of [
    "clock",
    "turn",
    "cooldown",
    "yes",
    "total",
    "remaining",
    "tribute",
  ] as const)
    s[k] = number(raw[k], 0, 1e9);
  for (const k of ["motion", "target"] as const)
    s[k] = Math.floor(number(raw[k], -1, 2));
  return s;
}
export function reputation(s: Assembly, i: number, delta: number) {
  s.reputation[i] = number(s.reputation[i] + delta, -100, 100);
}
export function bond(s: Assembly, i: number, j: number) {
  return (
    s.bonds[pairs.findIndex((pair) => pair.includes(i) && pair.includes(j))] ??
    0
  );
}
export function vote(
  s: Assembly,
  f: Frontiers,
  voters: number[],
  target: number,
  motion: number,
) {
  if (s.cooldown > 0 || !voters.includes(target) || voters.length < 2)
    return false;
  s.motion = motion;
  s.target = target;
  s.total = voters.length + 1;
  s.yes = 1;
  for (const i of voters) {
    if (i === target) continue;
    const support =
      s.reputation[i] +
      ([1, 4].includes(f.relations[i]) ? 35 : 0) -
      bond(s, i, target) * 16 +
      (motion === 1 ? 15 : 0);
    if (f.relations[i] !== 2 && (s.subjects[i] || support >= 10)) s.yes++;
  }
  s.remaining = s.yes > s.total / 2 ? 120 : 0;
  s.cooldown = s.remaining || 45;
  return true;
}
export function submitEmpire(
  s: Assembly,
  f: Frontiers,
  i: number,
  defeated: boolean,
) {
  if (!defeated || f.relations[i] !== 2 || s.subjects[i]) return false;
  f.relations[i] = 0;
  s.subjects[i] = true;
  reputation(s, i, -20);
  return true;
}
export function congressTick(
  s: Assembly,
  f: Frontiers,
  n: Nations,
  dt: number,
) {
  if (dt <= 0 || !Number.isFinite(dt)) return;
  s.cooldown = Math.max(0, s.cooldown - dt);
  s.remaining = Math.max(0, s.remaining - dt);
  n.forEach((a, i) => {
    a.embargo = s.remaining > 0 && s.motion === 0 && s.target === i;
    a.frozen = s.remaining > 0 && s.motion === 1 && s.target === i;
    if (f.relations[i] === 2 || !a.claims.length) s.subjects[i] = false;
  });
  s.clock += dt;
  if (s.clock < 45) return;
  s.clock %= 45;
  s.turn++;
  n.forEach((a, i) => {
    if (!s.subjects[i]) return;
    const amount = Math.min(60, Math.floor((a.reserve ?? 0) * 0.15));
    f.credits += amount;
    s.tribute += amount;
    a.reserve = (a.reserve ?? 0) - amount;
  });
  pairs.forEach(([i, j], k) => {
    const a = n[i],
      b = n[j];
    if (!a?.claims.length || !b?.claims.length) return;
    const rival = j === 2 && (a.tech >= b.tech || b.claims.length >= 2);
    const commonEnemy = f.relations[i] === 2 && f.relations[j] === 2;
    const step =
      commonEnemy || !rival || (f.crisis > 0 && f.crisis < 4) ? 1 : -1;
    s.bonds[k] = number(s.bonds[k] + step, -2, 2);
    if (s.bonds[k] === -2) {
      const winner =
        (a.reserve ?? 0) + a.tech * 20 >= (b.reserve ?? 0) + b.tech * 20
          ? a
          : b;
      const loser = winner === a ? b : a;
      winner.reserve = Math.max(0, (winner.reserve ?? 0) - 30);
      loser.reserve = Math.max(0, (loser.reserve ?? 0) - 70);
      loser.blocked = Math.max(loser.blocked ?? 0, 10);
      if (loser.claims.length > 1 && loser.reserve === 0)
        winner.claims.push(loser.claims.pop()!);
    } else if (
      s.bonds[k] > 0 &&
      !a.embargo &&
      !b.embargo &&
      !a.blocked &&
      !b.blocked
    ) {
      const profit = 4 + a.tech + b.tech;
      a.reserve = (a.reserve ?? 0) + profit;
      b.reserve = (b.reserve ?? 0) + profit;
      if (s.bonds[k] === 2) {
        const donor = a.reserve > b.reserve ? a : b,
          recipient = donor === a ? b : a;
        const aid = Math.min(
          30,
          Math.floor(((donor.reserve ?? 0) - (recipient.reserve ?? 0)) / 4),
        );
        donor.reserve! -= aid;
        recipient.reserve! += aid;
      }
    }
  });
}
export function invasion(s: Assembly, n: Nations, wave: number) {
  for (const [i, a] of n.entries()) {
    if (!a.claims.length) continue;
    const cost = wave * 75;
    if ((a.reserve ?? 0) < cost) {
      a.blocked = Math.max(a.blocked ?? 0, 30);
      a.factories = Math.max(0, (a.factories ?? 0) - 1);
      s.breaches[i]++;
    }
    a.reserve = Math.max(0, (a.reserve ?? 0) - cost);
  }
}

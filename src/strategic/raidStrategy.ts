import type { RaidStrategy } from "./diplomacy";
import type { AiBase, DevelopTarget } from "./types";

/** Occasionally diverge from the leader's preference so no colony is permanently safe. */
export function chooseRaidTarget(
  strategy: RaidStrategy,
  home: DevelopTarget,
  targets: DevelopTarget[],
  predictedDamage: (target: DevelopTarget) => number,
  random = Math.random,
) {
  const colonies = targets.filter((target) => target !== home && target.graceMs <= 0);
  if (!colonies.length) return home;
  const eligible = [home, ...colonies];
  if (random() < 0.25) return eligible[Math.floor(random() * eligible.length)];
  if (strategy === "siege") return home;

  const candidates = strategy === "plunder" ? colonies : eligible;
  const score = strategy === "plunder"
    ? ({ storage }: DevelopTarget) => storage.minerals + storage.energy + storage.alloys + storage.tools
    : predictedDamage;
  const scores = candidates.map(score);
  const best = Math.max(...scores);
  const tied = candidates.filter((_, i) => scores[i] === best);
  return tied[Math.floor(random() * tied.length)];
}

/** Delay the next launch only. Existing raids keep flying and truces still freeze the countdown. */
export function delayRaid(base: AiBase | undefined, durationMs: number): boolean {
  if (!base?.alive || !Number.isFinite(durationMs) || durationMs <= 0) return false;
  base.raidCooldownMs += durationMs;
  return true;
}

export function raidDue(base: AiBase, elapsedMs: number, truce: boolean): boolean {
  if (truce) return false;
  base.raidCooldownMs = Math.max(0, base.raidCooldownMs - elapsedMs);
  return base.raidCooldownMs === 0;
}

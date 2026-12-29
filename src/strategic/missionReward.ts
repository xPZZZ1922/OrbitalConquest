import { depositTo, emptyStorage } from "./rules.ts";
import type { PlanetStorage } from "./types.ts";

export interface RewardDeposit {
  storage: PlanetStorage;
  stored: PlanetStorage;
  overflow: PlanetStorage;
}

/** Preview the new stock and account for each resource without touching the live economy. */
export function calculateRewardDeposit(
  storage: Readonly<PlanetStorage>,
  reward: Partial<PlanetStorage>,
  capacity: number
): RewardDeposit {
  const next = { ...storage };
  const stored = emptyStorage();
  const overflow = emptyStorage();
  for (const resource of ["minerals", "energy", "alloys", "tools"] as const) {
    const amount = Math.max(0, reward[resource] ?? 0);
    depositTo(next, resource, amount, capacity);
    stored[resource] = Math.min(amount, next[resource] - storage[resource]);
    overflow[resource] = amount - stored[resource];
  }
  return { storage: next, stored, overflow };
}

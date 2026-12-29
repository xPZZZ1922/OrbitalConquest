import test from "node:test";
import assert from "node:assert/strict";
import { LEADERS } from "../src/strategic/diplomacy.ts";
import { chooseRaidTarget, delayRaid, raidDue } from "../src/strategic/raidStrategy.ts";
import { emptyStorage } from "../src/strategic/rules.ts";

const planet = (tools: number, damage: number, graceMs = 0) => ({
  storage: { ...emptyStorage(), tools }, damage, graceMs,
});

test("each leader chooses a different priority on the same map and respects colony protection", () => {
  const home = planet(500, 2);
  const rich = planet(100, 0);
  const vulnerable = planet(10, 9);
  const protectedColony = planet(200, 12, 1);
  const targets = [home, rich, vulnerable, protectedColony];
  const choices = LEADERS.map(({ strategy }) =>
    chooseRaidTarget(strategy, home, targets, (p) => p.damage, () => 0.75));
  assert.deepEqual(choices, [home, rich, vulnerable]);
  for (const { strategy } of LEADERS) {
    assert.equal(chooseRaidTarget(strategy, home, [home, protectedColony], () => 0), home);
    assert.equal(chooseRaidTarget(strategy, home, targets, () => 0, () => 0), home);
  }
});

test("sabotage adds a delay only to the targeted base and the timer pauses during a truce", () => {
  const base = { alive: true, raidCooldownMs: 5000 };
  const other = { ...base };
  assert.equal(delayRaid(base, 10000), true);
  assert.equal(raidDue(other, 5000, false), true);
  assert.equal(raidDue(base, 5000, false), false);
  assert.equal(raidDue(base, 30000, true), false);
  assert.equal(base.raidCooldownMs, 10000);
  assert.equal(raidDue(base, 10000, false), true);
  assert.equal(raidDue({ ...base }, 1000, true), false);
  assert.equal(delayRaid(undefined, 10000), false);
  assert.equal(delayRaid({ ...base, alive: false }, 10000), false);
  assert.equal(delayRaid(base, -1), false);
});

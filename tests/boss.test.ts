import { test } from "node:test";
import assert from "node:assert/strict";
import { BOSSES, planMission } from "../src/mission/missions.ts";
import { LEADERS } from "../src/strategic/diplomacy.ts";

const context = { planetName: "X", specialization: "balanced", eraIndex: 5 } as const;

test("every enemy leader has a champion of their own, only met on assaults", () => {
  assert.equal(BOSSES.length, LEADERS.length);
  BOSSES.forEach((boss, leader) => {
    assert.equal(planMission({ ...context, kind: "assault", leader }).boss, boss);
  });
  assert.equal(planMission(context).boss, null);
  assert.equal(planMission(context).bossHealth, 0);
});

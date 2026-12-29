import { test } from "node:test";
import assert from "node:assert/strict";
import { interactionProgress, missionXp, PICKUP_MS, planMission } from "../src/mission/missions.ts";

test("sabotage sends guards to three relays without an assault boss", () => {
  const plan = planMission({ kind: "sabotage", planetName: "Test", specialization: "mining", eraIndex: 4, leader: 1 });
  assert.equal(plan.objective, "sabotage");
  assert.equal(plan.collectCount, 3);
  assert.equal(plan.waves, 1);
  assert.equal(plan.enemyCount, 6);
  assert.equal(plan.boss, null);
  assert.deepEqual(plan.reward, { minerals: 180, energy: 140, tools: 40 });
  assert.equal(missionXp(true, "sabotage"), 60);
});

test("sabotage requires three uninterrupted seconds at a relay", () => {
  const almost = interactionProgress(0, 2999, true, true);
  assert.ok(almost < PICKUP_MS);
  assert.equal(interactionProgress(almost, 1, true, true), PICKUP_MS);
  assert.equal(interactionProgress(almost, 1, false, true), 0);
  assert.equal(interactionProgress(almost, 1, false, false), 2997);
});

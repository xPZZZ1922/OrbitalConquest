import assert from "node:assert/strict";
import { test } from "node:test";
import { DATA_POSITION, INFILTRATION_POSTS, detectionRadius, extractedData, guardSpotsPlayer, planMission, pushOut } from "../src/mission/missions.ts";

test("each stealth level removes 10% of the base radius, up to three levels", () => {
  assert.equal(detectionRadius(), 3.2);
  assert.equal(detectionRadius(-1), detectionRadius(0));
  assert.equal(detectionRadius(4), detectionRadius(3));
  [3.2, 2.88, 2.56, 2.24].forEach((expected, level) => {
    const radius = detectionRadius(level);
    assert.ok(Math.abs(radius - expected) < 1e-10);
    assert.equal(guardSpotsPlayer(radius, false, radius), true);
    assert.equal(guardSpotsPlayer(radius + 0.01, false, radius), false);
    assert.equal(guardSpotsPlayer(radius, true, radius), false);
  });
});

test("the exit requires stolen data and a return to the starting circle", () => {
  assert.equal(extractedData(false, 0), false);
  assert.equal(extractedData(true, 2.1), false);
  assert.equal(extractedData(true, 2), true);
});

test("a guard needs both proximity and line of sight", () => {
  assert.equal(guardSpotsPlayer(3, true), false);
  assert.equal(guardSpotsPlayer(3, false), true);
  assert.equal(guardSpotsPlayer(4, false), false);
});

test("a quiet route to the data and back avoids guards and solid props", () => {
  const plan = planMission({ kind: "infiltration", planetName: "Test", specialization: "balanced", eraIndex: 2 });
  assert.equal(plan.objective, "infiltration");
  assert.equal(plan.enemyCount, INFILTRATION_POSTS.length);
  assert.equal(plan.collectCount, 1);
  assert.equal(plan.waves, 1);
  const route = [[0, 0], [-4, 5], [-2, 10], DATA_POSITION] as const;
  for (let leg = 1; leg < route.length; leg++) {
    const [x0, z0] = route[leg - 1];
    const [x1, z1] = route[leg];
    for (let i = 0; i <= 100; i++) {
      const x = x0 + (x1 - x0) * i / 100;
      const z = z0 + (z1 - z0) * i / 100;
      assert.deepEqual(pushOut(x, z, 0.6, plan.scenery.props), { x, z });
      for (const [gx, gz] of INFILTRATION_POSTS) {
        assert.equal(guardSpotsPlayer(Math.hypot(gx - x, gz - z), false), false);
      }
    }
  }
});

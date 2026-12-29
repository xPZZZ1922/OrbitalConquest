import { test } from "node:test";
import assert from "node:assert/strict";
import { planMission, type MissionContext } from "../src/mission/missions.ts";

const context: MissionContext = { planetName: "Test", specialization: "mining", eraIndex: 2 };

test("each biome changes the terrain and one expedition rule while preserving the planet mission", () => {
  const base = planMission(context);
  assert.equal(base.conditions, undefined);
  const soils = new Set<string>();
  for (const [biome, effect, multiplier] of [
    ["volcanic", "weaponCooldown", 1.15],
    ["oceanic", "walkSpeed", 0.85],
    ["glacial", "dashDistance", 1.25],
    ["desert", "projectileSpeed", 0.75],
  ] as const) {
    const plan = planMission({ ...context, biome, kind: "expedition" });
    assert.ok(plan.conditions);
    assert.equal(plan.conditions[effect], multiplier);
    assert.ok(plan.briefing.includes(plan.conditions.hint));
    assert.equal(plan.objective, base.objective);
    assert.deepEqual(plan.reward, base.reward);
    assert.deepEqual(plan.scenery.props, base.scenery.props);
    soils.add(plan.ground);
  }
  assert.equal(soils.size, 4);
  assert.equal(planMission({ ...context, biome: "oceanic" }).conditions?.walkSpeed, 0.85);
});

test("biomes do not alter other ground missions or space combat", () => {
  for (const kind of ["assault", "sabotage", "infiltration", "incursion", "space"] as const) {
    assert.deepEqual(planMission({ ...context, kind, biome: "glacial" }), planMission({ ...context, kind }));
  }
});

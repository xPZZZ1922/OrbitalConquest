import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultBuildings, reconcileBuildings } from "../src/strategic/config.ts";
import { buildingCost, buildingEffect, buildingLevel, buildingToolsCost, raidOutcome } from "../src/strategic/rules.ts";

test("older settlements gain an unbuilt satellite with standard construction and upgrade costs", () => {
  const buildings = reconcileBuildings(createDefaultBuildings().filter((b) => b.id !== "satellite"));
  const satellite = buildings.find((b) => b.id === "satellite");
  assert.ok(satellite);
  assert.equal(satellite.level, 0);
  assert.equal(buildingCost(satellite), 175);
  assert.equal(buildingToolsCost(satellite), 0);
  assert.equal(buildingEffect(buildings, satellite.id, "balanced", true, 30), "+8 de tir contre les raids");
  satellite.level++;
  assert.ok(buildingCost(satellite) > 175);
  assert.equal(buildingToolsCost(satellite), 8);
  assert.equal(buildingLevel(reconcileBuildings(buildings), satellite.id), 1);
});

test("local satellites combine with flak and stop firing while damaged", () => {
  const buildings = createDefaultBuildings();
  const satellite = buildings.find((b) => b.id === "satellite");
  assert.ok(satellite);
  const raid = (flak = 0) => raidOutcome({
    raiderPower: 14, minefield: 0, shield: 0, defenders: 0, flak,
    satellite: buildingLevel(buildings, "satellite"),
  });
  satellite.level = 1;
  assert.equal(raid().damage, 6);
  assert.equal(raid(1).repelled, true);
  satellite.level++;
  assert.equal(raid().repelled, true);
  satellite.damaged = true;
  assert.equal(raid().damage, 14);
});

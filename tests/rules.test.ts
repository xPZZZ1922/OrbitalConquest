import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildingCost,
  buildingToolsCost,
  computeProduction,
  depositTo,
  distributeDamage,
  emptyStorage,
  formatMs,
  missionCooldownRemaining,
  raidOutcome,
  sackStorage,
  spendFrom,
} from "../src/strategic/rules.ts";
import type { PlanetBuilding } from "../src/strategic/types.ts";

const building = (id: string, level: number): PlanetBuilding => ({ id, level, name: id, icon: "", baseCost: 100, costGrowth: 1.5 });
const noDefense = { minefield: 0, flak: 0, shield: 0, defenders: 0 };

test("spendFrom refuses without touching the stock", () => {
  const storage = { minerals: 50, energy: 0, alloys: 0, tools: 0 };
  assert.equal(spendFrom(storage, { minerals: 60 }), false);
  assert.equal(storage.minerals, 50);
  assert.equal(spendFrom(storage, { minerals: 50 }), true);
  assert.equal(storage.minerals, 0);
});

test("depositTo caps at capacity and never shrinks an overfull stock", () => {
  const storage = emptyStorage();
  depositTo(storage, "minerals", 500, 300);
  assert.equal(storage.minerals, 300);
  storage.energy = 400;
  depositTo(storage, "energy", 10, 300);
  assert.equal(storage.energy, 400);
});

test("building costs grow with the level", () => {
  assert.equal(buildingCost(building("farm", 0)), 100);
  assert.equal(buildingCost(building("farm", 2)), 225);
  assert.equal(buildingToolsCost(building("farm", 0)), 0);
  assert.equal(buildingToolsCost(building("farm", 2)), 11);
});

test("production applies the planet specialization", () => {
  const buildings = [building("extractor", 2), building("generator", 1)];
  assert.deepEqual(computeProduction(buildings, "balanced", false), { minerals: 8, energy: 3, alloys: 0, tools: 2 });
  assert.equal(computeProduction(buildings, "mining", true).minerals, 12);
  assert.equal(computeProduction(buildings, "mining", true).alloys, 5);
  assert.equal(computeProduction(buildings, "energy", false).energy, 5);
});

test("fleet damage is focus fire", () => {
  assert.deepEqual(distributeDamage([30, 30, 30], 45), [0, 15, 30]);
  assert.deepEqual(distributeDamage([10], 100), [0]);
  assert.deepEqual(distributeDamage([10], 0), [10]);
});

test("raid outcome combines every defense", () => {
  assert.deepEqual(raidOutcome({ ...noDefense, raiderPower: 12 }), { effectivePower: 12, repelled: false, damage: 12 });
  assert.equal(raidOutcome({ ...noDefense, raiderPower: 12, defenders: 2 }).repelled, true);
  assert.equal(raidOutcome({ ...noDefense, raiderPower: 12, flak: 2 }).repelled, true);
  assert.equal(raidOutcome({ ...noDefense, raiderPower: 12, minefield: 3 }).repelled, true);
  assert.equal(raidOutcome({ ...noDefense, raiderPower: 25, shield: 1 }).damage, 15);
});

test("sacking removes 30 % of each stock", () => {
  const storage = { minerals: 100, energy: 10, alloys: 0, tools: 5 };
  sackStorage(storage);
  assert.deepEqual(storage, { minerals: 70, energy: 7, alloys: 0, tools: 3 });
});

test("cooldown and time formatting", () => {
  assert.equal(missionCooldownRemaining(5000, 2000), 3000);
  assert.equal(missionCooldownRemaining(1000, 2000), 0);
  assert.equal(formatMs(65_000), "1:05");
});

test("missiles support fleet assaults but cannot attack on their own", async () => {
  const { baseAssaultPower } = await import("../src/strategic/rules.ts");
  assert.equal(baseAssaultPower(0, 100), 0);
  assert.equal(baseAssaultPower(10, 0), 10);
  assert.equal(baseAssaultPower(10, 2), 16);
});

test("warehouse upgrades fit the current stock on moons, colonies and home", () => {
  const warehouse = building("warehouse", 7);
  assert.equal(buildingCost(warehouse, 1700), 1700);
  assert.equal(buildingToolsCost(warehouse), 26);
  assert.equal(buildingCost(warehouse, 2300), 1709);
  assert.equal(buildingCost(building("factory", 7), 1700), 1709);
  for (const initial of [220, 300, 900]) {
    for (let level = 0; level < 10; level++) {
      const capacity = initial + level * 200;
      const b = building("warehouse", level);
      const stock = { ...emptyStorage(), minerals: capacity, tools: capacity };
      assert.ok(spendFrom(stock, { minerals: buildingCost(b, capacity), tools: buildingToolsCost(b) }));
    }
  }
});

test("a damaged extractor keeps producing resources for its own repair", () => {
  const mine = building("extractor", 4);
  const healthy = computeProduction([mine], "mining", true);
  mine.damaged = true;
  const damaged = computeProduction([mine], "mining", true);
  assert.ok(damaged.minerals > 0);
  assert.equal(damaged.minerals, healthy.minerals / 2);
  assert.ok(damaged.tools > 0);
  assert.ok(damaged.alloys > 0);
  mine.damaged = false;
  assert.deepEqual(computeProduction([mine], "mining", true), healthy);
  assert.equal(computeProduction([{...mine,level:0,damaged:true}], "mining", true).minerals,0);
});

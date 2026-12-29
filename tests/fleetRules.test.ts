import test from "node:test";
import assert from "node:assert/strict";
import {
  DRILL_RANGE, FRIGATE_MAX_HP, FRIGATE_WEIGHT, REPAIR_HP_PER_TICK, REPAIR_RANGE,
  SCOUT_WATCH_RANGE, TROOP_DAMAGE_FACTOR, TROOP_LOOT_FACTOR, TROOP_RANGE,
  assaultSupport, drilledDeposits, fightingWeight, isSupportRole, maxHpOf, repairFleet, watchedBases,
} from "../src/strategic/fleetRules.ts";

const ship = (x: number, hp: number, frigate = false) => ({ mapPosition: { x, z: 0 }, hp, ...(frigate ? { frigate } : {}) });

test("a frigate is worth three fighters and carries more hull", () => {
  assert.equal(fightingWeight([{}, { frigate: true }, {}]), 2 + FRIGATE_WEIGHT);
  assert.equal(fightingWeight([]), 0);
  assert.equal(maxHpOf({}, 30), 30);
  assert.equal(maxHpOf({ frigate: true }, 30), FRIGATE_MAX_HP);
});

test("a repair ship mends the most damaged ship in range, up to full hull", () => {
  const fleet = [ship(0, 25), ship(1, 10), ship(REPAIR_RANGE + 1, 1)];
  const healed = repairFleet(fleet, [{ x: 0, z: 0 }], 30);
  assert.equal(healed, REPAIR_HP_PER_TICK);
  assert.deepEqual(fleet.map((s) => s.hp), [25, 10 + REPAIR_HP_PER_TICK, 1]);
  // Never beyond the maximum, and a frigate's maximum is its own.
  const full = [ship(0, 29), ship(0, FRIGATE_MAX_HP - 2, true)];
  repairFleet(full, [{ x: 0, z: 0 }, { x: 0, z: 0 }], 30);
  assert.deepEqual(full.map((s) => s.hp), [30, FRIGATE_MAX_HP]);
  assert.equal(repairFleet([ship(0, 30)], [{ x: 0, z: 0 }], 30), 0);
  assert.equal(repairFleet([ship(0, 5)], [], 30), 0);
});

test("a drill ship only works a discovered, mineable deposit within reach", () => {
  const bodies = [
    { pos: { x: 0, z: 0 }, mineable: true },
    { pos: { x: 10, z: 0 }, mineable: true },
    { pos: { x: 20, z: 0 }, mineable: false },
  ];
  const near = (x: number) => ({ x, z: 0 });
  assert.deepEqual(drilledDeposits([near(DRILL_RANGE - 0.1)], bodies, [true, true, true]), [bodies[0]]);
  assert.deepEqual(drilledDeposits([near(DRILL_RANGE + 0.5)], bodies, [true, true, true]), []);
  assert.deepEqual(drilledDeposits([near(0)], bodies, [false, true, true]), []);
  assert.deepEqual(drilledDeposits([near(20)], bodies, [true, true, true]), []);
  // Two drills on one deposit each bring something home.
  assert.equal(drilledDeposits([near(0), near(0.5)], bodies, [true, true, true]).length, 2);
});

test("support roles are recognised and nothing else", () => {
  for (const role of ["repair", "drill", "saboteur", "scout", "troop"]) assert.ok(isSupportRole(role));
  for (const value of ["radar", "combat", "", undefined, 3]) assert.ok(!isSupportRole(value));
});

test("a scout watches only the live enemy bases within its reach", () => {
  const bases = [
    { pos: { x: 0, z: 0 }, alive: true },
    { pos: { x: 3, z: 0 }, alive: false },
    { pos: { x: 40, z: 0 }, alive: true },
  ];
  assert.deepEqual(watchedBases([{ x: SCOUT_WATCH_RANGE - 1, z: 0 }], bases), [bases[0]]);
  assert.deepEqual(watchedBases([{ x: 100, z: 0 }], bases), []);
  assert.deepEqual(watchedBases([], bases), []);
  assert.equal(watchedBases([{ x: 0, z: 0 }, { x: 40, z: 1 }], bases).length, 2);
});

test("troop transports beside the target base soften and enrich a ground assault", () => {
  const target = { x: 10, z: 10 };
  const backed = assaultSupport([{ x: 10 + TROOP_RANGE - 0.5, z: 10 }], target);
  assert.deepEqual(backed, { backed: true, damageFactor: TROOP_DAMAGE_FACTOR, lootFactor: TROOP_LOOT_FACTOR });
  assert.ok(backed.damageFactor < 1 && backed.lootFactor > 1);
  assert.deepEqual(assaultSupport([{ x: 10 + TROOP_RANGE + 1, z: 10 }], target), { backed: false, damageFactor: 1, lootFactor: 1 });
  assert.equal(assaultSupport([], target).backed, false);
});

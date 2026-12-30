import test from "node:test";
import assert from "node:assert/strict";
import {
  scanFromShip, STANDARD_SCAN_RANGE, SCOUT_SCAN_RANGE,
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

test("a carrier weighs five fighters, holds more hull and mends the ships around it", async () => {
  const { CARRIER_HEAL_PER_TICK, CARRIER_HEAL_RANGE, CARRIER_MAX_HP, CARRIER_WEIGHT, carrierHeal } = await import("../src/strategic/fleetRules.ts");
  assert.equal(fightingWeight([{ carrier: true }, {}]), CARRIER_WEIGHT + 1);
  assert.equal(maxHpOf({ carrier: true }, 30), CARRIER_MAX_HP);
  const fleet = [{ ...ship(0, CARRIER_MAX_HP), carrier: true }, ship(CARRIER_HEAL_RANGE - 1, 10), ship(CARRIER_HEAL_RANGE + 5, 10), ship(0.5, 30)];
  assert.equal(carrierHeal(fleet, 30), CARRIER_HEAL_PER_TICK);
  assert.deepEqual(fleet.map((s) => s.hp), [CARRIER_MAX_HP, 10 + CARRIER_HEAL_PER_TICK, 10, 30]);
});

test("interceptors by the target cut a raid's damage, but never below half", async () => {
  const { INTERCEPT_DAMAGE_FACTOR, INTERCEPT_MIN_FACTOR, INTERCEPT_RANGE, interceptFactor } = await import("../src/strategic/fleetRules.ts");
  const at = (x: number) => ({ x, z: 0 });
  assert.equal(interceptFactor([], at(0)), 1);
  assert.equal(interceptFactor([at(INTERCEPT_RANGE - 1)], at(0)), INTERCEPT_DAMAGE_FACTOR);
  assert.equal(interceptFactor([at(INTERCEPT_RANGE + 1)], at(0)), 1);
  assert.equal(interceptFactor([at(0), at(1), at(2), at(3)], at(0)), INTERCEPT_MIN_FACTOR);
});

test("jammers give raids a growing, capped chance to miss", async () => {
  const { JAM_MAX_CHANCE, JAM_MISS_CHANCE, JAM_RANGE, jamChance } = await import("../src/strategic/fleetRules.ts");
  const at = (x: number) => ({ x, z: 0 });
  assert.equal(jamChance([], at(0)), 0);
  assert.equal(jamChance([at(1)], at(0)), JAM_MISS_CHANCE);
  assert.equal(jamChance([at(JAM_RANGE + 1)], at(0)), 0);
  assert.equal(jamChance([at(0), at(1), at(2)], at(0)), JAM_MAX_CHANCE);
});

test("only a mine layer with mines left, within range, covers a planet", async () => {
  const { MINE_RANGE, coveringMines } = await import("../src/strategic/fleetRules.ts");
  const layer = (x: number, charges?: number) => ({ mapPosition: { x, z: 0 }, charges });
  const empty = layer(0, 0), far = layer(MINE_RANGE + 2, 3), ready = layer(1, 2);
  assert.equal(coveringMines([empty, far, ready], { x: 0, z: 0 }), ready);
  assert.equal(coveringMines([empty, far], { x: 0, z: 0 }), undefined);
  assert.equal(coveringMines([layer(0)], { x: 0, z: 0 }), undefined);
});

test("mobile yards next to a planet shorten its builds, to a floor", async () => {
  const { BUILDER_MIN_FACTOR, BUILDER_RANGE, BUILDER_TIME_FACTOR, builderFactor } = await import("../src/strategic/fleetRules.ts");
  const at = (x: number) => ({ x, z: 0 });
  assert.equal(builderFactor([], at(0)), 1);
  assert.equal(builderFactor([at(1)], at(0)), BUILDER_TIME_FACTOR);
  assert.equal(builderFactor([at(BUILDER_RANGE + 1)], at(0)), 1);
  assert.equal(builderFactor([at(0), at(1), at(2)], at(0)), BUILDER_MIN_FACTOR);
});

test("an envoy extends a running truce, else lowers the tribute, else is not spent", async () => {
  const { DIPLOMAT_TRUCE_BONUS_MS, createDiplomacy, diplomatEffect, signTruce } = await import("../src/strategic/diplomacy.ts");
  const state = createDiplomacy();
  assert.equal(diplomatEffect(state), null);
  signTruce(state);
  const before = state.truceMs;
  assert.equal(diplomatEffect(state), "extended");
  assert.equal(state.truceMs, before + DIPLOMAT_TRUCE_BONUS_MS);
  state.stance = "hostile";
  assert.equal(diplomatEffect(state), "lowered");
  assert.equal(state.tributes, 0);
  assert.equal(diplomatEffect(state), null);
});

test("the new support roles are recognised", () => {
  for (const role of ["interceptor", "jammer", "diplomat", "minelayer", "builder"]) assert.ok(isSupportRole(role));
  assert.ok(!isSupportRole("carrier"));
});

test("the fleet bar counts each kind of ship and skips the empty ones", async () => {
  const { combatKind, fleetCounts } = await import("../src/strategic/fleetRules.ts");
  assert.deepEqual(fleetCounts([], 0, []), []);
  const counts = fleetCounts([{}, {}, { frigate: true }, { carrier: true }], 2, [{ role: "scout" }, { role: "repair" }, { role: "scout" }]);
  assert.deepEqual(counts, [
    { kind: "combat", count: 2 }, { kind: "frigate", count: 1 }, { kind: "carrier", count: 1 }, { kind: "radar", count: 2 },
    { kind: "repair", count: 1 }, { kind: "scout", count: 2 },
  ]);
  assert.equal(combatKind({ carrier: true, frigate: true }), "carrier");
});

test("exploration depends on actual ship position and preserves earlier discoveries", () => {
  const bodies = [{ pos: { x: 30, z: 40 } }, { pos: { x: 1, z: 0 } }];
  const known = [false, true];
  const reveals: number[] = [];
  const explore = (x: number, z: number) => scanFromShip({ x, z }, STANDARD_SCAN_RANGE, bodies, known, i => {
    known[i] = true;
    reveals.push(i);
  });
  explore(0, 0);
  explore(27, 37); // Outside the circle, though inside its bounding square.
  assert.deepEqual(reveals, []);
  explore(30, 36);
  explore(30, 40);
  explore(0, 0);
  assert.deepEqual(reveals, [0]);
  assert.deepEqual(known, [true, true]);
});

test("a scout sees beyond ordinary hulls but cannot chart distant bodies", () => {
  const bodies = [4, 7, 7.01].map(z => ({ pos: { x: 0, z } }));
  const visible = (range: number) => {
    const found: number[] = [];
    scanFromShip({ x: 0, z: 0 }, range, bodies, [false, false, false], i => found.push(i));
    return found;
  };
  assert.deepEqual(visible(STANDARD_SCAN_RANGE), [0]);
  assert.deepEqual(visible(SCOUT_SCAN_RANGE), [0, 1]);
});

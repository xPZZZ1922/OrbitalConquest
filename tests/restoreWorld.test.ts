import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { collectSaveData } from "../src/strategic/saveSnapshot.ts";
import { applySavedState } from "../src/strategic/restoreWorld.ts";

test("save and restore preserves a cargo route to a colony and combat waypoints", () => {
  const homeTarget = { key: "home" };
  const colony = { key: "planet-1", buildings: [], samples: 2 };
  const planet = { index: 1, name: "Iris", colonized: true, developTarget: colony };
  const cargo = {
    mapPosition: new Vector3(2, 0, -3),
    target: new Vector3(0, 0, 4),
    job: { from: homeTarget, to: colony, resource: "tools", amount: 7, carrying: 7, phase: "toDropoff" },
  };
  const fighter = { mapPosition: Vector3.Zero(), hp: 12, queue: [new Vector3(4, 0, 5)] };
  const snapshot = collectSaveData({ discovered: [], currentEraIndex: 2, alloysDiscovered: true }, {
    solarSystem: [], homeTarget, decorativePlanets: [planet], resourceNodeClaims: new Map(),
    fleet: { colonistShips: [], cargoShips: [cargo], combatShips: [fighter], radarShips: [] },
    enemy: { raiders: [], bases: [{ planetIndex: 2, power: 30, alive: true, raidCooldownMs: 112000, intelUntil: 180000 }], reinforced: () => false }, productionQueue: [],
  });
  const restoredHome = { key: "home" };
  const restoredColony = { key: "planet-1" };
  const targets = [restoredHome];
  const restoredCargo = { mapPosition: Vector3.Zero(), job: null, target: null };
  const restoredFighter = { mapPosition: Vector3.Zero() };
  const markers = [];
  const base = { raidCooldownMs: 45000 };
  applySavedState(JSON.parse(JSON.stringify(snapshot)), {
    enemy: { baseByIndex: new Map([[2, base]]) },
    homeTarget: restoredHome, allDevelopTargets: targets,
    decorativePlanets: [{ index: 1, nameLabel: {}, developTarget: restoredColony }],
    markPlanetColonized: (p) => targets.push(p.developTarget),
    fleet: { spawnCargoShip: () => restoredCargo, spawnCombatShip: () => restoredFighter },
    placeMarker: (ship) => markers.push(ship),
  });
  assert.deepEqual(markers, [restoredCargo, restoredFighter]);
  assert.equal(base.raidCooldownMs, 112000);
  assert.equal(base.intelUntil, 180000);
  assert.equal(restoredColony.samples, 2);
  assert.deepEqual(restoredCargo.mapPosition, cargo.mapPosition);
  assert.deepEqual(restoredCargo.target, cargo.target);
  assert.equal(restoredCargo.job.from, restoredHome);
  assert.equal(restoredCargo.job.to, restoredColony);
  assert.equal(restoredCargo.job.carrying, 7);
  assert.deepEqual(restoredFighter.queue, fighter.queue);
  assert.equal(restoredFighter.hp, 12);
});

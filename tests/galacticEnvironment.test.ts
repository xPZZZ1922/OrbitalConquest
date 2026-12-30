import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createEnvironment,
  galacticZones,
} from "../src/strategic/galacticEnvironment.ts";

test("galaxy phenomena have stable types and portal destinations", () => {
  const stars = Array.from({ length: 5 }, (_, i) => ({ x: i * 340, z: 0 }));
  const zones = galacticZones(stars);
  assert.deepEqual(
    zones.map((z) => z.kind),
    ["blackhole", "temporal", "emp", "portal", "blackhole"],
  );
  assert.deepEqual(zones[3].exit, { x: 1390, z: 0 });
});
test("black holes pull ships but pause leaves positions untouched", () => {
  const step = createEnvironment([
    { kind: "blackhole", pos: { x: 0, z: 0 }, radius: 13 },
  ]);
  const ship = { mapPosition: { x: 8, z: 0 }, target: null };
  step([ship], 0);
  assert.equal(ship.mapPosition.x, 8);
  step([ship], 1);
  assert.ok(ship.mapPosition.x < 8);
  assert.ok(ship.mapPosition.x >= 2);
});
test("EMP slows travel and portals cannot immediately bounce", () => {
  const ship = { mapPosition: { x: 0, z: 0 }, target: { x: 50, z: 0 } };
  const step = createEnvironment([
    { kind: "emp", pos: { x: 0, z: 0 }, radius: 9 },
  ]);
  step([ship], 1);
  ship.mapPosition.x = 4;
  step([ship], 1);
  assert.equal(ship.mapPosition.x, 1);
  const portal = createEnvironment([
    { kind: "portal", pos: { x: 0, z: 0 }, exit: { x: 20, z: 0 }, radius: 9 },
    { kind: "portal", pos: { x: 20, z: 0 }, exit: { x: 0, z: 0 }, radius: 9 },
  ]);
  ship.mapPosition.x = 0;
  portal([ship], 1);
  assert.equal(ship.mapPosition.x, 20);
  portal([ship], 1);
  assert.equal(ship.mapPosition.x, 20);
});

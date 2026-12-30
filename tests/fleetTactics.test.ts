import assert from "node:assert/strict";
import { test } from "node:test";
import { createExploration } from "../src/strategic/exploration.ts";
import { canStrikeBase, formationPositions } from "../src/strategic/fleetTactics.ts";

test("line and column formation slots face the direction of travel", () => {
  const origin = { x: 0, z: 0 };
  const destination = { x: 10, z: 0 };
  const line = formationPositions("line", origin, destination, 3);
  const column = formationPositions("column", origin, destination, 3);
  assert(line.every(({ x }) => x === 10));
  assert(column.every(({ z }) => z === 0));
  assert.equal(new Set(line.map(({ z }) => z)).size, 3);
  assert.equal(new Set(column.map(({ x }) => x)).size, 3);
});

test("escort places the protected ship inside the other ships", () => {
  const origin = { x: 0, z: 0 };
  const destination = { x: 10, z: 0 };
  const [protectedShip, ...escorts] = formationPositions("escort", origin, destination, 5);
  assert.deepEqual(protectedShip, destination);
  assert(escorts.every(({ x, z }) => Math.abs(Math.hypot(x - 10, z) - 0.85) < 1e-10));
  assert(formationPositions("circle", origin, destination, 5).every(({ x, z }) => Math.hypot(x - 10, z) > 0));
});

test("auto-exploration skips charted or reserved destinations and stops at the map edge", () => {
  const origin = { x: 0, z: 0 };
  const survey = createExploration(15);
  survey.scan(origin, 5);
  const first = survey.nearestUnknown(origin, 5, []);
  assert(first);
  assert(!survey.isCharted(first));
  const second = survey.nearestUnknown(origin, 5, [first]);
  assert(second);
  assert(Math.hypot(first.x - second.x, first.z - second.z) >= 5);
  assert(Math.hypot(second.x, second.z) <= 15);
  survey.scan(origin, 15);
  assert.equal(survey.nearestUnknown(origin, 5, []), undefined);
});

test("arriving at a hostile planet without a matching attack order never authorizes fire", () => {
  assert.equal(canStrikeBase(undefined, 4, false, 0), false);
  assert.equal(canStrikeBase(3, 4, false, 0), false);
  assert.equal(canStrikeBase(4, 4, true, 0), false);
  assert.equal(canStrikeBase(4, 4, false, 1), false);
  assert.equal(canStrikeBase(4, 4, false, 0), true);
  assert.equal(canStrikeBase(0, 0, false, 0), true);
});

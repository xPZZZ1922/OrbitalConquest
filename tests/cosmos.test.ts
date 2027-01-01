import test from "node:test";
import assert from "node:assert/strict";
import {
  cosmos,
  hidden,
  mist,
  orbit,
  influence,
  surveyRuins,
} from "../src/strategic/cosmos.ts";

test("ruins require discovery and a real ship, then pay once each", () => {
  const state = cosmos(),
    point = { x: 0, z: 0 };
  assert.equal(surveyRuins(state, 1, false, [point], point), false);
  assert.equal(surveyRuins(state, 1, true, [], point), false);
  assert.equal(surveyRuins(state, 1, true, [{ x: 6, z: 0 }], point), false);
  assert.equal(surveyRuins(state, 1, true, [point], point), true);
  const loaded = cosmos(JSON.parse(JSON.stringify(state)));
  assert.equal(surveyRuins(loaded, 1, true, [point], point), false);
  assert.equal(surveyRuins(loaded, 7, true, [point], point), true);
  assert.equal(surveyRuins(loaded, 13, true, [point], point), true);
  assert.equal(surveyRuins(loaded, 19, true, [point], point), false);
});
test("a nebula hides ships inside its perimeter only", () => {
  const clouds = mist([{ x: 0, z: 0 }]);
  assert.ok(hidden(clouds, clouds[0]));
  assert.ok(!hidden(clouds, { x: 0, z: 0 }));
});
test("planetary and lunar motion depends on simulated time and does not move tactical positions", () => {
  const sun = { x: 5, z: 3 };
  const planet = orbit(sun, 16, 0, 0);
  assert.deepEqual(planet, { x: 21, z: 3 });
  assert.deepEqual(orbit(planet, 4, 0, 0), { x: 25, z: 3 });
  assert.notDeepEqual(orbit(sun, 16, 0, 1), planet);
  assert.deepEqual(sun, { x: 5, z: 3 });
});
test("only peaceful primitive policies return credit income", () => {
  const state = cosmos();
  state.settlements = {
    2: "protect",
    10: "teach",
    18: "conquer",
    3: "machine",
  };
  assert.equal(influence(cosmos(state)), 15);
});

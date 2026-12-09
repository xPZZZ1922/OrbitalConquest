import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createIncursionState,
  FIRST_INCURSION_MS,
  INCURSION_DURATION_MS,
  INCURSION_INTERVAL_MS,
  tickIncursion,
} from "../src/strategic/incursions.ts";
import { buildingEffect } from "../src/strategic/rules.ts";
import { createDefaultBuildings } from "../src/strategic/config.ts";
import { advanceObjectives, OBJECTIVES, type ObjectiveSnapshot } from "../src/strategic/objectives.ts";

const nothing: ObjectiveSnapshot = {
  nodesClaimed: 0,
  farmLevel: 0,
  extractorLevel: 0,
  eraIndex: 0,
  missionsWon: 0,
  shipsBuilt: 0,
  planetsColonized: 0,
  aiBasesDestroyed: 0,
};

test("an incursion starts, expires if ignored, then waits for the next one", () => {
  const state = createIncursionState();
  assert.equal(tickIncursion(state, FIRST_INCURSION_MS - 1, true), null);
  assert.equal(tickIncursion(state, 1, true), "started");
  assert.equal(tickIncursion(state, INCURSION_DURATION_MS, true), "expired");
  assert.equal(state.remainingMs, 0);
  assert.equal(state.nextInMs, INCURSION_INTERVAL_MS);
});

test("incursions stop once disabled", () => {
  const state = { nextInMs: 0, remainingMs: 5000 };
  assert.equal(tickIncursion(state, 10_000, false), null);
  assert.equal(state.remainingMs, 0);
});

test("objectives complete in order only", () => {
  assert.equal(advanceObjectives(0, { ...nothing, farmLevel: 3 }).index, 0);
  const result = advanceObjectives(0, { ...nothing, nodesClaimed: 2, farmLevel: 1 });
  assert.equal(result.index, 2);
  assert.equal(result.completed.length, 2);
  assert.equal(advanceObjectives(OBJECTIVES.length, nothing).completed.length, 0);
});

test("each building card announces what the next level brings", () => {
  const buildings = createDefaultBuildings();
  assert.equal(buildingEffect(buildings, "habitat", "balanced", false, 30), "+2 citoyens maximum");
  assert.equal(buildingEffect(buildings, "extractor", "balanced", false, 30), "+120 minerais, +30 outils /min");
  assert.equal(buildingEffect(buildings, "factory", "balanced", false, 30), "Sans effet sans extracteur");
});

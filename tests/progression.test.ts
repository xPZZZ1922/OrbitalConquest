import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createIncursionState,
  FIRST_INCURSION_MS,
  INCURSION_DURATION_MS,
  INCURSION_INTERVAL_MS,
  tickIncursion,
} from "../src/strategic/incursions.ts";
import { aimAssist, isCovered, planMission, pushOut } from "../src/mission/missions.ts";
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

test("aim assist helps with near misses, never with enemies behind", () => {
  const eye = { x: 0, y: 3, z: -5 };
  const forward = { x: 0, y: -0.1, z: 1 };
  const player = { x: 0, y: 1, z: 0 };
  const hit = (enemy: { x: number; y: number; z: number }) => aimAssist(eye, forward, player, [enemy], 40);
  assert.equal(hit({ x: 0.3, y: 1, z: 3 }), 0); // at close range, below the crosshair
  assert.equal(hit({ x: 0, y: 1, z: -2 }), -1); // behind the character
  assert.equal(hit({ x: 6, y: 1, z: 10 }), -1); // well off to the side
  assert.equal(hit({ x: 0, y: 12, z: 20 }), -1); // far and far above
});

test("solid props stop walkers and shots, and never cover a starting position", () => {
  const rock = [{ file: "rock.glb", x: 0, z: 5, size: 2, solid: 1 }];
  assert.ok(isCovered({ x: 0, z: 0 }, { x: 0, z: 10 }, rock));
  assert.ok(!isCovered({ x: 3, z: 0 }, { x: 3, z: 10 }, rock));
  assert.equal(pushOut(0, 4.5, 0.5, rock).z, 3.5);

  const starts = [[0, 0], [10, 0], [-10, 5], [0, 14], [-6, -9], [9, -6], [13, 11], [0, 18], [0, 9], [-11, -3], [11, -9], [-4, 15]];
  const themes = ["balanced", "mining", "energy", "industrial", "agricultural"] as const;
  const plans = themes.map((specialization) => planMission({ planetName: "x", specialization, eraIndex: 0 }));
  for (const kind of ["incursion", "assault"] as const) plans.push(planMission({ planetName: "x", specialization: "balanced", eraIndex: 0, kind }));
  for (const plan of plans) {
    for (const [x, z] of starts) assert.deepEqual(pushOut(x, z, 0.45, plan.scenery.props), { x, z });
  }
});

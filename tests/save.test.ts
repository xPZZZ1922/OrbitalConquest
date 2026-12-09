import { test } from "node:test";
import assert from "node:assert/strict";

import { addMissionReward, parseSave } from "../src/strategic/save.ts";
import { MISSION_COOLDOWN_MS } from "../src/strategic/rules.ts";
import { planMission } from "../src/mission/missions.ts";
import type { SaveData } from "../src/strategic/types.ts";

const save = (): SaveData => ({
  version: 1,
  currentEraIndex: 0,
  alloysDiscovered: false,
  discovered: [],
  solarSystem: [],
  home: { buildings: [], storage: { minerals: 800, energy: 100, alloys: 0, tools: 0 }, capacity: 900 },
  planets: [],
  mineables: [],
  colonistShips: [],
});

test("parseSave rejects missing, corrupt and unknown-version data", () => {
  assert.equal(parseSave(null), null);
  assert.equal(parseSave("{oops"), null);
  assert.equal(parseSave(JSON.stringify({ version: 2 })), null);
  assert.equal(parseSave(JSON.stringify(save()))?.home.capacity, 900);
});

test("mission reward is capped and starts the cooldown", () => {
  const data = save();
  addMissionReward(data, { minerals: 150, energy: 50 }, 1000);
  assert.equal(data.home.storage.minerals, 900);
  assert.equal(data.home.storage.energy, 150);
  assert.equal(data.missionReadyAt, 1000 + MISSION_COOLDOWN_MS);
});

test("mission loot grows with the era and depends on the planet", () => {
  const early = planMission({ planetName: "A", specialization: "mining", eraIndex: 0 });
  const late = planMission({ planetName: "A", specialization: "mining", eraIndex: 4 });
  assert.equal(late.reward.minerals, early.reward.minerals * 2);
  assert.equal(early.objective, "collect");
  assert.equal(planMission({ planetName: "A", specialization: "agricultural", eraIndex: 0 }).objective, "survive");
});

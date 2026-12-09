import assert from "node:assert/strict";
import { test } from "node:test";
import { readRecords, recordWin, unlock } from "../src/strategic/achievements.ts";
import { commanderLevel, commanderStats, missionXp } from "../src/mission/missions.ts";
import { createDiplomacy, declareWar, signTruce, tickDiplomacy, tributeCost, TRUCE_MS } from "../src/strategic/diplomacy.ts";
import { readProfile, RULERS } from "../src/strategic/profile.ts";

test("older saves get the original ruler at normal difficulty", () => {
  assert.deepEqual(readProfile(undefined), { name: "Le Souverain", emblem: "crown", ruler: "sovereign", difficulty: "normal" });
  assert.equal(readProfile({ ruler: "warrior", name: "  " }).name, RULERS.warrior.defaultName);
});

test("a truce expires once, and each tribute costs more", () => {
  const state = createDiplomacy();
  const first = tributeCost(state).minerals;
  signTruce(state);
  assert.equal(tickDiplomacy(state, TRUCE_MS - 1), false);
  assert.equal(tickDiplomacy(state, 1), true);
  assert.equal(state.stance, "hostile");
  assert.equal(tickDiplomacy(state, 1000), false);
  assert.ok(tributeCost(state).minerals > first);
  const peacetime = tributeCost(state).minerals;
  declareWar(state);
  assert.equal(tributeCost(state).minerals, peacetime * 2);
});

test("achievements unlock once and only faster wins are recorded", () => {
  const records = readRecords("not json");
  const progress = { eraIndex: 1, planets: 1, shipsBuilt: 0, missionsWon: 0, raidsRepelled: 0, basesDestroyed: 0, tributes: 0, commanderLevel: 1, won: null };
  assert.deepEqual(unlock(records, progress).map((a) => a.id), ["bronze"]);
  assert.equal(unlock(records, progress).length, 0);
  assert.equal(recordWin(records, "normal", 5000), true);
  assert.equal(recordWin(records, "normal", 9000), false);
  assert.equal(records.bestMs.normal, 5000);
});

test("the commander levels up with experience and gets stronger", () => {
  assert.equal(commanderLevel(0), 1);
  assert.equal(commanderLevel(100), 2);
  assert.equal(commanderLevel(10_000), 5);
  assert.ok(commanderStats(5).maxHealth > commanderStats(1).maxHealth);
  assert.ok(missionXp(true, "assault") > missionXp(false, "assault"));
});

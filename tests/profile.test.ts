import assert from "node:assert/strict";
import { test } from "node:test";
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

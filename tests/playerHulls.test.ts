import test from "node:test";
import assert from "node:assert/strict";
import { firepower, HULL_STATS, isPlayerHull, PLAYER_HULLS, playerHull } from "../src/mission/playerHulls.ts";

test("hull choices trade strengths: similar firepower, different health and speed", () => {
  for (const id of PLAYER_HULLS) {
    assert.ok(Math.abs(firepower(id) - 1) < 0.1, id + " firepower");
  }
  assert.ok(HULL_STATS.heavy.health > 1 && HULL_STATS.heavy.speed < 1);
  assert.ok(HULL_STATS.scout.health < 1 && HULL_STATS.scout.speed > 1);
  assert.equal(HULL_STATS.balanced.health * HULL_STATS.balanced.speed * HULL_STATS.balanced.damage, 1);
});

test("an unknown or missing hull falls back to the balanced one", () => {
  assert.equal(playerHull(undefined), HULL_STATS.balanced);
  assert.equal(playerHull("tank"), HULL_STATS.balanced);
  assert.ok(isPlayerHull("heavy") && !isPlayerHull("tank") && !isPlayerHull(3));
});

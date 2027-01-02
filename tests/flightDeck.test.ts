import test from "node:test";
import assert from "node:assert/strict";
import { FlightDeck, LAUNCH, RECALL, FUEL, damageStage } from "../src/mission/flightDeck.ts";

test("recall during launch heads back without jumping or firing", () => {
  const deck = new FlightDeck();
  deck.toggle();
  deck.step(LAUNCH / 2);
  assert.equal(deck.distance, 0.5);
  deck.toggle();
  assert.equal(deck.phase, "recall");
  deck.step(RECALL / 2);
  assert.equal(deck.phase, "docked");
  assert.equal(deck.fuel, FUEL);
});

test("escort runs out of fuel, docks, refuels and redeploys", () => {
  const deck = new FlightDeck();
  deck.toggle();
  deck.step(LAUNCH);
  deck.step(FUEL + 1);
  assert.equal(deck.phase, "recall");
  assert.equal(deck.fuel, 0);
  deck.step(RECALL);
  deck.toggle();
  assert.equal(deck.phase, "docked");
  deck.step(3);
  deck.toggle();
  deck.step(LAUNCH);
  assert.equal(deck.phase, "escort");
  deck.step(2);
  deck.toggle();
  deck.step(RECALL);
  deck.step(FUEL);
  assert.equal(deck.fuel, FUEL);
});

test("hull damage ramps from sparks to smoke and fire, repair reverses it", () => {
  assert.deepEqual([1, .75, .5, .25, .1, .55, 1].map(damageStage), [0, 1, 2, 3, 3, 1, 0]);
});

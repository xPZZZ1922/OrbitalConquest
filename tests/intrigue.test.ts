import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attitude, claimSecret, federationActive, freshIntrigue, readIntrigue, spyTick, takePrisoner,
  GUARD_DURATION, SECRET_SITES, SPY_INTERVAL,
} from "../src/strategic/intrigue.ts";

test("old saves load and bad values are dropped", () => {
  assert.deepEqual(readIntrigue(undefined), freshIntrigue());
  const s = readIntrigue({ prisoners: [1, 7, -1], betrayals: [NaN, 2], claimed: [true] });
  assert.deepEqual(s.prisoners, [1]);
  assert.deepEqual(s.betrayals, [0, 2, 0]);
  assert.deepEqual(s.claimed, [true, false, false]);
});

test("a secret system needs its archive and is claimed once", () => {
  const s = freshIntrigue(), ships = [SECRET_SITES[0]];
  assert.equal(claimSecret(s, 0, ships), undefined);
  assert.equal(claimSecret(s, 1, ships), SECRET_SITES[0]);
  assert.equal(claimSecret(s, 1, ships), undefined);
});

test("spies steal unless a guard catches them", () => {
  const s = freshIntrigue();
  assert.equal(spyTick(s, SPY_INTERVAL, []), undefined);
  assert.deepEqual(spyTick(s, SPY_INTERVAL, [2]), { empire: 2, caught: false });
  s.guard = GUARD_DURATION;
  assert.deepEqual(spyTick(s, SPY_INTERVAL, [1]), { empire: 1, caught: true });
  assert.equal(takePrisoner(s, 0), 1);
  assert.deepEqual(s.prisoners, []);
});

test("AI remembers betrayals, and aid repairs them", () => {
  const s = freshIntrigue();
  s.betrayals = [1, 1, 1];
  assert.equal(attitude(s, 1).refuses, true);
  assert.equal(attitude(s, 2).price, 2);
  assert.equal(attitude(s, 0).price, 1.5);
  s.aids[1] = 2;
  assert.equal(attitude(s, 1).refuses, false);
});

test("a federation needs two member empires", () => {
  const s = freshIntrigue();
  s.federation = true;
  assert.equal(federationActive(s, [4, 0, 4]), true);
  assert.equal(federationActive(s, [4, 0, 2]), false);
});

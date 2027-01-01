import test from "node:test";
import assert from "node:assert/strict";
import {
  assembly,
  congressTick,
  vote,
  submitEmpire,
  restoreAssembly,
  invasion,
  reputation,
} from "../src/strategic/assembly.ts";
import { freshFrontiers } from "../src/strategic/frontiers.ts";
const nations = () =>
  [0, 1, 2].map((i) => ({ claims: [i], reserve: 200, tech: 2, factories: 2 }));
test("independent trade, alliances and wars change budgets without wiping the last claim", () => {
  const a = assembly(),
    f = freshFrontiers(),
    n = nations();
  for (let i = 0; i < 5; i++) congressTick(a, f, n, 45);
  assert.deepEqual(a.bonds, [2, -2, -2]);
  assert.ok(n[2].reserve < 200);
  assert.equal(n[2].claims.length, 1);
});
test("only contacted delegates vote, ties lose, and enacted sanctions expire across reload", () => {
  const a = assembly(),
    f = freshFrontiers(),
    n = nations();
  assert.equal(vote(a, f, [0], 0, 0), false);
  vote(a, f, [0, 1], 0, 0);
  assert.equal(a.remaining, 0);
  congressTick(a, f, n, 45);
  reputation(a, 1, 50);
  vote(a, f, [0, 1], 0, 0);
  const b = restoreAssembly(JSON.parse(JSON.stringify(a)));
  congressTick(b, f, n, 1);
  assert.equal(n[0].embargo, true);
  assert.equal(vote(b, f, [0, 1], 0, 1), false);
  congressTick(b, f, n, 119);
  assert.equal(n[0].embargo, false);
});
test("submission requires defeat at war, collects tribute once and preserves ownership", () => {
  const a = assembly(),
    f = freshFrontiers(),
    n = nations();
  assert.equal(submitEmpire(a, f, 0, true), false);
  f.relations[0] = 2;
  assert.equal(submitEmpire(a, f, 0, false), false);
  assert.ok(submitEmpire(a, f, 0, true));
  const old = f.credits;
  congressTick(a, f, n, 45);
  assert.equal(f.credits - old, 30);
  assert.deepEqual(n[0].claims, [0]);
  invasion(a, n, 3);
  assert.equal(n[0].factories, 1);
  assert.equal(a.breaches[0], 1);
});

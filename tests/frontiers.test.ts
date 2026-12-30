import test from "node:test";
import assert from "node:assert/strict";
import {
  freshFrontiers,
  readFrontiers,
  councilCycle,
  income,
  moduleDefense,
  fireFactor,
  trade,
  quote,
  learn,
  nearestSun,
} from "../src/strategic/frontiers.ts";

test("legacy map stays intact and campaign settings survive JSON", () => {
  assert.equal(readFrontiers(undefined, true).stars, false);
  const state = freshFrontiers();
  state.modules["planet-2"] = 7;
  assert.deepEqual(
    readFrontiers(JSON.parse(JSON.stringify(state)), true),
    state,
  );
  assert.equal(readFrontiers({ tax: 999, credits: NaN }).credits, 240);
  assert.equal(nearestSun({ x: 232, z: -95 }).name, "Altaïr");
});
test("branches require prior nodes and charge once", () => {
  const state = freshFrontiers();
  assert.equal(learn(state, 1), false);
  assert.equal(learn(state, 0), true);
  assert.equal(learn(state, 0), false);
  assert.equal(learn(state, 1), true);
  assert.equal(learn(state, 2), false);
  assert.equal(state.credits, 0);
  assert.equal(moduleDefense(state, "home"), 6);
});
test("market enforces storage limits, spreads and price pressure", () => {
  const s = freshFrontiers(),
    home = {
      capacity: 20,
      storage: { minerals: 0, energy: 0, tools: 0, alloys: 0 },
    };
  const price = quote(s, 0, true);
  assert.ok(trade(s, home, 0, true));
  assert.ok(quote(s, 0, true) > price);
  assert.equal(trade(s, home, 0, true), false);
  assert.ok(trade(s, home, 0, false));
  assert.ok(s.credits < 240);
  assert.equal(trade(s, home, 0, false), false);
});
test("unrest limits income, rebellion costs credits and resets morale", () => {
  const s = freshFrontiers();
  s.morale = 11;
  s.tax = 2;
  s.cycles = 4;
  s.event = 1;
  assert.equal(
    income(s, { energy: 80, minerals: 0, tools: 0, alloys: 0 }).energy,
    9,
  );
  assert.ok(councilCycle(s, 0));
  assert.equal(s.morale, 40);
  assert.equal(s.credits, 156);
});
test("defense modules stack and veteran flagships receive combat bonuses", () => {
  const s = freshFrontiers();
  s.modules.home = 7;
  assert.equal(moduleDefense(s, "home"), 32);
  assert.ok(
    fireFactor(s, { flagship: true, veterancy: 10, specialty: 1 } as Parameters<
      typeof fireFactor
    >[1]) > 2,
  );
});

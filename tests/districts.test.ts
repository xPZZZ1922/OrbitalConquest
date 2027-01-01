import test from "node:test";
import assert from "node:assert/strict";
import {
  buildService,
  staffed,
  town,
  emptyRegions,
  readRegions,
  districtOutput,
  bonuses,
  regionOf,
} from "../src/strategic/districts.ts";
import { systems } from "../src/strategic/frontiers.ts";
const port = (key: string, index = 0) =>
  ({ key, population: 10, mapPosition: systems[index] }) as any;
test("a regional capital supplies colonies of one system until occupied", () => {
  const regions = emptyRegions(),
    a = port("home"),
    b = port("planet-1"),
    c = port("planet-2", 1);
  regions.seats[regionOf(a)] = a.key;
  const income = (p: any, blocked = false) =>
    districtOutput(
      regions,
      p,
      { minerals: 100, tools: 100, alloys: 100, energy: 100 },
      () => blocked,
    );
  assert.equal(Math.round(income(b).minerals), 110);
  assert.equal(income(c).minerals, 100);
  assert.equal(income(b, true).minerals, 100);
});
test("migration releases excess assignments and duplicate services cannot charge twice", () => {
  const state = emptyRegions(),
    p = port("home"),
    d = town(state, p),
    budget = { credits: 200 };
  d.jobs = [3, 2, 2, 3];
  p.population = 6;
  assert.equal(staffed(town(state, p)), 6);
  assert.equal(buildService(d, 0, budget), true);
  assert.equal(buildService(d, 0, budget), false);
  assert.equal(budget.credits, 80);
  const restored = readRegions(JSON.parse(JSON.stringify(state)));
  assert.equal(bonuses(restored, p, () => false).growth, 1.4);
  assert.deepEqual(town(restored, p).jobs, [3, 2, 1, 0]);
});

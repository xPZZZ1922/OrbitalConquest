import test from "node:test";
import assert from "node:assert/strict";
import {
  embark,
  colonyTick,
  life,
  productivity,
} from "../src/strategic/colonyLife.ts";
const port = (key: string, population = 20) =>
  ({
    key,
    population,
    populationCap: 40,
    mapPosition: { x: key === "home" ? 0 : 100, z: 0 },
    storage: { tools: 100 },
    buildings: [{ level: 1, damaged: false }],
  }) as any;
test("passengers leave origin immediately and arrive only after travel", () => {
  const a = port("home"),
    b = port("planet-1", 0),
    s = { life: {}, passengers: [] as any[] };
  assert.equal(embark(s, a, b), true);
  assert.equal(a.population, 10);
  assert.equal(b.population, 0);
  colonyTick(s, [a, b], 10, () => 1);
  assert.equal(b.population, 0);
  assert.equal(s.passengers.length, 1);
  colonyTick(s, [a, b], 10, () => 1);
  assert.equal(b.population, 10);
  assert.equal(s.passengers.length, 0);
});
test("migration reserves destination capacity and retains people when full", () => {
  const a = port("home"),
    b = port("planet-1", 35),
    s = { life: {}, passengers: [] as any[] };
  embark(s, a, b);
  assert.equal(s.passengers[0].people, 5);
  assert.equal(embark(s, a, b), false);
  b.population = 40;
  colonyTick(s, [a, b], 30, () => 1);
  assert.equal(s.passengers[0].people, 5);
  b.population = 35;
  colonyTick(s, [a, b], 1, () => 1);
  assert.equal(b.population, 40);
  assert.equal(s.passengers.length, 0);
});
test("strikes reduce productivity, festivals recover happiness and disasters damage buildings", () => {
  const a = port("home"),
    s = { life: {}, passengers: [] as any[] };
  const v = life(s, "home");
  v.happiness = 30;
  assert.equal(productivity(v), 0.65);
  v.festival = 120;
  colonyTick(s, [a], 30, () => 1);
  assert.equal(v.happiness, 42);
  colonyTick(s, [a], 30, () => 0);
  assert.equal(v.disaster, 1);
  assert.equal(a.buildings[0].damaged, true);
});

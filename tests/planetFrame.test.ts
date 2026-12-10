import { test } from "node:test";
import assert from "node:assert/strict";
import { capitalSurfaceSvg, frameLook, frameSvg } from "../src/strategic/planetFrame.ts";

const defences = (level: number) => ["shield", "flak", "minefield", "missileBattery"].map((id) => building(id, level));
const building = (id: string, level: number, damaged = false) => ({ id, name: id, icon: "", level, damaged, baseCost: 1, costGrowth: 1 });

test("the colour follows defence levels and the shape follows the rest", () => {
  assert.deepEqual(frameLook([building("extractor", 0)]), { rank: 0, tier: 0, notches: 0 });
  assert.deepEqual(frameLook(defences(2)), { rank: 2, tier: 0, notches: 0 });
  assert.deepEqual(frameLook([building("extractor", 9), ...defences(4)]), { rank: 4, tier: 2, notches: 4 });
});

test("one missing or weak defence holds the colour back", () => {
  assert.equal(frameLook([building("flak", 10)]).rank, 0);
  const mixed = defences(3);
  mixed[0].level = 1;
  assert.equal(frameLook(mixed).rank, 1);
});

test("a damaged defence lowers the colour", () => {
  const hit = defences(4);
  hit[1].damaged = true;
  assert.equal(frameLook(hit).rank, 0);
});

test("only the capital is crowned", () => {
  const look = { rank: 0, tier: 0, notches: 0 };
  assert.ok(frameSvg(look, true).includes("#ffd98a"));
  assert.ok(!frameSvg(look, false).includes("#ffd98a"));
});

test("the capital shows what is built, and what is damaged", () => {
  assert.ok(!capitalSurfaceSvg([building("farm", 0)]).includes("<path"));
  assert.ok(capitalSurfaceSvg([building("farm", 2)]).includes("<circle"));
  const broken = capitalSurfaceSvg([building("farm", 2, true)]);
  assert.ok(broken.includes("#e8706a") && !broken.includes("<circle"));
});

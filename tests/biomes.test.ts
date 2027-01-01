import test from "node:test";
import assert from "node:assert/strict";
import { BIOMES, biomeAt, applyBiomeProduction } from "../src/strategic/biomes.ts";
import { computeProduction, buildingEffect } from "../src/strategic/rules.ts";

test("rare samples only improve active local output, including building previews", () => {
  const mine = { id: "extractor", level: 1 };
  const [volcanic, , glacial] = BIOMES;
  assert.equal(computeProduction([mine], "balanced", true, volcanic, 3).minerals, 8);
  assert.equal(computeProduction([mine], "balanced", false, glacial, 3).alloys, 0);
  assert.equal(computeProduction([{ ...mine, damaged: true }], "balanced", true, volcanic, 3).minerals, 5.5);
  assert.match(buildingEffect([{ ...mine, level: 0 }], "extractor", "balanced", false, 30, volcanic, 3), /240 minerais/);
});

test("saved coordinates keep their biome when planets are renamed and reordered", () => {
  const planets = [1.23, 2.23, 4.23, 6.23].map((x) => ({ x, z: -8.65 }));
  const loaded = JSON.parse(JSON.stringify(planets)).reverse();
  assert.deepEqual(loaded.map(({ x, z }) => biomeAt(x, z).id), ["volcanic", "oceanic", "glacial", "desert"]);
  assert.equal(biomeAt(-0, 15), biomeAt(0, 15));
});

test("each biome has a unique rare resource and a different pair of production modifiers", () => {
  assert.equal(new Set(BIOMES.map((b) => b.rareResource)).size, 4);
  assert.equal(new Set(BIOMES.map((b) => b.bonus)).size, 4);
  assert.equal(new Set(BIOMES.map((b) => b.penalty)).size, 4);
  const rates = Object.freeze({ minerals: 4, energy: 3, alloys: 0, tools: 1 });
  assert.deepEqual(BIOMES.map((biome) => applyBiomeProduction(rates, biome)), [
    { minerals: 5, energy: 2.25, alloys: 0, tools: 1 },
    { minerals: 4, energy: 3.75, alloys: 0, tools: 1 },
    { minerals: 4, energy: 3, alloys: 0, tools: 0.75 },
    { minerals: 3, energy: 3, alloys: 0, tools: 1.25 },
  ]);
});

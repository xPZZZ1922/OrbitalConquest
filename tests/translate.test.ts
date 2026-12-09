import { test } from "node:test";
import assert from "node:assert/strict";
import { ENGLISH } from "../src/core/english.ts";
import { createTranslator } from "../src/core/translate.ts";
import { CHAPTERS } from "../src/strategic/campaign.ts";
import { ACHIEVEMENTS } from "../src/strategic/achievements.ts";
import { LEADERS } from "../src/strategic/diplomacy.ts";
import { BOSSES } from "../src/mission/missions.ts";

const en = createTranslator(ENGLISH);

test("composed texts are translated piece by piece", () => {
  assert.equal(en("Fin de la trêve dans 1:20"), "Truce ends in 1:20");
  assert.equal(en("Stock (max 220) : 12 minerais · 3 énergie"), "Stock (max 220): 12 minerals · 3 energy");
  assert.equal(en("Payer un tribut : 200 minerais, 50 outils"), "Pay tribute: 200 minerals, 50 tools");
  assert.equal(en("Objectif 1/9\nRevendiquez 2 gisements"), "Objective 1/9\nClaim 2 deposits");
  assert.equal(en("« Hypothèse vérifiée. »"), "“Hypothesis confirmed.”");
  assert.equal(en("Kepler"), "Kepler");
});

test("every story, leader, boss and achievement text has an English version", () => {
  const texts = [
    ...CHAPTERS.flatMap((c) => [c.title, c.story, c.goal]),
    ...LEADERS.flatMap((l) => [l.title, ...Object.values(l.lines)]),
    ...BOSSES.flatMap((b) => [b.name, b.hint]),
    ...ACHIEVEMENTS.flatMap((a) => [a.label, a.hint]),
  ];
  assert.deepEqual(texts.filter((t) => en(t) === t && !Object.hasOwn(ENGLISH, t)), []);
});

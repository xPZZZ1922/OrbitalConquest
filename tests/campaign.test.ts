import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS, currentChapter } from "../src/strategic/campaign.ts";
import type { Progress } from "../src/strategic/achievements.ts";

const start: Progress = {
  eraIndex: 0,
  planets: 0,
  shipsBuilt: 0,
  missionsWon: 0,
  raidsRepelled: 0,
  basesDestroyed: 0,
  tributes: 0,
  commanderLevel: 1,
  won: null,
};

test("chapters open in order and never close again", () => {
  assert.equal(currentChapter(start, 0), 0);
  assert.equal(currentChapter({ ...start, planets: 3 }, 0), 0, "a later goal doesn't skip the story ahead");
  assert.equal(currentChapter({ ...start, eraIndex: 4 }, 0), 2);
  assert.equal(currentChapter(start, 3), 3);
});

test("a finished game reaches the epilogue", () => {
  const all = { ...start, eraIndex: 5, planets: 6, raidsRepelled: 2, basesDestroyed: 3, won: "normal" } as Progress;
  assert.equal(currentChapter(all, 0), CHAPTERS.length);
});

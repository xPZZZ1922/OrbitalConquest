import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateRewardDeposit } from "../src/strategic/missionReward.ts";
import { emptyStorage } from "../src/strategic/rules.ts";

test("a partial deposit reports the accepted loot and surplus independently per resource", () => {
  const stock = Object.freeze({ minerals: 90, energy: 15, alloys: 80, tools: 5 });
  const reward = Object.freeze({ minerals: 40, energy: 10, alloys: 20 });
  assert.deepEqual(calculateRewardDeposit(stock, reward, 100), {
    storage: { minerals: 100, energy: 25, alloys: 100, tools: 5 },
    stored: { minerals: 10, energy: 10, alloys: 20, tools: 0 },
    overflow: { minerals: 30, energy: 0, alloys: 0, tools: 0 },
  });
});

test("full and overfull stocks are preserved and reject all incoming loot", () => {
  const stock = { ...emptyStorage(), energy: 100, tools: 140 };
  const reward = { ...emptyStorage(), energy: 12, tools: 4 };
  assert.deepEqual(calculateRewardDeposit(stock, reward, 100), {
    storage: stock, stored: emptyStorage(), overflow: reward,
  });
});

test("no reward leaves no surplus or change in stock", () => {
  const stock = { ...emptyStorage(), minerals: 12 };
  assert.deepEqual(calculateRewardDeposit(stock, {}, 100), {
    storage: stock, stored: emptyStorage(), overflow: emptyStorage(),
  });
});

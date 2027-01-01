import { test } from "node:test";
import assert from "node:assert/strict";
import { damageBuildings, repairCost, totalRepairCost } from "../src/strategic/repairs.ts";
import { buildingLevel } from "../src/strategic/rules.ts";
import { reconcileBuildings } from "../src/strategic/config.ts";

const base = () => [
  { id: "extractor", name: "E", icon: "", level: 2, baseCost: 60, costGrowth: 1.5 },
  { id: "warehouse", name: "W", icon: "", level: 1, baseCost: 100, costGrowth: 1.5 },
  { id: "flak", name: "F", icon: "", level: 0, baseCost: 100, costGrowth: 1.5 },
];

test("only built, working buildings with an effect to lose get damaged", () => {
  const buildings = base();
  assert.deepEqual(damageBuildings(buildings, 5, () => 0).map((b) => b.id), ["extractor"]);
  assert.equal(damageBuildings(buildings, 5, () => 0).length, 0);
});

test("a damaged building does nothing until repaired, and keeps its level", () => {
  const buildings = base();
  damageBuildings(buildings, 1, () => 0);
  assert.equal(buildingLevel(buildings, "extractor"), 0);
  assert.equal(buildings[0].level, 2);
  buildings[0].damaged = false;
  assert.equal(buildingLevel(buildings, "extractor"), 2);
});

test("repairing all costs each damaged building plus the lost integrity", () => {
  const buildings = base();
  damageBuildings(buildings, 1, () => 0);
  assert.equal(repairCost(buildings[0]), 45);
  assert.equal(totalRepairCost(buildings, 10), 65);
});

test("damage survives a save", () => {
  const loaded = reconcileBuildings([{ ...base()[0], damaged: true }]);
  assert.equal(loaded.find((b) => b.id === "extractor")?.damaged, true);
});

test("repair protection survives save reconstruction and prevents another hit",()=>{
  const mine={...base()[0],repairGrace:180};
  const restored=reconcileBuildings([mine]);
  assert.equal(restored.find(b=>b.id==="extractor").repairGrace,180);
  assert.equal(damageBuildings(restored,1,()=>0).length,0);
});

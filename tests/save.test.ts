import { test } from "node:test";
import assert from "node:assert/strict";

import { parseSave, SAVE_KEY, storeImportedSave } from "../src/strategic/save.ts";
import { createExploration, GRID } from "../src/strategic/exploration.ts";
import { planMission } from "../src/mission/missions.ts";
import { collectSaveData } from "../src/strategic/saveSnapshot.ts";
import type { SaveData } from "../src/strategic/types.ts";

const save = (): SaveData => ({
  version: 1,
  currentEraIndex: 0,
  alloysDiscovered: false,
  discovered: [],
  solarSystem: [],
  home: { buildings: [], storage: { minerals: 800, energy: 100, alloys: 0, tools: 0 }, capacity: 900 },
  planets: [],
  mineables: [],
  colonistShips: [],
});

test("parseSave rejects missing, corrupt and unknown-version data", () => {
  assert.equal(parseSave(null), null);
  assert.equal(parseSave("{oops"), null);
  assert.equal(parseSave(JSON.stringify({ version: 2 })), null);
  assert.equal(parseSave(JSON.stringify(save()))?.home.capacity, 900);
});

test("parseSave rejects incomplete data and invalid nested state before scene initialization", () => {
  const { storage, capacity } = save().home;
  assert.equal(parseSave(JSON.stringify({ ...save(), home: { storage, capacity } })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), home: { ...save().home, storage: null } })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), mineables: undefined })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), planets: [null] })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), discovered: [true] })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), combatShips: [{ x: 0, z: 0, queue: {} }] })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), productionQueue: [null] })), null);
});

test("invalid imports preserve the active save and legacy imports back it up", () => {
  const current = JSON.stringify({ ...save(), currentEraIndex: 1 });
  const backup = `${SAVE_KEY}.beforeImport`;
  const values = new Map([[SAVE_KEY, current], [backup, "earlier backup"]]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const invalid = JSON.stringify({ ...save(), home: { storage: {} }, aiBases: [] });
  assert.equal(storeImportedSave(storage, invalid), false);
  assert.equal(storage.getItem(SAVE_KEY), current);
  assert.equal(storage.getItem(backup), "earlier backup");

  const legacy = JSON.stringify({
    ...save(),
    discovered: [false],
    solarSystem: [{ x: 12, z: 4, mineable: false, name: "A", kind: "planet", yieldType: "minerals" }],
    planets: [{ index: 0, colonized: true, name: "A", buildings: [], storage: save().home.storage }],
  });
  assert.equal(storeImportedSave(storage, legacy), true);
  assert.equal(storage.getItem(SAVE_KEY), legacy);
  assert.equal(storage.getItem(backup), current);
});

test("a scene snapshot survives JSON reload without runtime ship references", () => {
  const position = { x: 4, y: 0, z: 12 };
  const ship = { mapPosition: position, target: { x: 8, z: 9 }, mesh: {} };
  const snapshot = collectSaveData(
    { currentEraIndex: 0, alloysDiscovered: false, discovered: [true] },
    {
      solarSystem: [{ pos: position, mineable: false, name: "A", kind: "planet", yieldType: "minerals" }],
      homeTarget: save().home,
      decorativePlanets: [],
      resourceNodeClaims: new Map(),
      fleet: { colonistShips: [ship], cargoShips: [], combatShips: [], radarShips: [] },
      enemy: { raiders: [], bases: [], reinforced: () => false },
      productionQueue: [],
    } as unknown as Parameters<typeof collectSaveData>[1],
  );
  const restored = parseSave(JSON.stringify(snapshot));
  assert.deepEqual(restored?.colonistShips, [{ x: 4, z: 12, tx: 8, tz: 9 }]);
  assert.deepEqual(restored?.home, save().home);
  assert.deepEqual(restored?.discovered, [true]);
});

test("stealth upgrades and enemy vigilance survive validation within the supported levels", () => {
  const aiBases = [{ planetIndex: 0, power: 30, alive: true, alertUntil: 240000 }];
  const load = (stealthLevel: number) => parseSave(JSON.stringify({ ...save(), aiBases, stealthLevel }));
  assert.equal(load(3)?.stealthLevel, 3);
  assert.equal(load(3)?.aiBases?.[0].alertUntil, 240000);
  for (const invalid of [-1, 1.5, 4]) assert.equal(load(invalid), null);
});

test("base timers accept legacy saves and reject negative delays", () => {
  const base = { planetIndex: 0, power: 30, alive: true };
  const load = (raidCooldownMs?: number) => parseSave(JSON.stringify({ ...save(), aiBases: [{ ...base, raidCooldownMs }] }));
  assert.ok(load());
  assert.equal(load(112000)?.aiBases?.[0].raidCooldownMs, 112000);
  assert.equal(load(-1), null);
});

test("mission loot grows with the era and depends on the planet", () => {
  const early = planMission({ planetName: "A", specialization: "mining", eraIndex: 0 });
  const late = planMission({ planetName: "A", specialization: "mining", eraIndex: 4 });
  assert.equal(late.reward.minerals, early.reward.minerals * 2);
  assert.equal(early.objective, "collect");
  assert.equal(planMission({ planetName: "A", specialization: "agricultural", eraIndex: 0 }).objective, "survive");
});

test("incursions and assaults override the planet's usual mission", () => {
  const base = { planetName: "A", specialization: "agricultural" as const, eraIndex: 0 };
  assert.equal(planMission(base).bossHealth, 0);
  assert.equal(planMission({ ...base, kind: "incursion" }).objective, "eliminate");
  assert.ok(planMission({ ...base, kind: "assault" }).bossHealth > 0);
});

test("saves keep frigates and support ships, and older saves without them still load", () => {
  const modern = { ...save(), combatShips: [{ x: 1, z: 2, hp: 70, frigate: true }], supportShips: [{ x: 3, z: 4, role: "repair", queue: [{ x: 5, z: 6 }] }] };
  const parsed = parseSave(JSON.stringify(modern));
  assert.equal(parsed?.combatShips?.[0].frigate, true);
  assert.equal(parsed?.supportShips?.[0].role, "repair");
  assert.ok(parseSave(JSON.stringify({ ...save(), combatShips: [{ x: 0, z: 0, hp: 12 }] })));
  assert.equal(parseSave(JSON.stringify({ ...save(), supportShips: [{ x: 0, z: 0, role: "radar" }] })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), supportShips: [{ x: 0, z: 0 }] })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), combatShips: [{ x: 0, z: 0, frigate: "yes" }] })), null);
});

test("saves keep a carrier and a mine layer's charges, and reject malformed ones", () => {
  const modern = {
    ...save(),
    combatShips: [{ x: 1, z: 2, hp: 100, carrier: true }],
    supportShips: [{ x: 3, z: 4, role: "minelayer", charges: 2 }, { x: 0, z: 0, role: "jammer" }],
  };
  const parsed = parseSave(JSON.stringify(modern));
  assert.equal(parsed?.combatShips?.[0].carrier, true);
  assert.equal(parsed?.supportShips?.[0].charges, 2);
  assert.equal(parsed?.supportShips?.[1].charges, undefined);
  assert.equal(parseSave(JSON.stringify({ ...save(), supportShips: [{ x: 0, z: 0, role: "minelayer", charges: "3" }] })), null);
  assert.equal(parseSave(JSON.stringify({ ...save(), combatShips: [{ x: 0, z: 0, carrier: 1 }] })), null);
});

test("surveyed empty space survives a save without discovering any bodies", () => {
  const survey = createExploration(GRID / 2);
  const start = survey.encode();
  survey.scan({ x: 30, z: -20 }, 7);
  const area = survey.encode();
  assert.notEqual(area, start);
  survey.scan({ x: 30, z: -20 }, 7);
  assert.equal(survey.encode(), area);
  const loaded = parseSave(JSON.stringify({ ...save(), exploration: area }));
  assert.ok(loaded);
  assert.deepEqual(loaded.discovered, []);
  const restored = createExploration(GRID / 2, loaded.exploration);
  assert.equal(restored.encode(), area);
  const center = (GRID / 2 - 20) * GRID + GRID / 2 + 30;
  assert.equal(restored.known(center), true);
  assert.equal(restored.known(center + 7), false);
  assert.equal(restored.known(center + 5 * GRID + 5), false);
});

test("survey clips at map edges and rejects invalid save masks", () => {
  const survey = createExploration(GRID / 2);
  survey.scan({ x: GRID / 2, z: 0 }, 11);
  assert.equal(survey.known((GRID / 2 + 1) * GRID - 1), true);
  assert.equal(survey.known((GRID / 2 + 1) * GRID), false);
  assert.equal(parseSave(JSON.stringify({ ...save(), exploration: "!" })), null);
  assert.equal(parseSave(JSON.stringify(save()))?.exploration, undefined);
});

test("map pins, wrecks, fleet commands and completed sites survive version 1 save parsing", () => {
  const progress = { ...save(), surveyedSites: [1, -4], pins: [{ x: -2, z: 4 }], debris: [{ x: 1, y: 3 }],
    fleetOrders: { groups: [[1, [0]]], tactics: [] } };
  assert.deepEqual(parseSave(JSON.stringify(progress)), progress);
  assert.equal(parseSave(JSON.stringify({ ...progress, pins: Array(13).fill({ x: 0, z: 0 }) })), null);
  assert.equal(parseSave(JSON.stringify({ ...progress, surveyedSites: ["4"] })), null);
  assert.equal(parseSave(JSON.stringify({ ...progress, debris: [{ x: 0, y: null }] })), null);
});

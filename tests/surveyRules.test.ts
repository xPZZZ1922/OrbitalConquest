import { test } from "node:test";
import assert from "node:assert/strict";
import { ancientWrecks, archiveBonus, powerGain, solarRange, SURVEY_RADIUS } from "../src/strategic/surveyRules.ts";
import { createExploration } from "../src/strategic/exploration.ts";
import { expansion, loadExpansion } from "../src/strategic/expansion.ts";
import { createEnvironment, galacticZones } from "../src/strategic/galacticEnvironment.ts";

test("a local survey picks only destinations in the requested disk and never reveals them remotely", () => {
  const chart = createExploration(120);
  const center = { x: -35, z: 44 };
  const ship = { x: 50, z: -36 };
  const target = chart.nearestUnknown(ship, 9, [], center);
  assert.ok(target);
  assert.ok(Math.hypot(target.x-center.x,target.z-center.z) <= SURVEY_RADIUS);
  assert.equal(chart.revision,0);
  chart.scan(center,SURVEY_RADIUS);
  const restored = createExploration(120,chart.encode());
  assert.equal(restored.nearestUnknown(ship,9,[],center),undefined);
  assert.ok(restored.nearestUnknown(ship,9,[]));
});

test("ancient archives are deterministic, distinct from deposits and capped at four", () => {
  const bodies = Array.from({length:100},(_,i)=>({x:30+i,z:-15}));
  const sites = ancientWrecks(bodies);
  assert.deepEqual(sites,ancientWrecks(JSON.parse(JSON.stringify(bodies))));
  assert.equal(sites.length,4);
  assert.equal(new Set(sites.map(site=>site.id)).size,4);
  assert.ok(sites.every(site=>site.id>=200000));
  assert.deepEqual([0,1,4,5].map(archiveBonus),[1,.95,.8,.8]);
});

test("named squad leaders and Titan power survive reload, including legacy defaults", () => {
  const s=expansion();
  s.squads.push({name:"Orion",emblem:"★",formation:"line",leader:2,commander:"Vega"});
  s.power=[1,3,0,4];
  const restored=loadExpansion(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.squads,s.squads);
  assert.deepEqual(restored.power.map(powerGain),[.9,1.1,.8,1.2]);
  const legacy=JSON.parse(JSON.stringify(s));
  delete legacy.power;
  delete legacy.squads[0].commander;
  assert.deepEqual(loadExpansion(legacy).power,[2,2,2,2]);
  assert.equal(loadExpansion(legacy).squads[0].name,"Orion");
  legacy.power=[4,4,4,4];
  assert.deepEqual(loadExpansion(legacy).power,[2,2,2,2]);
});

test("gravity pulls a ship at a rare alloy deposit without moving the destination",()=>{
  const zone=galacticZones([{x:0,z:0}])[0];
  const target={x:zone.pos.x+5,z:zone.pos.z-4};
  const ship={mapPosition:{...target},target};
  createEnvironment([zone])([ship],1);
  assert.ok(ship.mapPosition.x<target.x && ship.mapPosition.z>target.z);
  assert.deepEqual(target,{x:29,z:-32});
});

test("solar and electromagnetic interference end without permanent radar loss",()=>{
  assert.deepEqual([0,1,2,3,4,0].map(solarRange),[1,.65,1,1,.5,1]);
});

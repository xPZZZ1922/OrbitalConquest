import test from "node:test";
import assert from "node:assert/strict";
import { rangeHits, stations } from "../src/mission/weapons.ts";

test("floating targets are at their labelled distance from the firing line",()=>{
  assert.deepEqual(stations.map(t=>Math.round(Math.hypot(t.x,t.z))),[5,10,15,30]);
});
test("range reproduces shotgun spread and falloff, grenade reach and long shots",()=>{
  assert.deepEqual(rangeHits("shotgun",0),[45,25,0,0]);
  assert.deepEqual(rangeHits("shotgun",3),[0,0,0,0]);
  assert.deepEqual(rangeHits("grenade",2),[0,0,55,0]);
  assert.deepEqual(rangeHits("grenade",3),[0,0,0,0]);
  assert.deepEqual(rangeHits("marksman",3),[0,0,0,75]);
  assert.deepEqual(rangeHits("plasma",1),[0,35,0,0]);
  assert.deepEqual(rangeHits("rifle",0),[15,0,0,0]);
});

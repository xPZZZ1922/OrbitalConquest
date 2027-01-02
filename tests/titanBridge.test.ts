import { test } from "node:test";
import assert from "node:assert/strict";
import { validPower, closeDoor, projectContact } from "../src/mission/titanBridge.ts";

test("only complete, balanced and bounded power sets reach the reactor",()=>{
  assert.ok(validPower([4,4,0,0]));
  for (const p of [null, [4,2,1,0],[4,2,2,1], [4,4,0,0,0], [-1,4,4,1],[3.5,2.5,1,1]]) assert.equal(validPower(p),false);
});

test("red alert seals distant doors without trapping anyone",()=>{
  assert.equal(closeDoor(false,12,[]),false);
  assert.equal(closeDoor(true,12,[{x:4,z:11}]),true);
  assert.equal(closeDoor(true,12,[{x:4,z:11},{x:0,z:9}]),false);
});

test("viewport projection separates coincident contacts and keeps them in front",()=>{
  const contact={x:0,z:0,hostile:false};
  const a=projectContact(contact,0), b=projectContact(contact,1);
  assert.notEqual(a.x,b.x);
  for(const pos of [a,b,projectContact({...contact,x:90,z:50},6)]) {
    assert.ok(Math.abs(pos.x)<40 && Math.abs(pos.y)<23 && pos.z>40);
  }
});

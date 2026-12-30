import test from "node:test";
import assert from "node:assert/strict";
import { systemKnown, systems } from "../src/strategic/frontiers.ts";
import { loadExpansion, sail } from "../src/strategic/expansion.ts";

test("only explored systems appear on the jump chart", () => {
  const bodies = systems.map(pos => ({pos}));
  for (const flags of [[true,false,false], [true,true,false], [true,false,true]]) {
    assert.deepEqual(systems.map((_,i) => systemKnown(i,bodies,flags)),flags);
  }
});

test("a merchant keeps excess cargo across saves and waits for space", () => {
  const ports = ["home", "planet-1"].map((key,i) => ({
    key, storage: {minerals: i ? 0 : 60, tools: 50, energy:0, alloys:0},
    capacity:100, mapPosition:{x:i*70,z:0}
  }));
  let state = loadExpansion();
  state.routes.push({from:"home", to:"planet-1", goods:"minerals", back:"tools",
    amount:0, progress:0, returning:false, delivered:0, paused:false, load:50});
  const advance = (dt:number) => sail(state.routes[0],ports,dt,state);
  assert.equal(advance(5),0);
  assert.equal(ports[0].storage.minerals,20);
  state = loadExpansion(JSON.parse(JSON.stringify(state)));
  ports[1].storage.minerals = 90;
  assert.equal(advance(5),10);
  assert.equal(advance(5),0);
  assert.equal(state.routes[0].amount,30);
  ports[1].storage.minerals = 60;
  assert.equal(advance(1),30);
  assert.equal(advance(10),30);
  assert.equal(ports[0].storage.tools,80);
  assert.equal(state.routes[0].delivered,70);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  customHull,
  readOutfit,
  encodeOutfit,
  shipStats,
  prototypeTargets,
} from "../src/strategic/armada.ts";

test("outfits survive serialization and draw 81 unique silhouettes", () => {
  const images = new Set();
  for (let n = 1; n <= 81; n++) {
    assert.equal(encodeOutfit(readOutfit(n)), n);
    images.add(customHull(n));
  }
  assert.equal(images.size, 81);
  assert.deepEqual(shipStats({}), { speed: 1, damage: 1, received: 1 });
  assert.deepEqual(readOutfit(82), readOutfit(undefined));
});
test("crew training improves the matching skill at each milestone", () => {
  const stat = (veterancy: number) => shipStats({ veterancy });
  assert.ok(stat(2).speed > stat(1).speed);
  assert.ok(stat(5).damage > stat(4).damage);
  assert.ok(stat(10).received < stat(9).received);
});
test("prototypes target only visible raids within range, nearest first", () => {
  const raids = [23, 10, 4, 70, 95].map((x) => ({
    mapPosition: { x, z: 0 },
    image: { isVisible: x !== 4 },
  }));
  const p = { x: 0, z: 0 };
  assert.deepEqual(prototypeTargets(p, raids, 0), [raids[1]]);
  assert.deepEqual(prototypeTargets(p, raids, 1), [raids[1], raids[0]]);
  assert.deepEqual(prototypeTargets(p, raids.slice(3), 2), []);
});

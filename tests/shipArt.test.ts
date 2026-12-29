import test from "node:test";
import assert from "node:assert/strict";
import { hullColors, shipHeading, shipSprites } from "../src/strategic/shipArt.ts";

test("fleet headings use screen-space z and turn off thrust at rest", () => {
  assert.equal(shipHeading(4, 3, { x: 4, z: 1 }), 0);
  assert.equal(shipHeading(4, 3, { x: 6, z: 3 }), Math.PI / 2);
  assert.equal(shipHeading(4, 3, { x: 4, z: 5 }), Math.PI);
  assert.equal(shipHeading(4, 3, { x: 2, z: 3 }), -Math.PI / 2);
  assert.equal(shipHeading(4, 3, { x: 4, z: 3 }), null);
  assert.equal(shipHeading(4, 3, null), null);
});

test("all seventeen hulls are distinct and reuse their embedded SVG across spawns", () => {
  const hulls = new Set();
  for (const role of Object.keys(hullColors)) {
    const art = shipSprites(role);
    assert.equal(art, shipSprites(role));
    assert.match(art.hull, /^data:image\/svg\+xml/);
    assert.ok(decodeURIComponent(art.hull).includes(hullColors[role]));
    hulls.add(art.hull);
  }
  assert.equal(hulls.size, 17);
  assert.notEqual(shipSprites("combat").exhaust, shipSprites("raider").exhaust);
});

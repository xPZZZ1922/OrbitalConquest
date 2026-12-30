import test from "node:test";
import assert from "node:assert/strict";
import {
  pirateTick,
  removeLine,
  marketPressure,
  isBlockaded,
} from "../src/strategic/shipping.ts";
import { loadExpansion } from "../src/strategic/expansion.ts";

const point = { x: 20, z: 10 };
const merchant = () => ({
  from: "home",
  to: "planet-1",
  load: 50,
  amount: 49,
  goods: "tools" as const,
  back: null,
  progress: 0.5,
  returning: false,
  delivered: 0,
  paused: false,
});
test("piracy warning, paused save and plunder are applied only once", () => {
  const s = loadExpansion();
  s.routes.push(merchant());
  assert.equal(pirateTick(s.routes[0], point, 55, false), "ambush");
  const [r] = loadExpansion(JSON.parse(JSON.stringify(s))).routes;
  r.paused = true;
  pirateTick(r, point, 30, false);
  assert.equal(r.den?.warning, 10);
  r.paused = false;
  assert.equal(pirateTick(r, point, 10, false), "robbed");
  pirateTick(r, point, 10, false);
  assert.equal(r.amount, 24);
  assert.equal(r.den?.stolen, 25);
});
test("escorts repel boarding and retain assignments when routes are deleted", () => {
  const r = merchant();
  pirateTick(r, point, 60, false);
  assert.equal(pirateTick(r, point, 10, true), "repelled");
  assert.equal(r.amount, 49);
  const ships = [{ escort: 0 }, { escort: 1 }];
  removeLine([{ ...r, amount: 0 }, r], ships, 0);
  assert.equal(ships[0].escort, undefined);
  assert.equal(ships[1].escort, 0);
});
test("blockades require three live ships nearby", () => {
  const ship = { hp: 1, mapPosition: point };
  assert.equal(isBlockaded(point, [ship, ship, { ...ship, hp: 0 }]), false);
  assert.equal(isBlockaded(point, [ship, ship, ship]), true);
});
test("shortages, wars and pirates raise prices", () => {
  const price = (minerals: number, wars = 0, pirates = 0) =>
    marketPressure(
      [{ storage: { minerals }, capacity: 100 }],
      0,
      wars,
      pirates,
    );
  assert.ok(price(10) > price(90));
  assert.ok(price(10, 1) > price(10));
  assert.ok(price(10, 0, 1) > price(10));
});

import test from "node:test";
import assert from "node:assert/strict";
import { createProbeFlight } from "../src/strategic/probeFlight.ts";

const home = { x: 0, z: 0 };
const base = { x: 6, z: -8 };

test("probe moves in simulation time, rejects a second launch and reports exactly once after cleanup", () => {
  const events = [];
  const probe = createProbeFlight(() => ({
    draw: (x, z) => events.push([x, z]),
    dispose: () => events.push("disposed"),
  }));
  assert.equal(probe.launch(home, base, () => events.push("arrived")), true);
  assert.equal(probe.launch(home, base, () => assert.fail()), false);
  probe.update(0);
  probe.update(0.5);
  assert.equal(probe.inFlight(), true);
  probe.update(2);
  probe.update(2);
  assert.equal(probe.inFlight(), false);
  assert.deepEqual(events, [[0, 0], [3, -4], [6, -8], "disposed", "arrived"]);
});

test("cancellation releases a marker once and never grants reconnaissance", () => {
  let removed = 0;
  const probe = createProbeFlight(() => ({ draw() {}, dispose: () => removed++ }));
  probe.launch(home, base, () => assert.fail());
  probe.dispose();
  probe.dispose();
  probe.update(10);
  assert.equal(removed, 1);
  assert.equal(probe.inFlight(), false);
});

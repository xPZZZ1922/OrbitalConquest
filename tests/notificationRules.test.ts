import { test } from "node:test";
import assert from "node:assert/strict";
import { notificationPosition, notificationGroup } from "../src/strategic/notificationRules.ts";

test("notifications only locate known, unambiguous destinations", () => {
  const places = ["Base", "Sol", "Sol-2"].map((name, index) => ({ getName: () => name, mapPosition: index }));
  assert.equal(notificationPosition("Un raid approche de Sol-2 : impact dans 8 s !", places), 2);
  assert.equal(notificationPosition("La base est attaquée : intégrité -4.", places), 0);
  assert.equal(notificationPosition("Base ennemie de Sirius détruite !", places), undefined);
  assert.equal(notificationPosition("Raid repoussé à Sol.", [...places, places[1]]), undefined);
});
test("notifications group timers and damage but distinguish planets", () => {
  assert.equal(notificationGroup("Sol-2 : impact dans 23 s"), notificationGroup("Sol-2 : impact dans 7 s"));
  assert.notEqual(notificationGroup("Sol-2 attaquée"), notificationGroup("Sol-3 attaquée"));
  assert.equal(notificationGroup("Base : intégrité -4."), notificationGroup("Base : intégrité -8."));
});

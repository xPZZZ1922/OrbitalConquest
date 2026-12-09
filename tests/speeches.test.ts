import { test } from "node:test";
import assert from "node:assert/strict";

import { speechFor, speechKind } from "../src/strategic/speeches.ts";

test("journal messages are matched to the right kind of declaration", () => {
  assert.equal(speechKind("Nouvelle ère : Âge industriel."), "era");
  assert.equal(speechKind("Raid repoussé à Base."), "defended");
  assert.equal(speechKind("Assaut repoussé : la flotte est endommagée mais tient."), "setback");
  assert.equal(speechKind("La base est attaquée : intégrité -12."), "hit");
  assert.equal(speechKind("Un raid approche de Base : impact dans 25 s !"), "alert");
  assert.equal(speechKind("Base : Ferme passe au niveau 2."), "building");
  assert.equal(speechKind("Objectif atteint : Revendiquez 2 gisements."), "objective");
  assert.equal(speechKind("L'emplacement 2 est vide."), "note");
});

test("an entry keeps the same declaration, and practical notes have none", () => {
  const entry = { at: 1_000_000, text: "Solace colonisée !" };
  assert.deepEqual(speechFor(entry), speechFor({ ...entry }));
  assert.ok(speechFor(entry).quote);
  assert.equal(speechFor({ at: 1, text: "Aucun cargo libre : construisez-en un au chantier spatial." }).quote, "");
});

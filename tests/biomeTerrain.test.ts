import test from "node:test";
import assert from "node:assert/strict";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createBiomeTerrain } from "../src/mission/biomeTerrain.ts";
import { BIOMES } from "../src/strategic/biomes.ts";

test("each biome surrounds the arena with one static mesh clear of the player and camera", () => {
  const engine = new NullEngine();
  try {
    for (const biome of BIOMES) {
      let fullTriangles = 0;
      for (const low of [false, true]) {
        const scene = new Scene(engine);
        createBiomeTerrain(scene, biome.id, low);
        assert.equal(scene.meshes.length, 1);
        const mesh = scene.meshes[0];
        assert.equal(mesh.subMeshes.length, 1);
        assert.equal(mesh.isPickable, false);
        assert.equal(mesh.checkCollisions, false);
        const positions = mesh.getVerticesData("position");
        assert.ok(positions && positions.every(Number.isFinite));
        const edges = new Set();
        for (let i = 0; i < positions.length; i += 3) {
          const x = positions[i], y = positions[i + 1], z = positions[i + 2];
          const radius = Math.max(Math.abs(x), Math.abs(z));
          assert.ok(radius > 38);
          if (radius <= 45.2) assert.ok(y < 1);
          if (y > 5) edges.add(Math.abs(x) > Math.abs(z) ? "x" + Math.sign(x) : "z" + Math.sign(z));
        }
        assert.equal(edges.size, 4);
        const triangles = mesh.getTotalIndices() / 3;
        if (low) assert.ok(triangles < fullTriangles / 3);
        else fullTriangles = triangles;
        scene.dispose();
        assert.equal(engine.scenes.length, 0);
      }
    }
  } finally {
    engine.dispose();
  }
});

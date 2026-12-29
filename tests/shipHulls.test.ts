import test from "node:test";
import assert from "node:assert/strict";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Scene } from "@babylonjs/core/scene.js";
import { buildHull } from "../src/mission/shipHulls.ts";

const ROLES = ["bomber", "interceptor", "cargo", "mothership", "sniper", "drone", "corvette", "jammer", "minelayer", "dreadnought", "carrier", "leech", "mirror"] as const;

test("thirteen distinct hulls retain the same length, nozzle anchors and two draw batches in both quality modes", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const widths = new Set<number>();
    for (const role of ROLES) {
      let detailed = 0;
      for (const light of [false, true]) {
        const ship = new TransformNode(role, scene);
        buildHull(ship, role, new Color3(0.6, 0.3, 0.2), light);
        const parts = ship.getChildMeshes();
        assert.equal(parts.length, 2);
        const { min, max } = ship.getHierarchyBoundingVectors(true);
        assert.ok(Math.abs(min.z + 2.1) < 1e-5 && Math.abs(max.z - 2.1) < 1e-5);
        assert.ok(Math.abs(min.x + max.x) < 1e-5);
        if (!light) widths.add(Math.round((max.x - min.x) * 100));
        const triangles = parts.reduce((sum, part) => sum + part.getTotalIndices() / 3, 0);
        if (light) assert.ok(triangles < detailed * 0.75);
        else detailed = triangles;
        assert.ok(triangles < 1800);
        for (const part of parts) {
          assert.equal(part.isPickable, false);
          assert.equal(part.subMeshes.length, 1);
          const normals = part.getVerticesData("normal")!;
          const points = part.getVerticesData("position")!;
          assert.ok(points.every(Number.isFinite));
          for (let i = 0; i < normals.length; i += 3) {
            assert.ok(Math.hypot(normals[i], normals[i+1], normals[i+2]) > 0.99);
          }
        }
        const armor = parts[0];
        const vertices = armor.getVerticesData("position")!;
        const normals = armor.getVerticesData("normal")!;
        for (const x of [-0.66, 0.66]) {
          let nozzle = 0;
          for (let i = 0; i < vertices.length; i += 3) {
            if (Math.abs(vertices[i+2] + 1.6) < 1e-5 && Math.abs(vertices[i] - x) < 0.22 &&
                Math.abs(vertices[i+1] + 0.15) < 0.22 && normals[i+2] < -0.99) nozzle++;
          }
          assert.equal(nozzle, 8);
        }
        ship.dispose();
        assert.equal(scene.meshes.length, 0);
        assert.ok(parts.every(part => !scene.materials.some(m => m.name === part.name)));
      }
    }
    assert.equal(widths.size, ROLES.length);
  } finally {
    engine.dispose();
  }
});

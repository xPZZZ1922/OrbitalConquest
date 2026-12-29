import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";

export type HullRole = "bomber" | "interceptor" | "cargo" | "mothership" | "sniper" | "drone" | "corvette" | "jammer" | "minelayer" | "dreadnought" | "carrier" | "leech" | "mirror";
type Role = HullRole;
type Section = [z: number, x: number, y: number, halfWidth: number, halfHeight: number];
type Point = [number, number, number];

// Independent faces preserve the hard edges of the plating. All parts sharing
// a finish go into a single vertex buffer, including the small running lights.
class Surface {
  positions: number[] = [];
  indices: number[] = [];
  colors: number[] = [];

  face(color: Color3, points: Point[]) {
    const base = this.positions.length / 3;
    for (const point of points) {
      this.positions.push(...point);
      this.colors.push(color.r, color.g, color.b, 1);
    }
    for (let i = 2; i < points.length; i++) this.indices.push(base, base + i - 1, base + i);
  }

  // Loft bevelled cross sections from stern to bow. The clockwise cap faces -Z in Babylon.
  loft(color: Color3, sections: Section[], bevel = 0.32) {
    let previous: Point[] | undefined;
    for (const [z, x, y, w, h] of sections) {
      const a = w * (1 - bevel), b = h * (1 - bevel);
      const ring: Point[] = bevel ? [
        [x-a, y-h, z], [x+a, y-h, z], [x+w, y-b, z], [x+w, y+b, z],
        [x+a, y+h, z], [x-a, y+h, z], [x-w, y+b, z], [x-w, y-b, z],
      ] : [[x-w, y-h, z], [x+w, y-h, z], [x+w, y+h, z], [x-w, y+h, z]];
      if (!previous) this.face(color, ring);
      else for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        this.face(color, [previous[i], ring[i], ring[j], previous[j]]);
      }
      previous = ring;
    }
    if (previous) this.face(color, previous.reverse());
  }

  block(color: Color3, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0) {
    this.loft(color, [[z-d/2, x, y, w/2, h/2], [z+d/2, x, y, w/2, h/2]], bevel);
  }

  attach(ship: TransformNode, material: StandardMaterial | PBRMaterial) {
    const mesh = new Mesh(material.name, ship.getScene());
    const data = new VertexData();
    data.positions = this.positions;
    data.indices = this.indices;
    data.colors = this.colors;
    data.normals = [];
    VertexData.ComputeNormals(this.positions, this.indices, data.normals);
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.parent = ship;
    mesh.isPickable = false;
    mesh.onDisposeObservable.addOnce(() => material.dispose());
  }
}

/** The parent owns scale, flight attitude and exhaust. Both nozzles end at z = -1.6. */
export function buildHull(ship: TransformNode, role: Role, tint: Color3, light: boolean): void {
  const scene = ship.getScene();
  const hull = new Surface(), lights = new Surface();
  const steel = new Color3(0.33, 0.42, 0.53);
  const dark = new Color3(0.066, 0.09, 0.14);
  const ivory = new Color3(0.87, 0.89, 0.82);
  const trim = Color3.Lerp(tint, ivory, 0.36);
  const amber = new Color3(1, 0.52, 0.06);
  const cyan = new Color3(0.16, 0.88, 1);
  const red = new Color3(1, 0.13, 0.1);
  const violet = new Color3(0.72, 0.3, 1);
  const signal = role === "cargo" ? cyan : role === "interceptor" ? new Color3(1, 0.24, 0.96)
    : role === "sniper" || role === "drone" || role === "leech" ? red : role === "jammer" ? violet : role === "mirror" ? cyan : amber;
  const bevel = light ? 0 : 0.3;
  const sides = [-1, 1];
  for (const s of sides) {
    const x = s * 0.66;
    hull.loft(steel, [[-1.6,x,-0.15,0.21,0.21],[-1.34,x,-0.15,0.29,0.29],[-0.4,x,-0.06,0.26,0.23]], 0.58);
    if (!light) {
      hull.block(dark, x, -0.15, -1.45, 0.54, 0.54, 0.1, 0.58);
      hull.block(trim, x, -0.15, -1.27, 0.61, 0.61, 0.09, 0.58);
    }
  }

  if (role === "bomber") {
    // Broad flying wing, underslung armoured magazines and a raised tandem cockpit.
    hull.loft(tint, [[-1.42,0,0,0.64,0.22],[-0.65,0,0,0.94,0.44],[1.22,0,0,0.61,0.41],[2.1,0,-0.05,0.24,0.15]]);
    lights.loft(cyan, [[0.14,0,0.37,0.34,0.14],[0.78,0,0.4,0.31,0.24],[1.62,0,0.24,0.19,0.1]], bevel);
    for (const s of sides) {
      hull.loft(tint, [[-2.1,2.24*s,0.23,0.16,0.055],[-1.05,1.38*s,0.1,1.06,0.17],[0.1,1.26*s,0.06,1.02,0.2],[1.33,0.54*s,0,0.24,0.12]], bevel);
      const x = s * 1.36;
      hull.loft(steel, [[-1.31,x,-0.17,0.24,0.21],[-0.91,x,-0.18,0.38,0.38],[0.86,x,-0.18,0.37,0.37],[1.19,x,-0.18,0.28,0.28]]);
      hull.block(dark, x, -0.18, 1.2, 0.52, 0.52, 0.06, bevel);
      lights.block(amber, x, -0.18, 1.24, 0.32, 0.085, 0.03);
      hull.block(ivory, s*2.16, 0.2, -0.59, 0.15, 0.18, 1.14);
      if (!light) {
        for (const z of [-0.7, 0.5]) hull.block(tint, x, -0.18, z, 0.8, 0.8, 0.14, 0.34);
        for (const z of [-0.8,-0.57,-0.34]) hull.block(dark, s*0.48, 0.4, z, 0.34, 0.08, 0.1);
        hull.block(dark, s*0.24, 0.43, 0.82, 0.045, 0.29, 0.12);
      }
    }
  } else if (role === "interceptor") {
    // Needle fuselage and paired forward-swept blades, with tall twin tail fins.
    hull.loft(tint, [[-1.45,0,0,0.47,0.12],[-0.72,0,0,0.59,0.26],[0.53,0,0,0.28,0.19],[2.1,0,0,0.035,0.04]]);
    lights.loft(signal, [[-0.42,0,0.22,0.21,0.08],[0.12,0,0.21,0.17,0.18],[0.95,0,0.12,0.06,0.045]], bevel);
    for (const s of sides) {
      hull.loft(tint, [[-1.32,s*0.55,0,0.32,0.1],[-0.58,s*0.79,0,0.6,0.13],[0.25,s*1.35,0.1,0.29,0.095],[1.72,s*1.57,0.36,0.035,0.035]], bevel);
      hull.loft(trim, [[-2.1,s*0.95,0.66,0.045,0.05],[-1.1,s*0.77,0.29,0.075,0.32],[-0.28,s*0.58,0.09,0.085,0.07]], 0);
      hull.loft(steel, [[-0.45,s*1.18,-0.03,0.15,0.13],[0.4,s*1.14,-0.03,0.09,0.08],[1.35,s*1.12,-0.03,0.05,0.05]], bevel);
      lights.block(signal,s*1.12,-0.03,1.36,0.09,0.09,0.045);
      if (!light) {
        hull.block(dark, s*0.67, 0.09, -0.77, 0.24, 0.23, 0.73, 0.32);
        lights.block(signal, s*0.67, 0.21, -0.8, 0.055, 0.02, 0.51);
        hull.loft(ivory, [[0.25,s*1.35,0.19,0.28,0.018],[0.38,s*1.37,0.215,0.26,0.018]], 0);
      }
    }
  } else if (role === "cargo") {
    // Exposed central keel, six independently braced containers and a high wheelhouse.
    hull.block(steel, 0, 0, -0.19, 0.55, 0.83, 3.82, bevel);
    hull.block(dark, 0, 0, -1.1, 1.99, 0.98, 0.54, bevel);
    hull.loft(ivory, [[1.07,0,0,0.61,0.56],[1.71,0,0.04,0.68,0.57],[2.1,0,-0.05,0.46,0.28]]);
    hull.block(tint, 0, 0.68, 1.42, 1.38, 0.44, 0.68, bevel);
    lights.block(cyan, 0, 0.7, 1.77, 1.12, 0.135, 0.04);
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const z = -0.66 + 0.72*i, x = 0.73*s;
        hull.block(i === 1 ? trim : tint, x, 0, z, 0.94, 1.3, 0.66, bevel);
        hull.block(i === 1 ? ivory : steel, x, 0, z, 0.99, 1.35, 0.11, bevel);
        if (!light) {
          for (const edge of [-0.26, 0.26]) hull.block(dark, x, 0, z+edge, 0.96, 1.32, 0.042, bevel);
          lights.block(amber, s*1.23, 0.23, z, 0.035, 0.13, 0.08);
        }
      }
      hull.block(ivory, s*0.49, 0.37, -1.33, 0.55, 0.54, 0.43, bevel);
      lights.block(amber, s*0.49, 0.41, -1.56, 0.31, 0.11, 0.05);
    }
  } else if (role === "sniper") {
    // Long needle with a rail gun slung under the nose, a swept V tail and a red targeting eye.
    hull.loft(tint, [[-1.5,0,0,0.3,0.2],[-0.3,0,0,0.4,0.27],[1.2,0,0,0.2,0.16],[2.1,0,0,0.03,0.03]]);
    hull.loft(steel, [[0.1,0,-0.3,0.13,0.1],[1.1,0,-0.31,0.09,0.08],[2.1,0,-0.3,0.045,0.045]], bevel);
    lights.block(signal, 0, 0.17, 1.15, 0.13, 0.09, 0.2);
    lights.block(signal, 0, -0.3, 1.9, 0.07, 0.07, 0.04);
    for (const s of sides) {
      hull.loft(tint, [[-2.1,s*0.62,0.72,0.045,0.05],[-1.3,s*0.5,0.34,0.07,0.34],[-0.5,s*0.4,0.08,0.09,0.08]], 0);
      hull.loft(trim, [[-1.1,s*0.4,0,0.2,0.06],[-0.35,s*0.85,0,0.34,0.07],[0.25,s*1.02,0,0.06,0.05]], bevel);
      if (!light) {
        hull.block(dark, s*0.3, 0.2, 0.15, 0.06, 0.16, 0.55);
        lights.block(signal, s*1.02, 0, 0.3, 0.05, 0.05, 0.05);
      }
    }
  } else if (role === "drone") {
    // A faceted core inside four blades, with one eye forward and a stinger either end.
    hull.loft(tint, [[-0.95,0,0,0.5,0.5],[-0.1,0,0,0.95,0.95],[0.9,0,0,0.55,0.55]]);
    hull.loft(steel, [[-2.1,0,0,0.045,0.045],[-1.4,0,0,0.12,0.12],[-0.8,0,0,0.3,0.3]], 0);
    hull.loft(dark, [[0.8,0,0,0.25,0.25],[1.4,0,0,0.1,0.1],[2.1,0,0,0.03,0.03]], 0);
    lights.block(signal, 0, 0, 0.98, 0.34, 0.34, 0.06);
    for (const s of sides) {
      hull.block(trim, s*1.4, 0, 0, 0.95, 0.06, 0.62, bevel);
      hull.block(tint, 0, s*1.08, 0, 0.06, 0.95, 0.62, bevel);
      lights.block(signal, s*1.82, 0, 0, 0.06, 0.09, 0.2);
    }
  } else if (role === "corvette") {
    // Broad armoured hull, short swept sponsons and two dorsal gun turrets with long barrels.
    hull.loft(tint, [[-1.5,0,0,0.88,0.38],[-0.3,0,0.02,1.14,0.52],[1.2,0,0,0.78,0.42],[2.1,0,-0.05,0.24,0.2]]);
    lights.block(signal, 0, 0.1, 1.6, 0.34, 0.07, 0.04);
    hull.loft(steel, [[-2.1,0,0,0.3,0.2],[-1.7,0,0,0.55,0.3],[-1.4,0,0,0.75,0.34]], bevel);
    for (const s of sides) {
      hull.loft(steel, [[-1.25,s*1.2,-0.05,0.2,0.1],[-0.3,s*1.75,-0.05,0.5,0.14],[0.45,s*1.62,-0.05,0.13,0.08]], bevel);
      hull.block(dark, s*0.92, 0.1, 0.55, 0.2, 0.18, 0.95, bevel);
      lights.block(signal, s*1.14, 0.05, -0.3, 0.035, 0.12, 0.6);
    }
    for (const z of [-0.45, 0.7]) {
      hull.block(steel, 0, 0.58, z, 0.62, 0.3, 0.62, bevel);
      hull.block(dark, 0, 0.62, z + 0.62, 0.11, 0.11, 0.9);
      if (!light) hull.block(trim, 0, 0.8, z, 0.34, 0.12, 0.34, bevel);
    }
  } else if (role === "jammer") {
    // Flat disc with a sensor mast, a violet dish and a forward emitter spike.
    hull.loft(tint, [[-1.25,0,0,0.78,0.1],[-0.6,0,0,1.42,0.2],[0.6,0,0,1.42,0.2],[1.25,0,0,0.78,0.1]]);
    hull.loft(steel, [[-2.1,0,0,0.05,0.05],[-1.5,0,0,0.28,0.14],[-1.2,0,0,0.48,0.18]], bevel);
    hull.loft(dark, [[1.15,0,0,0.3,0.16],[1.7,0,0,0.13,0.1],[2.1,0,0,0.03,0.03]], 0);
    hull.block(steel, 0, 0.62, 0, 0.09, 1.0, 0.09);
    hull.block(trim, 0, 1.18, 0, 0.9, 0.06, 0.9, bevel);
    lights.block(signal, 0, 1.23, 0, 0.5, 0.03, 0.5, bevel);
    lights.block(signal, 0, 0.22, 0, 2.2, 0.02, 0.04);
    lights.block(signal, 0, 0.22, 0, 0.04, 0.02, 2.0);
    for (const s of sides) if (!light) hull.block(dark, s*0.95, 0.24, 0.35, 0.3, 0.07, 0.3, bevel);
  } else if (role === "minelayer") {
    // Stout hull ringed with spikes, a belly rack of mines and a long bow spike.
    hull.loft(tint, [[-1.7,0,0,0.6,0.55],[-0.8,0,0,0.88,0.82],[0.6,0,0,0.88,0.82],[1.4,0,0,0.5,0.5]]);
    hull.loft(dark, [[1.3,0,0,0.3,0.3],[1.8,0,0,0.12,0.12],[2.1,0,0,0.02,0.02]], 0);
    hull.loft(steel, [[-2.1,0,0,0.04,0.04],[-1.8,0,0,0.3,0.3]], 0);
    lights.block(signal, 0, 0.2, 1.46, 0.4, 0.12, 0.05);
    for (const z of [-0.4, 0.4]) for (const s of sides) {
      hull.block(trim, s*0.95, 0.5, z, 0.1, 0.55, 0.1);
      hull.block(trim, s*0.5, 0.95, z, 0.1, 0.55, 0.1);
    }
    for (const s of sides) {
      hull.block(dark, s*0.5, -0.86, 0, 0.5, 0.26, 1.6, bevel);
      if (!light) for (const z of [-0.55, 0, 0.55]) lights.block(signal, s*0.5, -1.03, z, 0.3, 0.12, 0.3, bevel);
    }
  } else if (role === "dreadnought") {
    // Hammerhead bow, tall command spine, four reactors and paired turret towers.
    hull.loft(tint, [[-2.1,0,0,0.5,0.32],[-1.2,0,0,0.95,0.52],[0.9,0,0,0.74,0.46],[1.55,0,0,0.5,0.36]]);
    hull.block(steel, 0, 0, 1.82, 4.4, 0.62, 0.56, bevel);
    hull.block(dark, 0, 0, 2.06, 4.0, 0.26, 0.08, bevel);
    lights.block(signal, 0, 0, 2.09, 3.5, 0.08, 0.02);
    hull.block(trim, 0, 0.6, -0.4, 0.62, 0.7, 1.2, bevel);
    hull.block(steel, 0, 1.1, -0.5, 0.4, 0.3, 0.52, bevel);
    lights.block(signal, 0, 1.12, -0.2, 0.3, 0.07, 0.03);
    for (const s of sides) {
      hull.loft(steel, [[-2.1,s*1.4,0,0.28,0.28],[-1.5,s*1.4,0,0.34,0.34],[-0.2,s*1.4,0,0.26,0.26]], 0.5);
      hull.block(trim, s*1.12, 0, -0.75, 0.7, 0.34, 1.3, bevel);
      hull.block(steel, s*0.95, 0.52, 0.5, 0.5, 0.3, 0.55, bevel);
      hull.block(dark, s*0.95, 0.56, 1.25, 0.1, 0.1, 0.95);
      lights.block(signal, s*1.4, 0, -2.09, 0.28, 0.28, 0.02);
      if (!light) hull.block(steel, s*1.55, 0.3, 0.9, 0.3, 0.22, 0.7, bevel);
    }
  } else if (role === "carrier") {
    // Wide flight deck with a lit hangar mouth, outrigger launch pods and a stubby command tower.
    hull.loft(tint, [[-2.1,0,0,0.9,0.4],[-1.0,0,0,1.9,0.6],[0.9,0,0,1.6,0.55],[2.1,0,0,0.35,0.25]]);
    hull.block(dark, 0, 0.52, 0.3, 1.5, 0.12, 2.1, bevel);
    lights.block(signal, 0, 0.6, 1.3, 1.2, 0.04, 0.05);
    lights.block(signal, 0, 0.6, -0.7, 1.2, 0.04, 0.05);
    hull.block(trim, 0, 0.95, -1.2, 0.9, 0.7, 0.8, bevel);
    lights.block(cyan, 0, 1.0, -0.78, 0.6, 0.08, 0.03);
    for (const s of sides) {
      hull.loft(steel, [[-1.5,s*2.6,0,0.3,0.25],[-0.3,s*2.6,0,0.35,0.3],[1.0,s*2.6,0,0.2,0.2]], bevel);
      hull.block(trim, s*2.15, 0, -0.5, 0.6, 0.12, 1.8, bevel);
      lights.block(signal, s*2.6, 0, 1.04, 0.2, 0.08, 0.04);
    }
  } else if (role === "leech") {
    // Low crab-like body with two curved clamp arms and a red feeding eye underneath.
    hull.loft(tint, [[-2.1,0,0,0.3,0.25],[-1.0,0,0,0.7,0.45],[0.8,0,0,0.6,0.4],[2.1,0,0,0.05,0.05]]);
    lights.block(signal, 0, -0.38, 0.6, 0.3, 0.06, 0.3);
    for (const s of sides) {
      hull.loft(steel, [[0.2,s*0.7,0,0.14,0.14],[1.2,s*1.2,0,0.12,0.12],[1.95,s*0.9,0,0.06,0.06]], bevel);
      hull.block(dark, s*0.35, 0.3, -0.5, 0.2, 0.15, 0.9, bevel);
    }
  } else if (role === "mirror") {
    // Narrow hull hiding behind a tall mirrored plate, with a spike through its middle.
    hull.loft(tint, [[-2.1,0,0,0.3,0.22],[-1.0,0,0,0.65,0.4],[1.2,0,0,0.5,0.35]]);
    hull.block(steel, 0, 0, 1.5, 3.5, 2.0, 0.12, bevel);
    hull.block(trim, 0, 0, 1.4, 3.7, 2.2, 0.06, bevel);
    lights.block(signal, 0, 0, 1.58, 3.0, 1.6, 0.02);
    hull.loft(dark, [[1.5,0,0,0.12,0.12],[2.1,0,0,0.02,0.02]], 0);
  } else {
    // Split dreadnought bow framing a luminous launch trench, stepped bridge and side batteries.
    hull.loft(dark, [[-2.1,0,0,0.34,0.28],[-1.6,0,0,0.4,0.3],[-1.19,0,0,1.25,0.48],[0.25,0,0,1.3,0.39],[1.32,0,-0.09,0.34,0.18]]);
    hull.loft(tint, [[-1.72,0,0.28,0.35,0.14],[-0.57,0,0.32,0.82,0.39],[0.77,0,0.2,0.31,0.11]]);
    hull.block(steel, 0, 0.76, -0.68, 0.71, 0.39, 0.57, bevel);
    hull.block(tint, 0, 1.02, -0.78, 1.37, 0.26, 0.42, bevel);
    lights.block(signal, 0, 1.03, -0.56, 1.04, 0.09, 0.04);
    lights.block(signal, 0, 0.04, 1.32, 0.51, 0.12, 0.08);
    for (const s of sides) {
      hull.loft(tint, [[-1.48,s*1.29,0,0.26,0.28],[-0.43,s*1.05,0,0.86,0.51],[0.45,s*0.97,0,0.71,0.45],[2.04,s*0.59,0,0.28,0.19]]);
      hull.loft(steel, [[-1.25,s*1.31,0,0.34,0.11],[-0.43,s*1.63,0,0.34,0.17],[0.64,s*1.38,0,0.29,0.14],[1.97,s*0.67,0,0.32,0.07]], bevel);
      hull.block(dark, s*0.59, 0, 2.06, 0.44, 0.25, 0.04, bevel);
      lights.block(signal, s*0.59, 0, 2.09, 0.31, 0.07, 0.02);
      for (let i = 0; i < 3; i++) {
        const z = -0.84 + i*0.56;
        hull.block(trim, s*1.12, 0.46, z, 0.64, 0.21, 0.47, bevel);
        lights.block(signal, s*1.12, 0.57, z, 0.38, 0.018, 0.058);
        if (!light) {
          hull.block(dark, s*1.36, 0.57, z, 0.22, 0.17, 0.27, bevel);
          hull.block(steel, s*1.36, 0.65, z+0.17, 0.09, 0.07, 0.4);
          hull.block(steel, s*0.94, -0.48, z, 0.59, 0.19, 0.41, bevel);
        }
      }
      if (!light) {
        hull.block(steel,s*0.46,1.36,-0.81,0.06,0.51,0.06);
        lights.block(signal,s*0.46,1.64,-0.81,0.075,0.075,0.075);
        for (let i = 0; i < 5; i++) lights.block(signal,s*0.32,0.245,0.64+i*0.12,0.04,0.05,0.07);
      }
    }
  }

  const metal = new PBRMaterial(ship.name + "-armor", scene);
  metal.albedoColor = Color3.White();
  metal.metallic = 0.38;
  metal.roughness = 0.43;
  metal.emissiveColor = tint.scale(0.035);
  const glow = new StandardMaterial(ship.name + "-runningLights", scene);
  glow.disableLighting = true;
  glow.emissiveColor = Color3.White();
  hull.attach(ship, metal);
  lights.attach(ship, glow);
}

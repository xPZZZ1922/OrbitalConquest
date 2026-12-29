import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { BiomeId } from "../strategic/biomes";

type Point = [number, number, number];
type Layer = [height: number, radius: number, shade: number];
interface Formation {
  palette: string[];
  layers: Layer[];
  height: number;
  width: number;
  lean: number;
}

// Profiles are read from the foot of each formation to its crown.
const formations: Record<BiomeId, Formation> = {
  volcanic: {
    palette: ["#321f29", "#513032", "#251e2c", "#ff6324"],
    layers: [[0, 1, 0], [0.65, 0.81, 1], [0.69, 0.8, 3], [0.96, 0.78, 2], [1, 0.63, 1]],
    height: 13, width: 2.4, lean: 0.05,
  },
  oceanic: {
    palette: ["#104151", "#286975", "#397e78", "#79b99c"],
    layers: [[0, 1, 0], [0.34, 0.6, 1], [0.75, 0.9, 1], [0.93, 0.75, 2], [1, 0.45, 3]],
    height: 10, width: 4.1, lean: 0.13,
  },
  glacial: {
    palette: ["#335574", "#488ab6", "#92d8fc", "#e7fcff"],
    layers: [[0, 1, 0], [0.22, 0.91, 1], [0.74, 0.68, 2], [1, 0.04, 3]],
    height: 16, width: 2.5, lean: 0.32,
  },
  desert: {
    palette: ["#8d482b", "#c07643", "#a45732", "#efbb78"],
    layers: [[0, 1, 0], [0.34, 0.59, 1], [0.75, 0.51, 2], [0.8, 0.78, 3], [0.96, 0.76, 1], [1, 0.64, 3]],
    height: 12, width: 4.4, lean: 0.04,
  },
};

// Walk clockwise around the square arena. Each side has the same outward clearance.
function perimeter(side: number, u: number, radius: number, height: number): Point {
  const offset = u * radius;
  switch (side) {
    case 0: return [offset, height, radius];
    case 1: return [radius, height, -offset];
    case 2: return [-offset, height, -radius];
    default: return [-radius, height, offset];
  }
}

/** A single static, vertex-coloured mesh. No physics, picking, texture loads or per-frame work. */
export function createBiomeTerrain(scene: Scene, biomeId: BiomeId, lowQuality: boolean): void {
  const style = formations[biomeId];
  const palette = style.palette.map((hex) => Color3.FromHexString(hex));
  const positions: number[] = [], indices: number[] = [], colors: number[] = [], normals: number[] = [];
  let seed = 7919;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function face(a: Point, b: Point, c: Point, shade: number, d?: Point) {
    const start = positions.length / 3;
    const color = palette[shade];
    const strength = 0.82 + random() * 0.18;
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      positions.push(...p);
      colors.push(color.r * strength, color.g * strength, color.b * strength, 1);
    }
    indices.push(start, start + 1, start + 2);
    if (d) indices.push(start, start + 2, start + 3);
  }

  // The 80-wide ground ends at 40. Keep the apron low until beyond the camera at 38 + 7.
  const segments = lowQuality ? 10 : 24;
  const ridge = [39.8, 46, 54, 66, 85].map((radius, band) =>
    Array.from({ length: segments * 4 }, (_, i) => {
      const h = [-0.01, 0.3, 2.5, 14, -2][band];
      return perimeter(Math.floor(i / segments), (i % segments) * 2 / segments - 1, radius, h * (0.5 + random()));
    }),
  );
  for (let band = 1; band < ridge.length; band++) {
    const near = ridge[band - 1], far = ridge[band];
    near.forEach((point, i) => {
      const j = (i + 1) % near.length;
      face(point, near[j], far[j], band % 2);
      face(point, far[j], far[i], band % 2);
    });
  }

  function spire(x: number, z: number, scale: number) {
    const height = 1 + style.height * scale;
    const radius = style.width * (0.5 + scale * 0.5);
    const sides = lowQuality ? 5 : 7;
    const angle = random() * Math.PI * 2;
    const lean = height * style.lean;
    const footprint = Array.from({ length: sides }, (_, i) => {
      const theta = angle + (i * 2 * Math.PI) / sides;
      const r = radius * (0.78 + random() * 0.22);
      return [r * Math.cos(theta), r * Math.sin(theta)];
    });
    let previous: Point[] = [];
    for (const [fraction, width, shade] of style.layers) {
      const ring = footprint.map(([dx, dz]): Point => [
        x + width * dx + Math.cos(angle) * lean * fraction,
        height * fraction - 1,
        z + width * dz + Math.sin(angle) * lean * fraction,
      ]);
      if (previous.length) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          face(previous[i], previous[j], ring[j], shade, ring[i]);
        }
      }
      previous = ring;
    }
    for (let i = 2; i < sides; i++) face(previous[0], previous[i - 1], previous[i], style.layers.at(-1)![2]);
  }

  for (let side = 0; side < 4; side++) {
    const groups = lowQuality ? 4 : 7;
    for (let i = 0; i < groups; i++) {
      const u = (i + 0.2 + random() * 0.6) * 2 / groups - 1;
      const scale = 0.68 + random() * 0.65;
      for (let k = 0; k < (lowQuality ? 2 : 4); k++) {
        const [x, , z] = perimeter(side, u + k * 0.055, 52 + random() * 4, 0);
        spire(x, z, scale * (1 - k * 0.2));
      }
    }
  }

  VertexData.ComputeNormals(positions, indices, normals);
  const mesh = new Mesh("biomeTerrain", scene);
  const data = new VertexData();
  Object.assign(data, { positions, indices, normals, colors });
  data.applyToMesh(mesh);
  const rock = new StandardMaterial("biomeRock", scene);
  rock.specularColor = biomeId === "glacial" ? new Color3(0.3, 0.4, 0.5) : Color3.Black();
  mesh.material = rock;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}

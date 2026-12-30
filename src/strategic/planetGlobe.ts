import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import { Control } from "@babylonjs/gui/2D/controls/control";
import type { BiomeId } from "./biomes";

type Color = readonly [number, number, number];
type PlanetType = BiomeId | "temperate";
interface Surface {
  low: Color;
  high: Color;
  air: Color;
  clouds: number;
}

const SURFACES: Record<PlanetType, Surface> = {
  temperate: { low: [26, 91, 161], high: [118, 162, 99], air: [75, 172, 255], clouds: 1 },
  oceanic: { low: [16, 95, 175], high: [67, 207, 192], air: [77, 210, 255], clouds: 0.83 },
  volcanic: { low: [73, 39, 35], high: [209, 80, 40], air: [255, 119, 79], clouds: 0.34 },
  glacial: { low: [76, 141, 197], high: [222, 242, 251], air: [152, 215, 255], clouds: 0.75 },
  desert: { low: [142, 80, 50], high: [236, 180, 113], air: [255, 187, 117], clouds: 0.38 },
};
const LUNAR: Surface = { low: [76, 81, 96], high: [170, 169, 163], air: [0, 0, 0], clouds: 0 };
const CITY_LIGHT: Color = [240, 149, 66];
const MAP_WIDTH = 128;
const MAP_HEIGHT = 64;
const TAU = 2 * Math.PI;

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Seamless texture at several frequencies, sampled on a sphere during projection. */
function texture(seed: number) {
  const next = random(seed);
  const samples = new Float32Array(MAP_WIDTH * MAP_HEIGHT);
  for (const columns of [6, 12, 24, 48]) {
    const rows = columns / 2;
    const values = Array.from({ length: columns * (rows + 1) }, next);
    for (let y = 0; y < MAP_HEIGHT; y++) {
      const v = y * rows / MAP_HEIGHT;
      const iy = Math.floor(v);
      let fy = v - iy;
      fy *= fy * (3 - 2 * fy);
      for (let x = 0; x < MAP_WIDTH; x++) {
        const u = x * columns / MAP_WIDTH;
        const ix = Math.floor(u);
        const nx = (ix + 1) % columns;
        let fx = u - ix;
        fx *= fx * (3 - 2 * fx);
        const a = values[iy * columns + ix] * (1 - fx) + values[iy * columns + nx] * fx;
        const b = values[(iy + 1) * columns + ix] * (1 - fx) + values[(iy + 1) * columns + nx] * fx;
        samples[y * MAP_WIDTH + x] += (a * (1 - fy) + b * fy) * 3 / columns;
      }
    }
  }
  return samples;
}

interface Projection {
  pixel: number;
  longitude: number;
  row: number;
  latitude: number;
  light: number;
  limb: number;
  alpha: number;
}

const projections = new Map<number, Projection[]>();

function sphereProjection(size: number) {
  const existing = projections.get(size);
  if (existing) return existing;
  const projection: Projection[] = [];
  const radius = size * 0.44;
  const tilt = 0.18;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - size / 2) / radius;
      const ny = (size / 2 - y - 0.5) / radius;
      const distance = Math.hypot(nx, ny);
      if (distance >= 1 + 0.5 / radius) continue;
      const nz = Math.sqrt(Math.max(0, 1 - distance * distance));
      const tiltedY = ny * Math.cos(tilt) + nx * Math.sin(tilt);
      const tiltedX = nx * Math.cos(tilt) - ny * Math.sin(tilt);
      const latitude = Math.asin(Math.max(-1, Math.min(1, tiltedY)));
      const row = Math.min(MAP_HEIGHT - 1, Math.floor((latitude / Math.PI + 0.5) * MAP_HEIGHT));
      projection.push({
        pixel: 4 * (y * size + x),
        longitude: (Math.atan2(tiltedX, nz) / TAU + 0.5) * MAP_WIDTH,
        row: row * MAP_WIDTH,
        latitude: Math.abs(latitude) / (Math.PI / 2),
        light: -0.69 * nx + 0.43 * ny + 0.57 * nz,
        limb: (1 - nz) ** 2,
        alpha: Math.min(1, (1 - distance) * radius + 0.5) * 255,
      });
    }
  }
  projections.set(size, projection);
  return projection;
}

/** A rotating, shaded sphere rendered into the map GUI at icon resolution. */
export class PlanetGlobe extends Control {
  private readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d")!;
  private readonly surface: Surface;
  private readonly projection: Projection[];
  private readonly pixels: ImageData;
  private terrain?: Float32Array;
  private clouds?: Float32Array;
  private cities?: Float32Array;
  private angle: number;
  private lastFrame = -1;
  private readonly rate: number;

  constructor(name: string, type: PlanetType, private readonly seed: number, private readonly moon = false) {
    super(name);
    this.surface = moon ? LUNAR : SURFACES[type];
    const size = moon ? 24 : type === "temperate" ? 80 : 52;
    this.canvas.width = this.canvas.height = size;
    this.projection = sphereProjection(size);
    this.pixels = this.ctx.createImageData(size, size);
    this.angle = seed % MAP_WIDTH;
    this.rate = moon ? 1.2 : 2.6 + seed % 5 * 0.3;
    if (type === "temperate") {
      const next = random(seed ^ 21019);
      this.cities = Float32Array.from({ length: MAP_WIDTH * MAP_HEIGHT }, () => next() ** 9);
    }
  }

  update(dt: number) {
    this.angle = (this.angle + this.rate * dt) % (MAP_WIDTH * 5);
    if (this.isVisible && this.lastFrame !== Math.floor(this.angle * 2)) this._markAsDirty();
  }

  override _draw(ctx: ICanvasRenderingContext) {
    const frame = Math.floor(this.angle * 2);
    if (frame !== this.lastFrame) {
      this.lastFrame = frame;
      this.paintSphere();
    }
    const { left, top, width, height } = this._currentMeasure;
    if (!this.moon) {
      const radius = Math.min(width, height) / 2;
      const x = left + width / 2;
      const y = top + height / 2;
      const glow = ctx.createRadialGradient(x, y, radius * 0.83, x, y, radius);
      const color = this.surface.air.join(",");
      glow.addColorStop(0, `rgba(${color},0.56)`);
      glow.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(left, top, width, height);
    }
    ctx.drawImage(this.canvas, left, top, width, height);
  }

  private paintSphere() {
    this.terrain ??= texture(this.seed);
    if (!this.moon) this.clouds ??= texture(this.seed ^ 714869);
    const { low, high, air, clouds } = this.surface;
    const { data } = this.pixels;
    for (const point of this.projection) {
      const { pixel, row, longitude, light, limb, latitude, alpha } = point;
      const terrainIndex = row + (Math.floor(longitude + this.angle) % MAP_WIDTH);
      const cloudIndex = row + (Math.floor(longitude + this.angle * 1.2) % MAP_WIDTH);
      const terrain = this.terrain[terrainIndex];
      let land = Math.max(0, Math.min(1, (terrain - 0.40) * 5));
      if (!this.moon) land = Math.max(land, Math.max(0, latitude - 0.79) * 3.3);
      const cloud = Math.max(0, ((this.clouds?.[cloudIndex] ?? 0) - 0.43) * 2.7) * clouds;
      const incident = Math.max(0, light);
      const illumination = 0.15 + 0.93 * incident;
      const atmosphere = limb * (0.06 + 0.36 * incident);
      const lamps = (this.cities?.[terrainIndex] ?? 0) * land * Math.max(0, -light) * (1 - cloud);
      for (let channel = 0; channel < 3; channel++) {
        const surface = low[channel] + (high[channel] - low[channel]) * land;
        data[pixel + channel] = (surface * (1 - cloud) + 242 * cloud) * illumination
          + atmosphere * air[channel] + lamps * CITY_LIGHT[channel];
      }
      data[pixel + 3] = alpha;
    }
    this.ctx.putImageData(this.pixels, 0, 0);
  }
}

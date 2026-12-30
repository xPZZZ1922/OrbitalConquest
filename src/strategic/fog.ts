import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { GRID, type createExploration } from "./exploration";
import { BASE_SCALE } from "./config";

interface Sensor {
  pos: { x: number; z: number };
  range: number;
}

/** A map-space mask between the orbits and the markers. Padding gives the
 * survey a continuous edge when the canvas interpolates the cells. */
export class Fog extends Control {
  private readonly bitmap = document.createElement("canvas");
  private readonly shadow = document.createElement("canvas");
  private readonly pixels = new ImageData(GRID + 2, GRID + 2);
  private readonly survey: ReturnType<typeof createExploration>;
  private revision = -1;
  private readonly span: number;
  private sensorKey?: string;

  constructor(survey: ReturnType<typeof createExploration>, private readonly radius: number) {
    super("fog");
    this.survey = survey;
    this.span = 2 * radius * BASE_SCALE * (GRID + 2) / GRID;
    this.bitmap.width = this.bitmap.height = GRID + 2;
    this.shadow.width = this.shadow.height = GRID + 2;
    this.isHitTestVisible = false;
    this.clipContent = false;
    this.zIndex = -1;
    for (let i = 3; i < this.pixels.data.length; i += 4) this.pixels.data[i] = 255;
  }

  setSensors(sensors: readonly Sensor[]) {
    const scale = GRID / (2 * this.radius);
    const circles = sensors.filter(sensor => sensor.range > 0).map(({ pos, range }) => [
      Math.round((GRID / 2 + pos.x * scale + 1) * 4) / 4,
      Math.round((GRID / 2 + pos.z * scale + 1) * 4) / 4,
      range * scale,
    ]);
    const key = circles.join(";");
    if (key === this.sensorKey) return;
    this.sensorKey = key;
    const ctx = this.shadow.getContext("2d")!;
    ctx.globalCompositeOperation = "copy";
    ctx.fillStyle = "rgba(2, 8, 19, 0.57)";
    ctx.fillRect(0, 0, GRID + 2, GRID + 2);
    ctx.globalCompositeOperation = "destination-out";
    for (const [x, y, r] of circles) {
      const edge = ctx.createRadialGradient(x, y, r * 0.81, x, y, r);
      edge.addColorStop(0, "#ffffff");
      edge.addColorStop(1, "#ffffff00");
      ctx.fillStyle = edge;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    this._markAsDirty();
  }

  override _draw(ctx: ICanvasRenderingContext) {
    if (this.revision !== this.survey.revision) {
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          if (this.survey.known(y * GRID + x)) {
            const i = y * GRID + x;
            const neighbours = Number(x > 0 && this.survey.known(i - 1))
              + Number(x < GRID - 1 && this.survey.known(i + 1))
              + Number(y > 0 && this.survey.known(i - GRID))
              + Number(y < GRID - 1 && this.survey.known(i + GRID));
            this.pixels.data[((y + 1) * (GRID + 2) + x + 1) * 4 + 3] = (4 - neighbours) * 34;
          }
        }
      }
      this.bitmap.getContext("2d")!.putImageData(this.pixels, 0, 0);
      this.revision = this.survey.revision;
    }
    const x = this.centerX - this.span / 2;
    const y = this.centerY - this.span / 2;
    // Cover the space beyond the survey grid even when the camera is far from home.
    const { width, height } = this._currentMeasure;
    const root = this.parent!;
    const margin = Math.max(width + Math.abs(root.leftInPixels), height + Math.abs(root.topInPixels)) / root.scaleX;
    ctx.fillStyle = "#000000";
    ctx.fillRect(x - margin, y - margin, this.span + 2 * margin, margin + 1);
    ctx.fillRect(x - margin, y + this.span - 1, this.span + 2 * margin, margin + 1);
    ctx.fillRect(x - margin, y, margin + 1, this.span);
    ctx.fillRect(x + this.span - 1, y, margin + 1, this.span);
    ctx.drawImage(this.shadow, x, y, this.span, this.span);
    ctx.drawImage(this.bitmap, x, y, this.span, this.span);
  }
}

const CLOUD_WIDTH = 480;
const CLOUD_HEIGHT = 280;

function cloudNoise(columns: number, rows: number) {
  const values = Float32Array.from({ length: columns * rows }, () => Math.random());
  return (x: number, y: number) => {
    const px = x * (columns - 1);
    const py = y * (rows - 1);
    const ix = Math.min(columns - 2, Math.floor(px));
    const iy = Math.min(rows - 2, Math.floor(py));
    let u = px - ix;
    let v = py - iy;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const offset = iy * columns + ix;
    const north = values[offset] * (1 - u) + values[offset + 1] * u;
    const south = values[offset + columns] * (1 - u) + values[offset + columns + 1] * u;
    return north * (1 - v) + south * v;
  };
}

function bakeCloud(red: number, green: number, blue: number, slope: number) {
  const canvas = document.createElement("canvas");
  canvas.width = CLOUD_WIDTH;
  canvas.height = CLOUD_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const pixels = ctx.createImageData(CLOUD_WIDTH, CLOUD_HEIGHT);
  const broad = cloudNoise(9, 7);
  const middle = cloudNoise(19, 13);
  const fine = cloudNoise(43, 29);
  const grains = cloudNoise(88, 56);
  for (let y = 0; y < CLOUD_HEIGHT; y++) {
    for (let x = 0; x < CLOUD_WIDTH; x++) {
      const u = x / CLOUD_WIDTH;
      const v = y / CLOUD_HEIGHT;
      const turbulence = broad(u, v) * 0.49 + middle(u, v) * 0.29 + fine(u, v) * 0.16 + grains(u, v) * 0.06;
      const spine = 0.5 + slope * (u - 0.5) + Math.sin(u * 7) * 0.1;
      const falloff = Math.max(0, 1 - Math.hypot((u - 0.5) * 1.8, (v - spine) * 3.0));
      // Integrate a short ray through the cloud. The flanks have a thinner
      // column of gas, and the illuminated front scatters more light.
      let transmission = 1;
      let scattered = 0;
      for (let step = 0; step < 6; step++) {
        const depth = (step + 0.5) / 6;
        const sampleX = Math.max(0, Math.min(1, u + (depth - 0.5) * 0.16));
        const sampleY = Math.max(0, Math.min(1, v + (depth - 0.5) * 0.22));
        const pocket = middle(sampleX, sampleY) - 0.5;
        const thickness = Math.max(0, 1 - ((depth - 0.48) * 1.8) ** 2);
        const density = Math.max(0, (turbulence + pocket * 0.36 - 0.37) * falloff * thickness);
        const absorbed = Math.min(0.8, density * 1.16);
        scattered += transmission * absorbed * (1 - depth) * Math.max(0, pocket + 0.3);
        transmission *= 1 - absorbed;
      }
      const i = (y * CLOUD_WIDTH + x) * 4;
      pixels.data[i] = red + 220 * scattered;
      pixels.data[i + 1] = green + 290 * scattered;
      pixels.data[i + 2] = blue + 330 * scattered;
      pixels.data[i + 3] = Math.min(175, 250 * (1 - transmission));
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

/** Depth-separated cloud volumes, integrated into textures and composited behind the map. */
export class Nebula extends Control {
  private readonly layers = [
    { texture: bakeCloud(43, 75, 145, -0.46), depth: 0.23, phase: 0 },
    { texture: bakeCloud(111, 43, 113, 0.37), depth: 0.52, phase: 2 },
    { texture: bakeCloud(48, 111, 128, -0.53), depth: 0.84, phase: 4 },
  ];
  private readonly stars = document.createElement("canvas");
  private time = 0;
  private frame = 0;
  private panX = 0;
  private panY = 0;
  private zoom = 1;

  constructor() {
    super("nebula");
    this.isHitTestVisible = false;
    this.stars.width = 1024;
    this.stars.height = 640;
    const ctx = this.stars.getContext("2d")!;
    for (let i = 0; i < 950; i++) {
      const x = Math.random() * this.stars.width;
      const y = Math.random() * this.stars.height;
      ctx.fillStyle = `rgba(186,214,255,${0.13 + Math.random() * 0.46})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  update(dt: number, panX: number, panY: number, zoom: number) {
    this.time += dt;
    const frame = Math.floor(this.time * 15);
    if (this.frame === frame && this.panX === panX && this.panY === panY && this.zoom === zoom) return;
    this.frame = frame;
    this.panX = panX;
    this.panY = panY;
    this.zoom = zoom;
    this._markAsDirty();
  }

  override _draw(ctx: ICanvasRenderingContext) {
    const { left, top, width, height } = this._currentMeasure;
    ctx.fillStyle = "#0c1930";
    ctx.fillRect(left, top, width, height);
    const shiftX = Math.tanh(this.panX / (width || 1)) * width;
    const shiftY = Math.tanh(this.panY / (height || 1)) * height;
    ctx.save();
    for (const { texture, depth, phase } of this.layers) {
      const expansion = 1.35 + depth * (0.35 + Math.tanh(this.zoom - 1) * 0.18);
      const drift = this.time * (0.031 + depth * 0.024) + phase;
      const x = left - width * (expansion - 1) / 2 + shiftX * depth * 0.19 + Math.sin(drift) * width * depth * 0.09;
      const y = top - height * (expansion - 1) / 2 + shiftY * depth * 0.20 + Math.cos(drift) * height * depth * 0.09;
      ctx.globalAlpha = 0.85 + 0.15 * Math.cos(drift);
      ctx.drawImage(texture, x, y, width * expansion, height * expansion);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(this.stars, left - width * 0.06 + shiftX * 0.035, top - height * 0.06 + shiftY * 0.035, width * 1.12, height * 1.12);
    ctx.restore();
  }
}

import {illustration} from "./levelArt";
import { districts, districtScale } from "./planetFrame";
import type { DevelopTarget } from "./types";
﻿import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import { Control } from "@babylonjs/gui/2D/controls/control";
import type { BiomeId } from "./biomes";

const artwork = new Image();
artwork.src = "assets/districts.png";
const contours = districts.map(([, , , path]) => new Path2D(path));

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

  private readonly ocean: boolean;
  settlement?: DevelopTarget;
  development?: {terraform:number;wonder:number;occupied?:boolean};
  private readonly active: boolean;
  readonly giant: boolean;
  constructor(name: string, type: PlanetType, private readonly seed: number, private readonly moon = false) {
    super(name);
    this.ocean = type === "temperate" || type === "oceanic";
    this.active = !moon && type === "volcanic";
    this.giant = !moon && seed >= 101 && seed % 4 === 1 && !this.active;
    this.clipContent = false;
    this.surface = moon ? LUNAR : SURFACES[type];
    const size = moon ? 24 : type === "temperate" ? 80 : 52;
    this.canvas.width = this.canvas.height = size;
    this.projection = sphereProjection(size);
    this.pixels = this.ctx.createImageData(size, size);
    this.angle = seed % MAP_WIDTH;
    this.rate = moon ? 1.2 : 2.6 + seed % 5 * 0.3;
    if (!moon) {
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
    const ring = (front:boolean) => {
      if (!this.giant) return;
      ctx.save();
      ctx.translate(left+width/2, top+height/2);
      ctx.rotate(-.32);
      ctx.scale(1,.32);
      for(let i=0;i<64;i++){
        const angle = (i+this.angle*.06)*Math.PI/32;
        if((Math.sin(angle)>0)!==front)continue;
        const radius=width*(.69+.046*Math.sin(i*74));
        ctx.beginPath();
        ctx.arc(radius*Math.cos(angle),radius*Math.sin(angle),1.1+i%3*.32,0,Math.PI*2);
        ctx.fillStyle=i%3?"#dfa776":"#fff0cd";
        ctx.fill();
      }
      ctx.restore();
    };
    ring(false);
    ctx.drawImage(this.canvas, left, top, width, height);
    ring(true);
    if (this.settlement && artwork.naturalWidth) {
      const canvas = ctx as CanvasRenderingContext2D;
      canvas.save();
      canvas.translate(left + width / 2, top + height / 2);
      canvas.scale(width / 320, height / 320);
      canvas.imageSmoothingEnabled = true;
      canvas.imageSmoothingQuality = "high";
      const terrain=this.development?.terraform??0;
      if (this.ocean||terrain) {
        canvas.globalAlpha=this.ocean?1:terrain/3;
        canvas.save();
        canvas.beginPath();
        canvas.arc(0,0,153,0,Math.PI*2);
        canvas.clip();
        canvas.drawImage(artwork, 630, 247, 276, 276, -153,-153,306,306);
        canvas.restore();
      }
      canvas.globalAlpha=1;
      const clock=this.angle;
      if(this.development?.wonder){
        canvas.save();
        canvas.rotate(-.32);
        canvas.scale(1,.48);
        canvas.lineWidth=6;
        canvas.strokeStyle=this.development.wonder===1?"#ffd078":"#85ffdc";
        canvas.beginPath();canvas.arc(0,0,205,0,Math.PI);canvas.stroke();canvas.restore();
      }
      if(this.development?.occupied){
        canvas.fillStyle="#ff2e4055";canvas.beginPath();canvas.arc(0,0,150,0,Math.PI*2);canvas.fill();
      }
      // Roads and city blocks expand from the capital as citizens settle.
      const urban=this.urbanization();
      canvas.save();canvas.beginPath();canvas.arc(0,0,145,0,Math.PI*2);canvas.clip();
      canvas.strokeStyle="#9ab9bb";canvas.lineWidth=1+urban*2;canvas.globalAlpha=.3+urban*.4;
      for(let n=0;n<Math.ceil(urban*12);n++){
        const a=n*2.399,r=40+urban*100;
        canvas.beginPath();canvas.moveTo(0,0);canvas.lineTo(Math.cos(a)*r,Math.sin(a)*r);canvas.stroke();
        for(let j=1;j<Math.ceil(urban*8);j++){
          const x=Math.cos(a)*j*17,y=Math.sin(a)*j*17;
          canvas.fillStyle=Math.cos(clock*.12+a)<0?"#ffdf8a":"#637d92";
          canvas.fillRect(x,y,4+urban*4,3+urban*3);
        }
      }
      canvas.restore();
      districts.forEach(([id, x, y], i) => {
        const building = this.settlement!.buildings.find(b => b.id === id);
        if (!building?.level) return;
        const scale = districtScale(building.level);
        canvas.save();
        const offsetX = id === "powerplant" ? -161 : x - 768;
        const offsetY = id === "powerplant" ? -5 : y - 385;
        // Keep smaller buildings anchored to the horizon as they grow.
        const inset = (1 - scale) * (offsetY > 175 ? 75 : 24);
        const factor = .92 - inset / Math.hypot(offsetX, offsetY);
        canvas.translate(offsetX * factor, offsetY * factor);
        canvas.scale(scale * .92, scale * .92);
        const sprite=building.level<10?illustration(id,building.level):undefined;
        if(!building.damaged && id==="factory"){
          for(let j=0;j<3;j++){
            const a=(clock*.3+j/3)%1;
            canvas.fillStyle="rgba(224,235,246,"+(.65*(1-a))+")";
            canvas.beginPath();canvas.arc(7+18*a,-62-46*a,5+8*a,0,Math.PI*2);canvas.fill();
          }
        }
        if(sprite){
          const d=id==="habitat"?145:100;
          const w=Math.min(120,d*sprite.width/sprite.height);
          const h=w*sprite.height/sprite.width;
          canvas.globalAlpha=building.damaged?.48:1;
          canvas.drawImage(sprite,-w/2,-h,w,h);
          canvas.restore();return;
        }
        canvas.translate(-x, -y);
        canvas.clip(contours[i]);
        canvas.drawImage(artwork, x - 100, y - 145, 190, 165, x - 100, y - 145, 190, 165);
        if (building.damaged) {
          canvas.fillStyle = "rgba(200,35,16,.58)";
          canvas.fillRect(x - 110, y - 160, 220, 190);
        }
        canvas.restore();
      });
      if(this.settlement.population>0){
        for(let i=0;i<Math.min(24,this.settlement.population);i++){
          const phase=i*2.4+clock*.025;
          const r=i%4===0?140:62+18*(i%4);
          canvas.fillStyle=i%4===0?"#afffff":"rgba(255,221,129,"+(.6+.38*Math.sin(clock+i))+")";
          canvas.fillRect(Math.cos(phase)*r,Math.sin(phase)*r,4,3);
        }
      }
      canvas.restore();
    }
    if(!this.moon && this.seed>=101 && this.seed%3===0){
      const a=this.angle*.14;
      ctx.beginPath();
      ctx.arc(left+width*(.5+.88*Math.cos(a)),top+height*(.5+.57*Math.sin(a)),width*.085,0,Math.PI*2);
      ctx.fillStyle="#bbcddd";
      ctx.fill();
    }
  }

  private urbanization(){
    const world=this.settlement;
    if(!world)return 0;
    const levels=world.buildings.reduce((n,b)=>n+Math.min(10,b.level)*(b.damaged?.5:1),0);
    return Math.min(1,world.population/65+levels/95);
  }

  private paintSphere() {
    const urban=this.urbanization();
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
      const night=Math.max(0,-light);
      const density=this.cities?.[terrainIndex]??0;
      const lamps=urban*Math.max(.25,land)*night*(1-cloud*.7)*
        (density>1-urban*.85 ? 2.7 : density*1.4);
      for (let channel = 0; channel < 3; channel++) {
        let surface = low[channel] + (high[channel] - low[channel]) * land;
        if(this.giant) surface = [214,152,99][channel] + 34*Math.sin(row/MAP_WIDTH*.62+terrain*3);
        data[pixel + channel] = (surface * (1 - cloud) + 242 * cloud) * illumination
          + atmosphere * air[channel] + lamps * CITY_LIGHT[channel];
        if(this.active && Math.abs(terrain-.53)<.014) data[pixel+channel]+=[200,90,15][channel]*(.8+.2*Math.sin(this.angle));
      }
      data[pixel + 3] = alpha;
    }
    this.ctx.putImageData(this.pixels, 0, 0);
  }
}

// Short-lived tactical effects draw together in map space and follow its pan and zoom.
import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { BASE_SCALE } from "./config";

interface Point {
  x: number;
  y: number;
}

interface Effect {
  startsAt: number;
  duration: number;
  paint: (ctx: ICanvasRenderingContext, t: number) => void;
}

const MIN_REACH = 90;
const MAX_EFFECTS = 180;
const WIN = "#73e7ff";
const HOSTILE = "#ff7968";

function mapPoint(pos: Vector3): Point {
  return { x: pos.x * BASE_SCALE, y: pos.z * BASE_SCALE };
}

function ring(ctx: ICanvasRenderingContext, at: Point, radius: number, start = 0, end = Math.PI * 2) {
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, start, end);
}

function beam(ctx: ICanvasRenderingContext, from: Point, to: Point, color: string, width: number, alpha: number) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

class BattleLayer extends Control {
  private readonly effects: Effect[] = [];
  private clock = 0;
  readonly wrecks: Point[] = [];

  leaveDebris(at: Point) {
    // Keep an old battlefield recognizable without accumulating unlimited draw calls.
    if (this.wrecks.some(p => Math.hypot(p.x - at.x, p.y - at.y) < 45)) return;
    this.wrecks.push(at);
    if (this.wrecks.length > 32) this.wrecks.shift();
  }

  constructor() {
    super("battleFx");
    this.isHitTestVisible = false;
    this.clipContent = false;
    this.zIndex = 20;
  }

  add(delay: number, duration: number, paint: Effect["paint"]) {
    if (this.effects.length >= MAX_EFFECTS) this.effects.shift();
    this.effects.push({ startsAt: this.clock + delay, duration, paint });
    this._markAsDirty();
  }

  update(dt: number) {
    this.clock += dt;
    if (this.effects.length === 0) return;
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];
      if (this.clock >= effect.startsAt + effect.duration) this.effects.splice(i, 1);
    }
    this._markAsDirty();
  }

  override _draw(ctx: ICanvasRenderingContext) {
    ctx.translate(this.centerX, this.centerY);
    for (const p of this.wrecks) {
      for (let i = 0; i < 10; i++) {
        const phase = i * 2.4 + p.x;
        const x = p.x + Math.cos(phase) * (16 + 3 * i);
        const y = p.y + Math.sin(phase) * (18 + i);
        beam(ctx, { x, y }, { x: x + Math.cos(i) * 5, y: y + Math.sin(i) * 5 }, "#a8bacd", 1 + i % 2, 0.58);
      }
    }
    ctx.globalAlpha = 1;
    for (const effect of this.effects) {
      const time = this.clock - effect.startsAt;
      if (time >= 0) effect.paint(ctx, time / effect.duration);
    }
  }
}

export function createBattleFx(mapRoot: Container, saved: Point[] = []) {
  const layer = new BattleLayer();
  mapRoot.addControl(layer);
  layer.wrecks.push(...saved.slice(-32));

  function shield(at: Point, source: Point, color: string, delay: number) {
    const heading = Math.atan2(source.y - at.y, source.x - at.x);
    layer.add(delay, 0.32, (ctx, t) => {
      const spread = 0.45 + t * 1.65;
      ctx.globalAlpha = (1 - t) * 0.32;
      ctx.fillStyle = color;
      ring(ctx, at, 15 + t * 16, heading - spread, heading + spread);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5 - 1.6 * t;
      ctx.globalAlpha = (1 - t) * 0.9;
      ring(ctx, at, 15 + t * 16, heading - spread, heading + spread);
      ctx.stroke();
    });
  }

  function laser(from: Point, to: Point, color: string, delay: number) {
    layer.add(delay, 0.18, (ctx, t) => {
      const pulse = (1 - t) ** 1.6;
      beam(ctx, from, to, color, 9, pulse * 0.20);
      beam(ctx, from, to, color, 3.6, pulse * 0.80);
      beam(ctx, from, to, "#fff9e4", 1.2, pulse);
    });
    shield(to, from, color, delay);
  }

  function missile(from: Point, to: Point, color: string, delay: number, bend: number) {
    const flight = 0.47 + Math.abs(bend) / 260;
    const heading = Math.atan2(to.y - from.y, to.x - from.x);
    const curve = {
      x: (from.x + to.x) / 2 - Math.sin(heading) * bend,
      y: (from.y + to.y) / 2 + Math.cos(heading) * bend,
    };
    const pointAt = (t: number) => {
      const eased = t * (0.62 + 0.38 * t);
      const n = 1 - eased;
      return {
        x: n * n * from.x + 2 * n * eased * curve.x + eased * eased * to.x,
        y: n * n * from.y + 2 * n * eased * curve.y + eased * eased * to.y,
      };
    };
    layer.add(delay, flight, (ctx, t) => {
      let next = pointAt(t);
      for (let i = 1; i <= 8; i++) {
        const previous = pointAt(Math.max(0, t - i * 0.024));
        beam(ctx, next, previous, color, 5.6 - i * 0.5, 0.76 - i * 0.083);
        next = previous;
      }
      const head = pointAt(t);
      ctx.fillStyle = "#fff3c0";
      ctx.globalAlpha = 1;
      ring(ctx, head, 2.5);
      ctx.fill();
    });
    shield(to, from, color, delay + flight);
  }

  function blast(at: Point, color: string, delay: number) {
    layer.leaveDebris(at);
    const fragments = Array.from({ length: 13 }, (_, i) => {
      const angle = i * Math.PI * 2 / 13 + Math.random() * 0.43;
      const reach = 19 + Math.random() * 58;
      return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, spin: (Math.random() - 0.5) * 15, size: 1 + Math.random() * 4 };
    });
    layer.add(delay, 0.92, (ctx, t) => {
      const travel = 1 - (1 - t) ** 2;
      ctx.strokeStyle = color;
      ctx.globalAlpha = (1 - t) ** 2;
      ctx.lineWidth = 4 - t * 3;
      ring(ctx, at, 8 + travel * 53);
      ctx.stroke();

      ctx.fillStyle = "#fff0b1";
      ctx.globalAlpha = (1 - t) ** 6;
      ring(ctx, at, 6 + travel * 28);
      ctx.fill();

      for (const fragment of fragments) {
        const center = { x: at.x + fragment.x * travel, y: at.y + fragment.y * travel };
        const angle = fragment.spin * t;
        const dx = Math.cos(angle) * fragment.size;
        const dy = Math.sin(angle) * fragment.size;
        beam(ctx, { x: center.x - dx, y: center.y - dy }, { x: center.x + dx, y: center.y + dy }, color, 2, 1 - t);
      }
    });
  }

  /** Both sides trade fire between the two points; won means the attacker was repelled. */
  function skirmish(attacker: Vector3, defender: Vector3, won: boolean) {
    const attackerPoint = mapPoint(attacker);
    const defenderPoint = mapPoint(defender);
    const distance = Math.hypot(attackerPoint.x - defenderPoint.x, attackerPoint.y - defenderPoint.y);
    if (distance < MIN_REACH) {
      const heading = distance > 1
        ? Math.atan2(attackerPoint.y - defenderPoint.y, attackerPoint.x - defenderPoint.x)
        : Math.random() * Math.PI * 2;
      attackerPoint.x = defenderPoint.x + Math.cos(heading) * MIN_REACH;
      attackerPoint.y = defenderPoint.y + Math.sin(heading) * MIN_REACH;
    }
    for (let i = 0; i < 6; i++) {
      const outgoing = i % 2 === 0;
      const from = outgoing ? attackerPoint : defenderPoint;
      const to = outgoing ? defenderPoint : attackerPoint;
      const color = outgoing ? HOSTILE : WIN;
      laser(from, { x: to.x + (Math.random() - 0.5) * 14, y: to.y + (Math.random() - 0.5) * 14 }, color, i * 0.095);
    }
    missile(attackerPoint, defenderPoint, HOSTILE, 0.12, 47);
    missile(defenderPoint, attackerPoint, WIN, 0.26, 37);
    blast(won ? attackerPoint : defenderPoint, won ? "#ffd27a" : HOSTILE, 0.91);
  }

  return {
    debris: () => layer.wrecks.map(p => ({ ...p })),
    salvage(at:Point){
      const i=layer.wrecks.indexOf(at);
      if(i>=0)layer.wrecks.splice(i,1);
    },
    nearby: (visible:(pos:{x:number;z:number})=>boolean) =>
      layer.wrecks.find(w=>visible({x:w.x/BASE_SCALE,z:w.y/BASE_SCALE})),
    skirmish,
    volley(from:Vector3,to:Vector3){
      const a=mapPoint(from),b=mapPoint(to);
      missile(a,b,WIN,0,38);
      missile(a,b,WIN,.17,-38);
      laser(a,b,WIN,.28);
    },
    damage(at:Vector3,severity:number){
      const center=mapPoint(at);
      for(let i=0;i<Math.ceil(severity*6);i++){
        const x=center.x+Math.random()*20-10,y=center.y+Math.random()*16-8;
        layer.add(i*.08,.58,(ctx,t)=>{
          ctx.globalAlpha=(1-t)*.85;
          ctx.fillStyle=t<.35?"#ffbb55":"#694f50";
          ring(ctx,{x:x+8*t,y:y-19*t},1+4*t);
          ctx.fill();
        });
      }
    },
    blast: (at: Vector3, color = "#ffd27a") => blast(mapPoint(at), color, 0),
    update: (dt: number) => layer.update(dt),
  };
}

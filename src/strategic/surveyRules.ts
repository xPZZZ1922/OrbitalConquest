import {validPower,type TitanPower} from "../mission/titanBridge.ts";
import type { Position } from "./galacticEnvironment";

export function readPower(raw: unknown): TitanPower {
  if(validPower(raw)) return [...raw];
  return [2,2,2,2];
}
export const powerGain = (points: number) => (8+points)/10;
export const SURVEY_RADIUS = 24;
export const archiveBonus = (count:number) => 1 - Math.min(4,Math.max(0,count)) * .05;
export const solarRange = (event:number) => event===1 ? .65 : event===4 ? .5 : 1;

// Reserve distinct IDs from the ordinary survey rewards and black hole deposits.
export function ancientWrecks(bodies: readonly Position[]) {
  return bodies.filter((body,i)=>i%12===1 && Math.hypot(body.x,body.z)>12).slice(0,4)
    .map(({x,z},i)=>({id:200000+i,pos:{x:.82*x-.32*z,z:.32*x+.82*z}}));
}

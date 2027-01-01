import { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { BASE_SCALE } from "./config";
import { hullColors, shipHeading, shipSprites, type Hull } from "./shipArt";
import type { ColonistShip } from "./types";
import { createIconBadge } from "./ui";

function attachMarker(mapRoot: Container, name: string, image: Control, color: string) {
  const ring = new Ellipse(`ring-${name}`);
  ring.widthInPixels = 46;
  ring.heightInPixels = 46;
  ring.thickness = 2;
  ring.color = color;
  ring.background = "transparent";
  ring.isVisible = false;
  ring.isHitTestVisible = false;

  for (const control of [ring, image]) {
    control.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    control.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(control);
  }
  return { ring, image };
}

/** Small map instruments such as the reconnaissance probe retain their circular badge. */
export function createShipMarker(mapRoot: Container, name: string, icon: string, color: string, size: number) {
  return attachMarker(mapRoot, name, createIconBadge(name, icon, color, size), color);
}

const engines = new WeakMap<Control, Image>();

export function createVesselMarker(mapRoot: Container, name: string, role: Hull) {
  const art = shipSprites(role);
  const image = new Container(name);
  image.widthInPixels = image.heightInPixels = role === "raider" ? 40 : role === "frigate" ? 50 : role === "carrier" ? 58 : 42;
  image.isHitTestVisible = role !== "raider";
  const engine = new Image(name + "-jet", art.exhaust);
  engine.transformCenterY = 68 / 96;
  engine.isVisible = false;
  engines.set(image, engine);
  for (const layer of [engine, new Image(name + "-hull", art.hull)]) {
    layer.isHitTestVisible = false;
    image.addControl(layer);
  }
  return attachMarker(mapRoot, name, image, hullColors[role]);
}

import {customHull} from "./armada";
const fitted=new WeakMap<Control,number>();
export function equipOutfit(ship:ColonistShip,code:number){
  if(fitted.get(ship.image)===code)return;
  const hull=(ship.image as Container).children[1] as Image;
  hull.source=customHull(code);fitted.set(ship.image,code);
}

export function equipTitan(ship:ColonistShip){
  const hull=(ship.image as Container).children[1] as Image;
  hull.source=shipSprites("titan").hull;
  ship.ring.widthInPixels=ship.ring.heightInPixels=108;
}

export function placeMarker(ship: ColonistShip) {
  const { x, z } = ship.mapPosition;
  for (const control of [ship.image, ship.ring]) {
    control.leftInPixels = x * BASE_SCALE;
    control.topInPixels = z * BASE_SCALE;
  }
  const engine = engines.get(ship.image);
  if (!engine) return;
  const heading = shipHeading(x, z, ship.target);
  engine.isVisible = heading !== null;
  if (heading !== null) {
    ship.image.rotation = heading;
    engine.scaleY = 0.88 + 0.12 * Math.sin(performance.now() * 0.025);
  }
}

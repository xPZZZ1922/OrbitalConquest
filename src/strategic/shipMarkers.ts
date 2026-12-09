import type { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { BASE_SCALE } from "./config";
import type { ColonistShip } from "./types";
import { createIconBadge } from "./ui";

/** The badge of a ship on the map, with the ring shown while it is selected. */
export function createShipMarker(mapRoot: Container, name: string, icon: string, color: string, size: number) {
  const ring = new Ellipse(`ring-${name}`);
  ring.widthInPixels = 46;
  ring.heightInPixels = 46;
  ring.thickness = 2;
  ring.color = color;
  ring.background = "transparent";
  ring.isVisible = false;
  ring.isHitTestVisible = false;

  const image = createIconBadge(name, icon, color, size);
  for (const control of [ring, image]) {
    control.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    control.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(control);
  }
  return { ring, image };
}

export function placeMarker(ship: ColonistShip) {
  for (const control of [ship.image, ship.ring]) {
    control.leftInPixels = ship.mapPosition.x * BASE_SCALE;
    control.topInPixels = ship.mapPosition.z * BASE_SCALE;
  }
}

import type { Container } from "@babylonjs/gui/2D/controls/container";
import type { Control } from "@babylonjs/gui/2D/controls/control";
import { BASE_SCALE, RADAR_ICON } from "./config";
import { createProbeFlight } from "./probeFlight";
import { createShipMarker } from "./shipMarkers";

export function createProbe(mapRoot: Container, zoomIndependentControls: Control[], refreshZoom: () => void) {
  return createProbeFlight(() => {
    const { image, ring } = createShipMarker(mapRoot, "probe", RADAR_ICON, "#7aeaff", 22);
    const controls = [image, ring];
    ring.isVisible = true;
    ring.thickness = 2;
    zoomIndependentControls.push(...controls);
    refreshZoom();
    return {
      draw(x, z, seconds) {
        for (const control of controls) {
          control.leftInPixels = x * BASE_SCALE;
          control.topInPixels = z * BASE_SCALE;
        }
        const pulse = (seconds * 1.5) % 1;
        ring.widthInPixels = ring.heightInPixels = 24 + pulse * 24;
        ring.alpha = 1 - pulse;
      },
      dispose() {
        for (const control of controls) {
          const index = zoomIndependentControls.indexOf(control);
          if (index !== -1) zoomIndependentControls.splice(index, 1);
          control.dispose();
        }
      },
    };
  });
}

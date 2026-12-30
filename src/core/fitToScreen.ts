import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import type { Control } from "@babylonjs/gui/2D/controls/control";
import type { Scene } from "@babylonjs/core/scene";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";

const MARGIN = 8;

function shrink(control: Control, width: number, height: number) {
  const wanted = control.widthInPixels;
  const tall = control.heightInPixels;
  const scale = Math.min(1, (width - MARGIN) / wanted, (height - MARGIN) / tall);
  if (control.scaleX !== scale) control.scaleX = control.scaleY = scale;
}

/** On narrow screens, shrinks the windows and bars that would otherwise be cut off. */
export function fitToScreen(ui: AdvancedDynamicTexture, scene: Scene) {
  scene.onBeforeRenderObservable.add(() => {
    const { width, height } = ui.getSize();
    for (const control of ui.rootContainer.children) {
      if (!(control instanceof Rectangle) || !control.isVisible) continue;
      // Full-screen backdrops hold their dialog as a child.
      if (control.name === "topBar" || control.name === "dock") shrink(control, width, height);
      else if (control.widthInPixels >= width) control.children.forEach((child) => shrink(child, width, height));
      else if (control.widthInPixels > 150) shrink(control, width, height);
    }
  });
}

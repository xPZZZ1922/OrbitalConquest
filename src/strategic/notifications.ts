import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { createIcon, label, place, THEME, type IconName } from "../core/hudTheme";

const DURATION_MS = 5000;

export interface Proclamation {
  quote: string;
  emblem: IconName;
  /** Bad news is framed in red. */
  grave: boolean;
}

/** Short messages under the resource bar; the important ones carry the ruler's words. */
export function createNotifications(ui: AdvancedDynamicTexture) {
  const stack = new StackPanel("notificationStack");
  stack.spacing = 6;
  stack.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  stack.topInPixels = 66;
  stack.isHitTestVisible = false;
  stack.zIndex = 15;
  ui.addControl(stack);

  let counter = 0;
  return (message: string, proclamation?: Proclamation) => {
    const row = new Rectangle(`notify-${counter++}`);
    row.widthInPixels = proclamation ? 400 : 340;
    row.heightInPixels = proclamation ? 62 : 36;
    row.cornerRadius = proclamation ? 12 : 6;
    row.thickness = 1;
    row.color = proclamation ? (proclamation.grave ? THEME.danger : THEME.warning) : THEME.border;
    row.background = THEME.panel;
    row.isHitTestVisible = false;
    if (proclamation) {
      const emblem = createIcon(proclamation.emblem, row.color, 28);
      emblem.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      emblem.leftInPixels = 14;
      row.addControl(emblem);
      const words = label(`${row.name}-quote`, 13, THEME.text);
      words.text = `« ${proclamation.quote} »`;
      words.fontFamily = "Georgia, serif";
      words.textWrapping = true;
      place(row, words, 48, 4, 342, 34);
      const fact = label(`${row.name}-fact`, 11, THEME.muted);
      fact.text = message;
      fact.textWrapping = true;
      place(row, fact, 48, 37, 342, 22);
    } else {
      const text = label(`${row.name}-text`, 13, THEME.text);
      text.text = message;
      text.textWrapping = true;
      row.addControl(text);
    }
    stack.addControl(row);
    window.setTimeout(() => row.dispose(), DURATION_MS);
  };
}

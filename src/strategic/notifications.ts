import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { tr } from "../core/language";
import { createIcon, label, place, THEME, type IconName } from "../core/hudTheme";

const DURATION_MS = 5000;
/** More than this many at once and the oldest goes. */
const MAX_VISIBLE = 4;
/** Bad news: raids, losses, sacked colonies, broken truces. */
const BAD_NEWS = /raid|attaqu|pillée|perdu|détruit|rompu|trahi|sabotage de l'ennemi|brouillage/i;

/** The text of a notification, minus a trailing repeat count. */
export const withCount = (message: string, count: number) => (count > 1 ? `${tr(message)} (×${count})` : message);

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
  const live: Array<{ message: string; row: Rectangle; text?: ReturnType<typeof label>; count: number; timer: number }> = [];
  const dismiss = (entry: (typeof live)[number]) => {
    window.clearTimeout(entry.timer);
    entry.row.dispose();
    const at = live.indexOf(entry);
    if (at !== -1) live.splice(at, 1);
  };
  return (message: string, proclamation?: Proclamation) => {
    // The same plain message again: bump its counter and its timer instead of stacking a copy.
    const twin = !proclamation && live.find((entry) => entry.message === message && entry.text);
    if (twin && twin.text) {
      twin.count++;
      twin.text.text = withCount(message, twin.count);
      window.clearTimeout(twin.timer);
      twin.timer = window.setTimeout(() => dismiss(twin), DURATION_MS);
      return;
    }
    while (live.length >= MAX_VISIBLE) dismiss(live[0]);
    const row = new Rectangle(`notify-${counter++}`);
    row.widthInPixels = proclamation ? 400 : 340;
    row.heightInPixels = proclamation ? 62 : 36;
    row.cornerRadius = proclamation ? 20 : 18;
    row.thickness = 1;
    row.color = proclamation ? (proclamation.grave ? THEME.danger : THEME.warning) : BAD_NEWS.test(message) ? THEME.danger : "#74e4cc";
    row.background = row.color === THEME.danger ? "#42151cf5" : "#08252df5";
    row.shadowColor = row.color + "55";
    row.shadowBlur = 8;
    row.isHitTestVisible = false;
    let plain: ReturnType<typeof label> | undefined;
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
      plain = text;
    }
    stack.addControl(row);
    const entry = { message, row, text: plain, count: 1, timer: 0 };
    entry.timer = window.setTimeout(() => dismiss(entry), DURATION_MS);
    live.push(entry);
  };
}

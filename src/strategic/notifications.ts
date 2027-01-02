import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { tr } from "../core/language";
import { notificationGroup } from "./notificationRules";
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
  const mobile=matchMedia("(pointer: coarse)").matches;
  stack.topInPixels = mobile?116:66;
  let priorityUntil=0;
  stack.isHitTestVisible = false;
  stack.zIndex = 15;
  ui.addControl(stack);

  let counter = 0;
  const live: Array<{ group: string; row: Rectangle; text: ReturnType<typeof label>; count: number; timer: number; focus?: () => void }> = [];
  const dismiss = (entry: (typeof live)[number]) => {
    window.clearTimeout(entry.timer);
    entry.row.dispose();
    const at = live.indexOf(entry);
    if (at !== -1) live.splice(at, 1);
  };
  return (message: string, proclamation?: Proclamation, focus?: () => void) => {
    const grave = proclamation?.grave || BAD_NEWS.test(message);
    if(mobile){
      if(grave)priorityUntil=performance.now()+DURATION_MS;
      else if(performance.now()<priorityUntil)return;
      proclamation=undefined;
    }
    const group = notificationGroup(message);
    const formatted = (count: number) => (focus ? "◎  " : "") + withCount(tr(message), count);
    const twin = live.find(entry => entry.group === group && !!entry.focus === !!focus);
    if (twin) {
      twin.focus = focus;
      twin.count++;
      twin.text.text = formatted(twin.count);
      window.clearTimeout(twin.timer);
      twin.timer = window.setTimeout(() => dismiss(twin), DURATION_MS);
      return;
    }
    while (live.length >= (mobile?1:MAX_VISIBLE)) dismiss(live[0]);
    const row = new Rectangle(`notify-${counter++}`);
    row.widthInPixels = mobile?Math.min(innerWidth-16,340):proclamation ? 400 : 340;
    row.heightInPixels = mobile?48:proclamation ? 62 : 36;
    row.cornerRadius = proclamation ? 20 : 18;
    row.thickness = 1;
    row.color = proclamation ? (proclamation.grave ? THEME.danger : THEME.warning) : grave ? THEME.danger : "#74e4cc";
    row.background = row.color === THEME.danger ? "#42151cf5" : "#08252df5";
    row.shadowColor = row.color + "55";
    row.shadowBlur = 8;
    row.isHitTestVisible = row.isPointerBlocker = !!focus;
    let plain: ReturnType<typeof label>;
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
      fact.text = formatted(1);
      plain = fact;
      fact.textWrapping = true;
      place(row, fact, 48, 37, 342, 22);
    } else {
      const text = label(`${row.name}-text`, 13, THEME.text);
      text.text = formatted(1);
      text.textWrapping = true;
      row.addControl(text);
      plain = text;
    }
    stack.addControl(row);
    for (const child of row.children) child.isHitTestVisible = false;
    const entry = { group, row, text: plain, count: 1, timer: 0, focus };
    if (focus) {
      row.hoverCursor = "pointer";
      row.onPointerClickObservable.add(() => {
        entry.focus?.();
        dismiss(entry);
      });
    }
    entry.timer = window.setTimeout(() => dismiss(entry), DURATION_MS);
    live.push(entry);
  };
}

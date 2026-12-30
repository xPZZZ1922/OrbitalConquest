import { Button } from "@babylonjs/gui/2D/controls/button";
import { isEnglish } from "../core/language";
// Ships, buildings and research take real time; only the front item counts down.
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { THEME } from "../core/hudTheme";
import { formatMs } from "./rules";
import type { ProductionItem, ProductionOrder } from "./types";

const orderKey = (order: ProductionOrder) =>
  order.type === "era"
    ? "era-advance"
    : order.type === "building"
      ? `${order.targetKey}:${order.buildingId}`
      : `${order.targetKey}:ship-${order.kind}`;

export function createProductionQueue(
  ui: AdvancedDynamicTexture,
  complete: (order: ProductionOrder) => void,
) {
  /** Mutated in place, so callers may keep a reference to it. */
  const items: ProductionItem[] = [];
  const rows: TextBlock[] = [];
  let nextId = 0;

  const panel = new Rectangle("productionPanel");
  panel.width = "310px";
  panel.adaptHeightToChildren = true;
  panel.cornerRadius = 8;
  panel.thickness = 1;
  panel.color = THEME.border;
  panel.background = THEME.panel;
  panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  panel.leftInPixels = -12;
  panel.topInPixels = 66;
  panel.isVisible = false;
  ui.addControl(panel);

  const outer = new StackPanel("productionOuterStack");
  outer.spacing = 6;
  outer.paddingTop = "10px";
  panel.addControl(outer);

  const title = new TextBlock("productionTitle", "File de construction");
  title.color = "#9fd0ff";
  title.text = isEnglish()
    ? "Queue · cancel without refund"
    : "File · annulation sans remboursement";
  title.fontSize = 12;
  title.height = "20px";
  outer.addControl(title);

  const list = new StackPanel("queueStack");
  list.spacing = 4;
  outer.addControl(list);

  function updateTimes() {
    let cumulative = 0;
    items.forEach((item, i) => {
      cumulative += Math.max(0, item.remainingMs);
      if (rows[i]) rows[i].text = `${item.label} — ${formatMs(cumulative)}`;
    });
  }

  function refresh() {
    list.clearControls();
    rows.length = 0;
    for (const item of items) {
      const row = new TextBlock(`queueRow-${item.id}`);
      row.color = "#e8eef7";
      row.fontSize = 11;
      row.height = "20px";
      row.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      const line = new StackPanel("queueActions-" + item.id);
      line.isVertical = false;
      line.height = "26px";
      line.width = "300px";
      row.width = "204px";
      line.addControl(row);
      const button = (name: string, text: string, click: () => void) => {
        const b = Button.CreateSimpleButton(name, text);
        b.width = "28px";
        b.height = "24px";
        b.color = THEME.text;
        b.background = THEME.panel;
        b.onPointerUpObservable.add(click);
        line.addControl(b);
      };
      button("queueUp-" + item.id, "↑", () => {
        const i = items.indexOf(item);
        if (i > 0) {
          items.splice(i, 1);
          items.splice(i - 1, 0, item);
          refresh();
        }
      });
      button("queueDown-" + item.id, "↓", () => {
        const i = items.indexOf(item);
        if (i < items.length - 1) {
          items.splice(i, 1);
          items.splice(i + 1, 0, item);
          refresh();
        }
      });
      button("queueCancel-" + item.id, "×", () => {
        items.splice(items.indexOf(item), 1);
        refresh();
      });
      list.addControl(line);
      rows.push(row);
    }
    panel.isVisible = items.length > 0;
    updateTimes();
  }

  return {
    items,
    add(
      order: ProductionOrder,
      label: string,
      totalMs: number,
      remainingMs = totalMs,
    ) {
      items.push({ id: nextId++, order, label, totalMs, remainingMs });
      refresh();
    },
    isQueued: (key: string) =>
      items.some((item) => orderKey(item.order) === key),
    tick(dtMs: number) {
      if (items.length === 0) return;
      items[0].remainingMs -= dtMs;
      if (items[0].remainingMs > 0) return updateTimes();
      const done = items.shift()!;
      complete(done.order);
      refresh();
    },
  };
}

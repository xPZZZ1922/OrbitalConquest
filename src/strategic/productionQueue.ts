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
  order.type === "era" ? "era-advance" : order.type === "building" ? `${order.targetKey}:${order.buildingId}` : `${order.targetKey}:ship-${order.kind}`;

export function createProductionQueue(ui: AdvancedDynamicTexture, complete: (order: ProductionOrder) => void) {
  /** Mutated in place, so callers may keep a reference to it. */
  const items: ProductionItem[] = [];
  const rows: TextBlock[] = [];
  let nextId = 0;

  const panel = new Rectangle("productionPanel");
  panel.width = "220px";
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
  title.fontSize = 14;
  title.height = "20px";
  outer.addControl(title);

  const list = new StackPanel("queueStack");
  list.spacing = 4;
  outer.addControl(list);

  function updateTimes() {
    let cumulative = 0;
    items.forEach((item, i) => {
      cumulative += i === 0 ? Math.max(0, item.remainingMs) : item.totalMs;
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
      list.addControl(row);
      rows.push(row);
    }
    panel.isVisible = items.length > 0;
    updateTimes();
  }

  return {
    items,
    add(order: ProductionOrder, label: string, totalMs: number, remainingMs = totalMs) {
      items.push({ id: nextId++, order, label, totalMs, remainingMs });
      refresh();
    },
    isQueued: (key: string) => items.some((item) => orderKey(item.order) === key),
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

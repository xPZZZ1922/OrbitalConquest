import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { createCard, createIcon, THEME, type IconName } from "../core/hudTheme";

export function glass(panel: Rectangle) {
  panel.background = "#071e26e8";
  panel.color = "#67cfc3";
  panel.shadowColor = "#34ffcf55";
  panel.shadowBlur = 10;
}

export type StatId = "minerals" | "energy" | "tools" | "alloys" | "population" | "planet" | "shield";

const STATS: Array<{ id: StatId; color: string }> = [
  { id: "minerals", color: "#e8b84a" },
  { id: "energy", color: "#5fd0e8" },
  { id: "tools", color: "#b8c0cc" },
  { id: "alloys", color: "#b69cff" },
  { id: "population", color: "#7fd88a" },
  { id: "planet", color: "#7fb8e8" },
  { id: "shield", color: "#e8706a" },
];
const STAT_WIDTH = 104;

function line(name: string, size: number, color: string, height: number): TextBlock {
  const text = new TextBlock(name, "");
  text.fontSize = size;
  text.color = color;
  text.heightInPixels = height;
  text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  return text;
}

/** Centred resource pill: each stat shows its value, with a small detail line under it. */
export function createTopBar(ui: AdvancedDynamicTexture) {
  const bar = createCard("topBar", STATS.length * STAT_WIDTH + 24, 48, 24);
  glass(bar);
  bar.isPointerBlocker = true;
  bar.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  bar.topInPixels = 10;
  ui.addControl(bar);

  const row = new StackPanel("topBarRow");
  row.isVertical = false;
  row.width = `${STATS.length * STAT_WIDTH}px`;
  bar.addControl(row);

  const stats = new Map<StatId, { value: TextBlock; detail: TextBlock }>();
  for (const { id, color } of STATS) {
    const cell = new StackPanel(`stat-${id}`);
    cell.isVertical = false;
    cell.widthInPixels = STAT_WIDTH;
    cell.heightInPixels = 40;
    cell.spacing = 7;
    cell.addControl(createIcon(id, color, 20));
    const column = new StackPanel(`stat-${id}-column`);
    column.widthInPixels = STAT_WIDTH - 28;
    const value = line(`stat-${id}-value`, 14, THEME.text, 19);
    const detail = line(`stat-${id}-detail`, 11, THEME.muted, 15);
    value.fontWeight = "600";
    column.addControl(value);
    column.addControl(detail);
    cell.addControl(column);
    row.addControl(cell);
    stats.set(id, { value, detail });
  }

  return {
    stats,
    set(id: StatId, value: string, detail: string, detailColor = THEME.muted) {
      const stat = stats.get(id)!;
      stat.value.text = value;
      stat.detail.text = detail;
      stat.detail.color = detailColor;
    },
  };
}

export interface DockItem {
  icon: IconName;
  label: string;
  /** The panel this button opens; the button stays lit while it is visible. */
  panel: Rectangle;
  onClick: () => void;
}

function iconButton(name: string, width: number, height: number, onClick: () => void): Button {
  const button = new Button(name);
  button.widthInPixels = width;
  button.heightInPixels = height;
  button.cornerRadius = 24;
  button.thickness = 1;
  button.color = "transparent";
  button.background = "transparent";
  button.onPointerUpObservable.add(onClick);
  return button;
}

/** Bottom-centred row of icon buttons. */
export function createDock(ui: AdvancedDynamicTexture, items: DockItem[]) {
  const itemWidth = 70;
  const dock = createCard("dock", items.length * (itemWidth + 4) + 14, 62, 30);
  glass(dock);
  dock.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  dock.topInPixels = -12;
  ui.addControl(dock);

  const row = new StackPanel("dockRow");
  row.isVertical = false;
  row.spacing = 4;
  dock.addControl(row);

  const buttons = items.map((item) => {
    const button = iconButton(`dock-${item.icon}`, itemWidth, 52, item.onClick);
    const column = new StackPanel(`dock-${item.icon}-column`);
    column.isHitTestVisible = false;
    column.spacing = 3;
    column.addControl(createIcon(item.icon, "#acffeb", 22));
    const label = new TextBlock(`dock-${item.icon}-label`, item.label);
    label.fontSize = 11;
    label.color = "#c0ede8";
    label.heightInPixels = 15;
    column.addControl(label);
    button.addControl(column);
    row.addControl(button);
    return { button, panel: item.panel };
  });

  return {
    refresh() {
      for (const { button, panel } of buttons) {
        const background = panel.isVisible ? "#14504f" : "transparent";
        if (button.background === background) continue;
        button.background = background;
        button.color = panel.isVisible ? "#86ffe2" : "transparent";
      }
    },
  };
}

/** Right-edge column of round map controls. */
export function createZoomColumn(ui: AdvancedDynamicTexture, actions: Array<{ icon: IconName; onClick: () => void }>) {
  const column = new StackPanel("zoomColumn");
  column.widthInPixels = 36;
  column.spacing = 6;
  column.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  column.leftInPixels = -12;
  ui.addControl(column);
  return actions.map((action) => {
    const button = iconButton(`zoom-${action.icon}`, 36, 36, action.onClick);
    button.cornerRadius = 18;
    glass(button);

    const icon = createIcon(action.icon, "#acffeb", 18);
    button.addControl(icon);
    column.addControl(button);
    return { button, icon };
  });
}

/** Screen-space actions stay the same size as the map zooms. */
export function createPlanetArc<T>(ui: AdvancedDynamicTexture, actions: Array<{ icon: IconName; label: string; run: (target: T) => void }>) {
  let current: T | undefined;
  const buttons = actions.map(({ icon, label, run }) => {
    const button = iconButton("arc-" + icon, 78, 50, () => {
      if (current !== undefined) run(current);
      hide();
    });
    glass(button);
    button.hoverCursor = "pointer";
    button.isVisible = false;
    const symbol = createIcon(icon, "#acffeb", 20);
    symbol.topInPixels = -8;
    button.addControl(symbol);
    const caption = new TextBlock("arcLabel-" + icon, label);
    caption.fontSize = 12;
    caption.color = "#eafffb";
    caption.topInPixels = 12;
    caption.isHitTestVisible = false;
    button.addControl(caption);
    ui.addControl(button);
    return button;
  });
  function hide() {
    current = undefined;
    buttons.forEach(button => button.isVisible = false);
  }
  return {
    hide,
    get target() { return current; },
    show(target: T, x: number, y: number) {
      current = target;
      const { width, height } = ui.getSize();
      const direction = y + 230 > height / 2 ? -1 : 1;
      const center = Math.max(130 - width / 2, Math.min(width / 2 - 130, x));
      buttons.forEach((button, i) => {
        button.leftInPixels = center + (i - 1) * 84;
        button.topInPixels = y + direction * (i === 1 ? 116 : 76);
        button.isVisible = true;
      });
    },
  };
}

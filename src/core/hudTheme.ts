import { LinearGradient } from "@babylonjs/gui/2D/controls/gradient/linearGradient";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";

/** Shared look of the map and mission HUDs. */
export const THEME = {
  surface: "#081e29",
  hover: "#194457",
  buttonBorder: "#427785",
  panelRadius: 20,
  panel: "#102938",
  border: "#45888c",
  active: "#103042",
  activeBorder: "#74f6db",
  text: "#edfaff",
  muted: "#abccdc",
  gain: "#7fd88a",
  warning: "#ffd98a",
  danger: "#e8706a",
};

// 24×24 line icons, drawn here so no icon font or extra asset has to be loaded.
const PATHS = {
  minerals: "M6 4h12l3 5-9 11L3 9z M3 9h18 M9 4l-1 5 4 11 4-11-1-5",
  energy: "M13 2 4 14h7l-1 8 9-12h-7z",
  tools: "M14 6a4 4 0 0 0 5 5l-9 9a2.8 2.8 0 0 1-4-4l9-9z M14 6l3-3 4 4-3 3",
  alloys: "M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10",
  population: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2 M16 3a4 4 0 0 1 0 8 M18 14a5 5 0 0 1 4 5v2",
  planet: "M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M5.5 9C2 11 1 13 2 14.5c1.500 2 7 1 12-2s9-6.500 7.500-8.500c-.8-1.200-3-1.200-5.500-.3",
  shield: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z",
  tech: "M9 3h6 M10 3v6L4 19a1.500 1.500 0 0 0 1.300 2h13.400a1.500 1.500 0 0 0 1.300-2L14 9V3 M7 15h10",
  journal: "M6 3h13v18H6z M6 3v18 M3 7h5 M3 12h5 M3 17h5 M10 8h5 M10 12h5",
  stats: "M4 21V11h4v10 M10 21V4h4v17 M16 21v-7h4v7 M2 21h20",
  settings: "M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M20 18h0 M16 4v4 M10 10v4 M18 16v4",
  save: "M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v6h8V3 M7 21v-7h10v7",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  fit: "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
  heart: "M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z",
  check: "M4 12l5 5L20 6",
  pause: "M9 5v14 M15 5v14",
  play: "M7 4l12 8-12 8z",
  forward: "M4 5l8 7-8 7z M13 5l8 7-8 7z",
  radar: "M12 12l6-6 M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5 M12 12h0",
  close: "M6 6l12 12 M18 6 6 18",
  home: "M3 11l9-8 9 8 M5 10v11h14V10 M10 21v-6h4v6",
  cargo: "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M7.500 5l9 4",
  plane: "M12 2c1 0 2 1 2 3v4l8 5v2l-8-2v4l3 2v2l-5-1-5 1v-2l3-2v-4l-8 2v-2l8-5V5c0-2 1-3 2-3z",
  rocket: "M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2z M8 12l-4 4v3l4-2 M16 12l4 4v3l-4-2 M10 19v3 M14 19v3 M12 8h0",
  flag: "M5 21V4 M5 4h12l-2 4 2 4H5",
  sword: "M20 3v4L9 18l-3-3L17 4z M4 13l7 7 M6 17l-3 3",
  crown: "M3 7l4 5 5-8 5 8 4-5-2 12H5z",
  building: "M3 21V10l6 4v-4l6 4V3h6v18z M7 18h0 M12 18h0 M17 18h0",
};

export type IconName = keyof typeof PATHS;

export function iconSource(name: IconName, color: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" ` +
    `stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`;
  // Fully encoded: Babylon treats a raw "#" in an SVG source as a fragment id.
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createIcon(name: IconName, color: string, size: number): Image {
  const image = new Image(`icon-${name}`, iconSource(name, color));
  image.widthInPixels = size;
  image.heightInPixels = size;
  image.isHitTestVisible = false;
  return image;
}

export function createCard(name: string, width: number, height: number, radius = 10): Rectangle {
  const card = new Rectangle(name);
  card.widthInPixels = width;
  card.heightInPixels = height;
  card.cornerRadius = Math.max(radius, THEME.panelRadius);
  card.thickness = 1;
  card.color = THEME.border;
  styleModal(card);
  return card;
}

/** Absolute placement from the parent's top-left corner. */
export function place<T extends Control>(parent: Rectangle, control: T, x: number, y: number, width: number, height: number): T {
  control.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  control.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  control.leftInPixels = x;
  control.topInPixels = y;
  control.widthInPixels = width;
  control.heightInPixels = height;
  parent.addControl(control);
  return control;
}

export function label(name: string, size: number, color: string, align = Control.HORIZONTAL_ALIGNMENT_CENTER): TextBlock {
  const text = new TextBlock(name, "");
  text.fontSize = size;
  text.color = color;
  text.textHorizontalAlignment = align;
  return text;
}

export function block(name: string, background: string, radius = 0): Rectangle {
  const rect = new Rectangle(name);
  rect.thickness = 0;
  rect.cornerRadius = radius;
  rect.background = background;
  return rect;
}

/** The Council palette shared by canvas windows. */
export function styleModal(panel: Rectangle) {
  panel.background = THEME.panel;
  panel.cornerRadius = THEME.panelRadius;
  panel.shadowColor = "#000000";
  panel.shadowBlur = 24;
  panel.shadowOffsetY = 12;
  const gradient = new LinearGradient();
  gradient.addColorStop(0, "#102938");
  gradient.addColorStop(.7, "#060e1c");
  panel.backgroundGradient = gradient;
  let previous = "";
  panel.onBeforeDrawObservable.add(() => {
    const measure = panel._currentMeasure;
    const key = [measure.left,measure.top,measure.width,measure.height].join(",");
    if (key === previous) return;
    previous = key;
    gradient.parse({x0:measure.left,y0:measure.top,x1:measure.left+measure.width,y1:measure.top+measure.height,
      colorStops:[{offset:0,color:"#102938"},{offset:.7,color:"#060e1c"}]});
  });
}

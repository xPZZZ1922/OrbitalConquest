import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { ScrollViewer } from "@babylonjs/gui/2D/controls/scrollViewers/scrollViewer";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { block, createCard, createIcon, label, place, THEME } from "../core/hudTheme";

export interface PlanetRow {
  index: number;
  name: string;
  isPlanet: boolean;
  /** null for a body with no deposit, which can be colonised instead. */
  resource: "minerals" | "tools" | null;
  remaining: number;
  specialty: string;
  biome?: string;
  distance: number;
  owned: boolean;
  enemy: boolean;
}

const WIDTH = 660;
const HEIGHT = 464;
const ROW_WIDTH = 604;
const LEFT = Control.HORIZONTAL_ALIGNMENT_LEFT;

const FILTERS: Array<{ label: string; width: number; match: (row: PlanetRow) => boolean }> = [
  { label: "Tout", width: 62, match: () => true },
  { label: "Minerais", width: 88, match: (r) => r.resource === "minerals" },
  { label: "Outils", width: 74, match: (r) => r.resource === "tools" },
  { label: "Planètes", width: 90, match: (r) => r.isPlanet },
  { label: "Lunes", width: 74, match: (r) => !r.isPlanet },
  { label: "À moi", width: 74, match: (r) => r.owned },
];

const resourceName = (row: PlanetRow) => (row.resource === "minerals" ? "Minerais" : row.resource === "tools" ? "Outils" : row.biome ?? "À coloniser");
const resourceColor = (row: PlanetRow) => (row.resource === "minerals" ? "#e8b84a" : row.resource === "tools" ? "#b8c0cc" : "#5d6b86");

const COLUMNS: Array<{ title: string; x: number; width: number; compare: (a: PlanetRow, b: PlanetRow) => number }> = [
  { title: "Nom", x: 34, width: 156, compare: (a, b) => a.name.localeCompare(b.name) },
  { title: "Taille", x: 196, width: 76, compare: (a, b) => Number(b.isPlanet) - Number(a.isPlanet) },
  { title: "Ressource / biome", x: 278, width: 144, compare: (a, b) => resourceName(a).localeCompare(resourceName(b)) },
  { title: "Spécialité", x: 428, width: 104, compare: (a, b) => a.specialty.localeCompare(b.specialty) },
  { title: "Distance", x: 536, width: 68, compare: (a, b) => a.distance - b.distance },
];

function flatButton(name: string, onClick: () => void): Button {
  const button = new Button(name);
  button.thickness = 0;
  button.background = "transparent";
  button.onPointerUpObservable.add(onClick);
  return button;
}

/** Sortable, filterable table of the discovered bodies; clicking a row jumps to it. */
export function createPlanetListPanel(
  ui: AdvancedDynamicTexture,
  snapshot: () => { rows: PlanetRow[]; total: number },
  onSelect: (index: number) => void
) {
  const panel = createCard("planetListPanel", WIDTH, HEIGHT, 12);
  panel.zIndex = 12;
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  ui.addControl(panel);
  const content = place(panel, block("planetListContent", "transparent"), 0, 0, WIDTH - 2, HEIGHT - 2);

  let filter = 0;
  let sortColumn = COLUMNS.length - 1;
  let ascending = true;

  const title = place(content, label("planetListTitle", 16, THEME.text), 0, 11, WIDTH, 22);
  const close = flatButton("planetListClose", () => (panel.isVisible = false));
  close.addControl(createIcon("close", THEME.muted, 18));
  place(content, close, WIDTH - 42, 8, 30, 30);

  let chipX = 18;
  const chips = FILTERS.map((entry, i) => {
    const chip = Button.CreateSimpleButton(`planetFilter-${i}`, entry.label);
    chip.fontSize = 12;
    chip.thickness = 1;
    chip.cornerRadius = 14;
    chip.onPointerUpObservable.add(() => {
      filter = i;
      refresh();
    });
    place(content, chip, chipX, 44, entry.width, 28);
    chipX += entry.width + 8;
    return chip;
  });

  const headers = COLUMNS.map((column, i) => {
    const header = flatButton(`planetHeader-${i}`, () => {
      ascending = sortColumn === i ? !ascending : true;
      sortColumn = i;
      refresh();
    });
    const text = label(`planetHeaderText-${i}`, 11, THEME.muted, LEFT);
    header.addControl(text);
    place(content, header, 18 + column.x, 82, column.width, 20);
    return text;
  });
  place(content, block("planetHeaderLine", THEME.border), 18, 105, ROW_WIDTH + 18, 1);

  const scroll = new ScrollViewer("planetListScroll");
  scroll.thickness = 0;
  scroll.barSize = 10;
  scroll.barColor = THEME.activeBorder;
  place(content, scroll, 18, 110, ROW_WIDTH + 18, HEIGHT - 124);
  const list = new StackPanel("planetListStack");
  list.widthInPixels = ROW_WIDTH;
  scroll.addControl(list);

  function createRow(row: PlanetRow): Button {
    const button = flatButton(`planetRow-${row.index}`, () => onSelect(row.index));
    button.widthInPixels = ROW_WIDTH;
    button.heightInPixels = 28;
    button.pointerEnterAnimation = () => (button.background = THEME.active);
    button.pointerOutAnimation = () => (button.background = "transparent");
    const inner = block(`planetRowContent-${row.index}`, "transparent");
    inner.isHitTestVisible = false;
    button.addControl(inner);

    const size = row.isPlanet ? 17 : 11;
    const dot = block(`planetDot-${row.index}`, resourceColor(row), size / 2);
    if (row.owned || row.enemy) {
      dot.thickness = 2;
      dot.color = row.owned ? THEME.gain : THEME.danger;
    }
    place(inner, dot, 14 - size / 2, 14 - size / 2, size, size);

    const resource = row.resource ? `${resourceName(row)} (${row.remaining})` : resourceName(row);
    const values = [
      row.enemy ? `${row.name} (ennemi)` : row.name,
      row.isPlanet ? "Planète" : "Lune",
      resource,
      row.specialty,
      `${Math.round(row.distance)} u.`,
    ];
    const colors = [row.owned ? THEME.gain : row.enemy ? THEME.danger : THEME.text, THEME.muted, resourceColor(row), THEME.muted, THEME.text];
    if (!row.resource) colors[2] = "#7fb8e8";
    COLUMNS.forEach((column, i) => {
      const cell = place(inner, label(`planetCell-${row.index}-${i}`, 12, colors[i], LEFT), column.x, 0, column.width, 28);
      cell.text = values[i];
    });
    return button;
  }

  function refresh() {
    const { rows, total } = snapshot();
    title.text = `Astres découverts (${rows.length}/${total})`;
    chips.forEach((chip, i) => {
      chip.background = i === filter ? THEME.active : "transparent";
      chip.color = i === filter ? THEME.activeBorder : THEME.border;
      if (chip.textBlock) chip.textBlock.color = THEME.text;
    });
    headers.forEach((header, i) => {
      header.text = i === sortColumn ? `${COLUMNS[i].title} ${ascending ? "▲" : "▼"}` : COLUMNS[i].title;
      header.color = i === sortColumn ? THEME.text : THEME.muted;
    });

    for (const child of [...list.children]) child.dispose();
    const direction = ascending ? 1 : -1;
    const shown = rows
      .filter(FILTERS[filter].match)
      .sort((a, b) => direction * COLUMNS[sortColumn].compare(a, b) || a.distance - b.distance);
    shown.forEach((row) => list.addControl(createRow(row)));
    if (!shown.length) {
      const empty = label("planetListEmpty", 12, THEME.muted);
      empty.heightInPixels = 40;
      empty.text = "Aucun astre découvert dans cette catégorie.";
      list.addControl(empty);
    }
    scroll.verticalBar.value = 0;
  }

  /** The GUI does not receive the wheel in this scene, so the map forwards it here. */
  function scrollBy(deltaPixels: number) {
    const hidden = list.children.length * 28 - (HEIGHT - 124);
    if (hidden > 0) scroll.verticalBar.value = Math.min(1, Math.max(0, scroll.verticalBar.value + deltaPixels / hidden));
  }

  return { panel, refresh, scrollBy };
}

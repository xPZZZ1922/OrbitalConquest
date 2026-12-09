import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { ScrollViewer } from "@babylonjs/gui/2D/controls/scrollViewers/scrollViewer";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import type { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { block, createCard, createIcon, iconSource, label, place, THEME, type IconName } from "../core/hudTheme";
import { speechFor, type SpeechKind } from "./speeches";
import type { JournalEntry } from "./types";

const WIDTH = 580;
const HEIGHT = 470;
const LIST_HEIGHT = 262;
const ROW_HEIGHT = 50;
const LEFT = Control.HORIZONTAL_ALIGNMENT_LEFT;
const SERIF = "Georgia, serif";

const LOOKS: Record<SpeechKind, [IconName, string]> = {
  objective: ["check", THEME.gain],
  era: ["crown", THEME.warning],
  defended: ["shield", THEME.gain],
  hit: ["shield", THEME.danger],
  alert: ["flag", THEME.danger],
  conquest: ["sword", THEME.warning],
  setback: ["sword", THEME.danger],
  building: ["building", "#ffd98a"],
  ship: ["rocket", "#7fb8e8"],
  colony: ["planet", "#7fb8e8"],
  claim: ["minerals", "#e8b84a"],
  depleted: ["minerals", "#8fa3c4"],
  victory: ["flag", THEME.gain],
  defeat: ["flag", THEME.danger],
  fortune: ["energy", THEME.gain],
  misfortune: ["energy", THEME.danger],
  truce: ["flag", THEME.gain],
  war: ["sword", THEME.danger],
  note: ["journal", "#8fa3c4"],
};

const timeOf = (at: number) => new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function line(parent: Parameters<typeof place>[0], name: string, x: number, y: number, width: number, height: number, size: number, color: string): TextBlock {
  const text = place(parent, label(name, size, color, LEFT), x, y, width, height);
  text.textWrapping = true;
  return text;
}

/** The ruler's latest declaration in large, and the earlier ones below. */
export function createJournalPanel(
  ui: AdvancedDynamicTexture,
  journal: JournalEntry[],
  ruler: () => { name: string; emblem: IconName; voice: Partial<Record<SpeechKind, string[]>> }
) {
  const panel = createCard("journalPanel", WIDTH, HEIGHT, 12);
  panel.zIndex = 12;
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  ui.addControl(panel);
  const content = place(panel, block("journalContent", "transparent"), 0, 0, WIDTH - 2, HEIGHT - 2);

  const title = place(content, label("journalTitle", 16, THEME.text), 0, 11, WIDTH, 22);
  title.text = "Journal";
  const close = new Button("journalClose");
  close.thickness = 0;
  close.background = "transparent";
  close.addControl(createIcon("close", THEME.muted, 18));
  close.onPointerUpObservable.add(() => (panel.isVisible = false));
  place(content, close, WIDTH - 42, 8, 30, 30);

  const audience = createCard("journalAudience", WIDTH - 36, 142);
  audience.color = THEME.warning;
  audience.background = "#0b1324";
  place(content, audience, 17, 44, WIDTH - 36, 142);
  const portrait = block("journalPortrait", "#3a3018", 38);
  portrait.thickness = 2;
  portrait.color = THEME.warning;
  place(audience, portrait, 16, 32, 76, 76);
  const emblem = createIcon("crown", THEME.warning, 38);
  portrait.addControl(emblem);
  const rulerName = line(audience, "journalRuler", 112, 10, 410, 20, 13, THEME.warning);
  const declaration = line(audience, "journalDeclaration", 112, 32, 415, 56, 18, THEME.text);
  declaration.fontFamily = SERIF;
  const fact = line(audience, "journalFact", 112, 92, 415, 40, 11, THEME.muted);

  const scroll = new ScrollViewer("journalScroll");
  scroll.thickness = 0;
  scroll.barSize = 10;
  scroll.barColor = THEME.activeBorder;
  place(content, scroll, 17, 196, WIDTH - 36, LIST_HEIGHT);
  const list = new StackPanel("journalList");
  list.widthInPixels = WIDTH - 54;
  scroll.addControl(list);

  function createRow(entry: JournalEntry, index: number) {
    const { kind, quote } = speechFor(entry, ruler().voice);
    const row = block(`journalRow-${index}`, "transparent");
    row.widthInPixels = WIDTH - 54;
    row.heightInPixels = ROW_HEIGHT;
    const icon = place(row, new Image(`journalIcon-${index}`), 8, 15, 18, 18);
    icon.source = iconSource(...LOOKS[kind]);
    const when = `${entry.text} · ${timeOf(entry.at)}`;
    if (quote) {
      const text = line(row, `journalQuote-${index}`, 38, 4, 478, 22, 13, THEME.text);
      text.fontFamily = SERIF;
      text.text = `« ${quote} »`;
      line(row, `journalWhen-${index}`, 38, 25, 478, 22, 11, THEME.muted).text = when;
    } else {
      line(row, `journalWhen-${index}`, 38, 6, 478, 38, 12, THEME.muted).text = when;
    }
    place(row, block(`journalSeparator-${index}`, "#1c2840"), 0, ROW_HEIGHT - 1, WIDTH - 54, 1);
    return row;
  }

  function refresh() {
    if (!panel.isVisible) return;
    const { name, emblem: icon, voice } = ruler();
    rulerName.text = name;
    emblem.source = iconSource(icon, THEME.warning);
    // The latest entry worth a speech; practical notes never take the stage.
    let featured = journal.length - 1;
    while (featured >= 0 && speechFor(journal[featured]).kind === "note") featured--;
    const entry = journal[featured];
    declaration.text = `« ${entry ? speechFor(entry, voice).quote : "Notre histoire reste à écrire."} »`;
    fact.text = entry ? `${entry.text} · ${timeOf(entry.at)}` : "";

    for (const child of [...list.children]) child.dispose();
    // Newest first.
    for (let i = journal.length - 1; i >= 0; i--) {
      if (i !== featured) list.addControl(createRow(journal[i], i));
    }
  }

  /** The GUI does not receive the wheel in this scene, so the map forwards it here. */
  function scrollBy(deltaPixels: number) {
    const hidden = list.children.length * ROW_HEIGHT - LIST_HEIGHT;
    if (hidden > 0) scroll.verticalBar.value = Math.min(1, Math.max(0, scroll.verticalBar.value + deltaPixels / hidden));
  }

  return { panel, refresh, scrollBy };
}

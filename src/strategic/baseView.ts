import {levelUrl} from "./levelArt";
import { atlasIds } from "./planetFrame";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { InputText } from "@babylonjs/gui/2D/controls/inputText";
import type { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { block, createCard, createIcon, iconSource, label, place, THEME, type IconName } from "../core/hudTheme";

export type BaseTab = "buildings" | "fleet" | "ships" | "defences";

export interface BaseCard {
  level?:number;
  id: string;
  /** Either a sprite or a line icon. */
  image?: string;
  icon?: IconName;
  color?: string;
  name: string;
  detail: string;
  effect: string;
  cost: string;
  action: string;
  state: "ok" | "no" | "busy" | "locked";
}

export interface BaseState {
  title: string;
  subtitle: string;
  portrait: string;
  stock: string;
  production: string;
  defences: string;
  /** Home only; colonies show the rename and cargo controls instead. */
  era: { text: string; button: string; ready: boolean } | null;
  canRename: boolean;
  transferResource: string;
  cards: Record<BaseTab, BaseCard[]>;
  queue: { label: string; ratio: number } | null;
  mission: string;
  missionReady: boolean;
  /** The space sortie, from the space age on. */
  space: string | null;
  /** Null when there is nothing to mend. */
  repair: { hull: string; hullReady: boolean; all: string; allReady: boolean } | null;
}

export interface BaseActions {
  onCard: (tab: BaseTab, id: string) => void;
  onResearch: () => void;
  onMission: () => void;
  onSpaceMission: () => void;
  onRename: (name: string) => void;
  onCycleResource: () => void;
  onRepairIntegrity: () => void;
  onRepairAll: () => void;
  onTransfer: (direction: "in" | "out") => void;
}

const WIDTH = 660;
const HEIGHT = 736;
const INNER = WIDTH - 36;
const CARD_HEIGHT = 178;
const GAP = 8;
const LEFT = Control.HORIZONTAL_ALIGNMENT_LEFT;
const CENTER = Control.HORIZONTAL_ALIGNMENT_CENTER;

const TABS: Array<{ id: BaseTab; label: string; columns: number; slots: number }> = [
  { id: "buildings", label: "Bâtiments", columns: 4, slots: 8 },
  { id: "fleet", label: "Flotte", columns: 3, slots: 6 },
  { id: "ships", label: "Soutien", columns: 5, slots: 10 },
  { id: "defences", label: "Défenses", columns: 3, slots: 5 },
];

function text(parent: Rectangle, name: string, x: number, y: number, width: number, height: number, size: number, color: string, align = LEFT) {
  const result = place(parent, label(name, size, color, align), x, y, width, height);
  result.textWrapping = true;
  return result;
}

function button(parent: Rectangle, name: string, x: number, y: number, width: number, height: number, onClick: () => void) {
  const result = Button.CreateSimpleButton(name, "");
  result.fontSize = 12;
  result.cornerRadius = 9;
  result.thickness = 1;
  result.onPointerUpObservable.add(onClick);
  return place(parent, result, x, y, width, height);
}

function paint(target: Button, content: string, enabled: boolean) {
  target.background = enabled ? THEME.active : THEME.surface;
  target.color = enabled ? THEME.activeBorder : THEME.border;
  if (target.textBlock) {
    target.textBlock.text = content;
    target.textBlock.color = enabled ? THEME.text : THEME.muted;
  }
}

/** A planet's development panel: tabs of large cards, one per thing that can be built. */
export function createBasePanel(ui: AdvancedDynamicTexture, actions: BaseActions) {
  const panel = createCard("developPanel", WIDTH, HEIGHT, 12);
  panel.zIndex = 10;
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  ui.addControl(panel);
  const content = place(panel, block("baseContent", "transparent"), 0, 0, WIDTH - 2, HEIGHT - 2);

  const portrait = place(content, new Image("basePortrait"), 18, 14, 44, 44);
  const title = text(content, "baseTitle", 74, 12, 520, 24, 18, THEME.activeBorder);
  const subtitle = text(content, "baseSubtitle", 74, 37, 540, 30, 11, THEME.muted);
  const close = new Button("baseClose");
  close.thickness = 0;
  close.background = "transparent";
  close.addControl(createIcon("close", THEME.muted, 18));
  close.onPointerUpObservable.add(() => (panel.isVisible = false));
  place(content, close, WIDTH - 42, 8, 30, 30);

  const stock = text(content, "baseStock", 18, 70, INNER, 18, 12, THEME.text);
  const production = text(content, "baseProduction", 18, 89, INNER, 18, 12, THEME.gain);

  // Home: the next era. Colonies: rename and cargo runs.
  const eraBox = place(content, createCard("baseEra", INNER, 54), 18, 112, INNER, 54);
  eraBox.background = THEME.surface;
  const eraText = text(eraBox, "baseEraText", 12, 6, INNER - 170, 40, 12, THEME.warning);
  const research = button(eraBox, "baseResearch", INNER - 148, 11, 134, 30, actions.onResearch);

  const colonyBox = place(content, createCard("baseColony", INNER, 54), 18, 112, INNER, 54);
  colonyBox.background = THEME.surface;
  const renameInput = new InputText("renameInput");
  renameInput.color = THEME.text;
  renameInput.background = THEME.surface;
  renameInput.focusedBackground = "#24304a";
  renameInput.fontSize = 13;
  renameInput.placeholderText = "Nouveau nom";
  place(colonyBox, renameInput, 10, 11, 150, 30);
  const rename = button(colonyBox, "baseRename", 166, 11, 86, 30, () => {
    const name = renameInput.text.trim();
    if (name) actions.onRename(name);
  });
  paint(rename, "Renommer", true);
  const cargoLabel = text(colonyBox, "baseCargoLabel", 268, 11, 50, 30, 11, THEME.muted);
  cargoLabel.text = "Cargo :";
  const resourceButton = button(colonyBox, "baseResource", 318, 11, 90, 30, actions.onCycleResource);
  paint(button(colonyBox, "baseTransferIn", 414, 11, 100, 30, () => actions.onTransfer("in")), "Faire venir", true);
  paint(button(colonyBox, "baseTransferOut", 520, 11, 90, 30, () => actions.onTransfer("out")), "Envoyer", true);

  let activeTab: BaseTab = "buildings";
  let lastState: BaseState | null = null;
  const tabWidth = (INNER - 2 * GAP) / TABS.length;
  const tabButtons = TABS.map((tab, i) =>
    button(content, `baseTab-${tab.id}`, 18 + i * (tabWidth + GAP), 176, tabWidth, 30, () => {
      activeTab = tab.id;
      if (lastState) update(lastState);
    })
  );

  const defenceSummary = text(content, "baseDefences", 18, 616, INNER, 18, 12, THEME.muted, CENTER);

  const half = (INNER - GAP) / 2;
  const repairHull = button(content, "baseRepairHull", 18, 582, half, 30, actions.onRepairIntegrity);
  const repairAll = button(content, "baseRepairAll", 18 + half + GAP, 582, half, 30, actions.onRepairAll);
  const intact = text(content, "baseIntact", 18, 588, INNER, 18, 12, THEME.muted, CENTER);
  intact.text = "Aucun dégât.";

  const grids = TABS.map((tab) => {
    const width = (INNER - (tab.columns - 1) * GAP) / tab.columns;
    const cards = Array.from({ length: tab.slots }, (_, i) => {
      const name = `baseCard-${tab.id}-${i}`;
      const card = createCard(name, width, CARD_HEIGHT);
      card.background = THEME.surface;
      card.isPointerBlocker = true;
      place(content, card, 18 + (i % tab.columns) * (width + GAP), 214 + Math.floor(i / tab.columns) * (CARD_HEIGHT + GAP), width, CARD_HEIGHT);
      const inner = place(card, block(`${name}-inner`, "transparent"), 0, 0, width - 2, CARD_HEIGHT - 2);
      inner.isHitTestVisible = false;
      const image = place(inner, new Image(`${name}-image`), (width - 40) / 2, 7, 40, 40);
      image.stretch = Image.STRETCH_UNIFORM;
      const title = text(inner, `${name}-name`, 3, 50, width - 8, 18, 12, THEME.text, CENTER);
      const detail = text(inner, `${name}-detail`, 3, 68, width - 8, 16, 11, THEME.muted, CENTER);
      const effect = text(inner, `${name}-effect`, 5, 85, width - 12, 28, 11, THEME.gain, CENTER);
      const cost = text(inner, `${name}-cost`, 3, 114, width - 8, 28, 11, THEME.warning, CENTER);
      const pill = place(inner, createCard(`${name}-pill`, width - 22, 26, 8), 10, 144, width - 22, 26);
      const action = label(`${name}-action`, 11, THEME.text);
      pill.addControl(action);
      let id = "";
      card.onPointerClickObservable.add(() => actions.onCard(tab.id, id));
      card.onPointerEnterObservable.add(() => (card.color = THEME.activeBorder));
      card.onPointerOutObservable.add(() => (card.color = THEME.border));
      return {
        card,
        set(data: BaseCard | undefined) {
          card.isVisible = Boolean(data) && tab.id === activeTab;
          if (!data || !card.isVisible) return;
          id = data.id;
          const dim = data.state === "locked";
          const art=data.level&&data.level<10?levelUrl(id,data.level):undefined;
          const sprite = art?-1:atlasIds.indexOf(id);
          image.sourceLeft = sprite < 0 ? 0 : (sprite % 4) * 362;
          image.sourceTop = sprite < 0 ? 0 : Math.floor(sprite / 4) * 362;
          image.sourceWidth = image.sourceHeight = sprite < 0 ? 0 : 362;
          image.source = sprite >= 0 ? "assets/infrastructure.png" : art??data.image ?? iconSource(data.icon ?? "building", dim ? "#5d6b86" : data.color ?? THEME.text);
          title.text = data.name;
          title.color = dim ? THEME.muted : THEME.text;
          detail.text = data.detail;
          effect.text = data.effect;
          cost.text = data.cost;
          cost.color = data.state === "no" ? THEME.danger : THEME.warning;
          pill.background = data.state === "ok" ? THEME.active : data.state === "busy" ? "#3a3018" : THEME.surface;
          pill.color = data.state === "ok" ? THEME.activeBorder : data.state === "busy" ? THEME.warning : THEME.border;
          action.text = data.action;
          action.color = data.state === "ok" ? THEME.text : data.state === "busy" ? THEME.warning : THEME.muted;
        },
      };
    });
    return { tab, cards };
  });

  const queueText = text(content, "baseQueue", 18, 637, INNER, 18, 12, THEME.warning);
  const queueTrack = place(content, block("baseQueueTrack", THEME.border, 3), 18, 660, INNER, 6);
  const queueFill = place(content, block("baseQueueFill", THEME.warning, 3), 18, 660, 0, 6);

  const mission = button(content, "launchMissionButton", 18, 676, INNER, 40, actions.onMission);
  const space = button(content, "spaceMissionButton", 18 + (INNER + GAP) / 2, 676, (INNER - GAP) / 2, 40, actions.onSpaceMission);

  /** Safe to call every frame: Babylon only redraws the properties that actually change. */
  function update(state: BaseState) {
    lastState = state;
    title.text = state.title;
    subtitle.text = state.subtitle;
    portrait.source = state.portrait;
    stock.text = state.stock;
    production.text = state.production;

    eraBox.isVisible = Boolean(state.era);
    colonyBox.isVisible = !state.era;
    if (state.era) {
      eraText.text = state.era.text;
      research.isVisible = Boolean(state.era.button);
      paint(research, state.era.button, state.era.ready);
    } else {
      rename.isVisible = renameInput.isVisible = state.canRename;
      paint(resourceButton, state.transferResource, true);
    }

    TABS.forEach((tab, i) => paint(tabButtons[i], tab.label, tab.id === activeTab));
    for (const { tab, cards } of grids) cards.forEach((card, i) => card.set(state.cards[tab.id][i]));
    defenceSummary.isVisible = activeTab === "defences";
    defenceSummary.text = state.defences;

    queueText.text = state.queue ? `En construction · ${state.queue.label}` : "Aucune construction en cours ici.";
    queueText.color = state.queue ? THEME.warning : THEME.muted;
    queueTrack.isVisible = queueFill.isVisible = Boolean(state.queue);
    queueFill.widthInPixels = Math.round(INNER * Math.min(1, Math.max(0, state.queue?.ratio ?? 0)));
    mission.isHitTestVisible = state.missionReady;
    space.isHitTestVisible = state.missionReady;
    paint(mission, state.mission, state.missionReady);
    mission.widthInPixels = state.space ? (INNER - GAP) / 2 : INNER;
    space.isVisible = Boolean(state.space);
    if (state.space) paint(space, state.space, state.missionReady);
    repairHull.isVisible = repairAll.isVisible = Boolean(state.repair);
    intact.isVisible = !state.repair;
    if (state.repair) {
      paint(repairHull, state.repair.hull, state.repair.hullReady);
      paint(repairAll, state.repair.all, state.repair.allReady);
    }
  }

  return {
    panel,
    update,
    clearRename: () => (renameInput.text = ""),
  };
}

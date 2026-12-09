import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Scene } from "@babylonjs/core/scene";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { ScrollViewer } from "@babylonjs/gui/2D/controls/scrollViewers/scrollViewer";
import { Slider } from "@babylonjs/gui/2D/controls/sliders/slider";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { getMasterVolume, isMuted, playSfx, setMasterVolume, setMuted } from "../core/AudioManager";
import type { GameStats, JournalEntry } from "./types";

/** The Kenney icons are white silhouettes and GUI Image has no tint, so each sits on a colored badge. */
export function createIconBadge(name: string, iconUrl: string, color: string, size: number): Ellipse {
  const badge = new Ellipse(`badge-${name}`);
  badge.widthInPixels = size;
  badge.heightInPixels = size;
  badge.thickness = 0;
  badge.background = color;
  badge.isHitTestVisible = false;
  const icon = new Image(`badgeIcon-${name}`, iconUrl);
  icon.widthInPixels = Math.round(size * 0.6);
  icon.heightInPixels = Math.round(size * 0.6);
  badge.addControl(icon);
  return badge;
}

export function createButton(
  name: string,
  label: string,
  options: { width: number; height: number; background?: string; fontSize?: number },
  onClick: () => void
): Button {
  const button = Button.CreateSimpleButton(name, label);
  button.widthInPixels = options.width;
  button.heightInPixels = options.height;
  button.fontSize = options.fontSize ?? 13;
  button.color = "white";
  button.background = options.background ?? "#3a4a66";
  button.cornerRadius = 5;
  button.thickness = 1;
  button.onPointerUpObservable.add(onClick);
  return button;
}

function createText(name: string, text: string, color: string, fontSize: number, height: number): TextBlock {
  const block = new TextBlock(name, text);
  block.color = color;
  block.fontSize = fontSize;
  block.heightInPixels = height;
  block.textWrapping = true;
  block.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  return block;
}

/** A titled panel docked on the left, with a Close button under its content. */
export function createSidePanel(ui: AdvancedDynamicTexture, name: string, title: string, height: number) {
  const panel = new Rectangle(name);
  panel.widthInPixels = 300;
  panel.heightInPixels = height;
  panel.cornerRadius = 10;
  panel.thickness = 1;
  panel.color = "#3a4a66";
  panel.background = "#0a0e18";
  panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  panel.leftInPixels = 16;
  panel.topInPixels = 76;
  panel.isVisible = false;
  ui.addControl(panel);

  const stack = new StackPanel(`${name}-stack`);
  stack.spacing = 8;
  panel.addControl(stack);

  const titleText = createText(`${name}-title`, title, "white", 16, 22);
  titleText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  stack.addControl(titleText);

  const body = new StackPanel(`${name}-body`);
  body.widthInPixels = 280;
  body.spacing = 6;
  stack.addControl(body);

  stack.addControl(
    createButton(`${name}-close`, "Fermer", { width: 100, height: 28, background: "#7a2a2a" }, () => {
      panel.isVisible = false;
    })
  );
  return { panel, body, titleText };
}

export function createStatsPanel(ui: AdvancedDynamicTexture, stats: GameStats) {
  const { panel, body } = createSidePanel(ui, "statsPanel", "Bilan de l'empire", 324);
  function refresh() {
    body.clearControls();
    const rows: Array<[string, number]> = [
      ["Gisements revendiqués", stats.nodesClaimed],
      ["Planètes colonisées", stats.planetsColonized],
      ["Vaisseaux construits", stats.shipsBuilt],
      ["Bâtiments améliorés", stats.buildingsUpgraded],
      ["Ères franchies", stats.erasCompleted],
      ["Raids repoussés", stats.raidsRepelled],
      ["Raids ayant fait des dégâts", stats.raidsTakenDamage],
      ["Bases ennemies détruites", stats.aiBasesDestroyed],
      ["Missions réussies", stats.missionsWon],
    ];
    rows.forEach(([label, value]) => body.addControl(createText(`stat-${label}`, `${label} : ${value}`, "#c9d6e8", 13, 18)));
  }
  return { panel, refresh };
}

export function createJournalPanel(ui: AdvancedDynamicTexture, journal: JournalEntry[]) {
  const { panel, body } = createSidePanel(ui, "journalPanel", "Journal", 440);
  const scroll = new ScrollViewer("journalScroll");
  scroll.widthInPixels = 280;
  scroll.heightInPixels = 360;
  scroll.thickness = 0;
  scroll.barSize = 8;
  body.addControl(scroll);
  const list = new StackPanel("journalList");
  list.widthInPixels = 262;
  list.spacing = 6;
  scroll.addControl(list);

  function refresh() {
    if (!panel.isVisible) return;
    list.clearControls();
    if (journal.length === 0) {
      list.addControl(createText("journalEmpty", "Rien à signaler pour l'instant.", "#6a7488", 12, 18));
      return;
    }
    // Newest first.
    for (let i = journal.length - 1; i >= 0; i--) {
      const entry = journal[i];
      const time = new Date(entry.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const row = createText(`journal-${i}`, `${time}  ${entry.text}`, "#c9d6e8", 12, 18);
      row.resizeToFit = true;
      list.addControl(row);
    }
  }
  return { panel, refresh };
}

export function createSettingsPanel(
  ui: AdvancedDynamicTexture,
  engine: Engine,
  scene: Scene,
  colorblind: { get: () => boolean; toggle: () => void }
) {
  const { panel, body } = createSidePanel(ui, "settingsPanel", "Réglages", 480);
  body.spacing = 8;
  const label = (text: string) => body.addControl(createText(`settings-${text}`, text, "#9fd0ff", 12, 16));
  const toggle = (name: string, text: () => string, onClick: () => void) => {
    const button = createButton(name, text(), { width: 260, height: 30, background: "#2a4a66" }, () => {
      onClick();
      playSfx("click");
      if (button.textBlock) button.textBlock.text = text();
    });
    body.addControl(button);
  };

  label("Audio");
  const volumeRow = new StackPanel("volumeRow");
  volumeRow.isVertical = false;
  volumeRow.heightInPixels = 26;
  volumeRow.spacing = 8;
  body.addControl(volumeRow);
  const slider = new Slider("volumeSlider");
  slider.widthInPixels = 190;
  slider.heightInPixels = 18;
  slider.minimum = 0;
  slider.maximum = 1;
  slider.value = getMasterVolume();
  slider.color = "#3a7a4a";
  slider.background = "#1c2330";
  volumeRow.addControl(slider);
  const volumeText = new TextBlock("volumeValue", `${Math.round(getMasterVolume() * 100)} %`);
  volumeText.color = "white";
  volumeText.fontSize = 12;
  volumeText.widthInPixels = 50;
  volumeRow.addControl(volumeText);
  slider.onValueChangedObservable.add((value) => {
    setMasterVolume(value);
    volumeText.text = `${Math.round(value * 100)} %`;
  });
  toggle("muteToggle", () => (isMuted() ? "Réactiver le son" : "Couper le son"), () => setMuted(!isMuted()));

  label("Performances");
  let lowPerformance = false;
  toggle(
    "perfToggle",
    () => `Mode performance : ${lowPerformance ? "activé" : "désactivé"}`,
    () => {
      lowPerformance = !lowPerformance;
      engine.setHardwareScalingLevel(lowPerformance ? 1.6 : 1);
    }
  );

  let showFps = false;
  const fpsText = createText("fpsText", "", "#8fe08f", 12, 16);
  fpsText.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  fpsText.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  fpsText.leftInPixels = 20;
  fpsText.topInPixels = 70;
  fpsText.widthInPixels = 90;
  fpsText.isVisible = false;
  ui.addControl(fpsText);
  let sinceUpdateMs = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (!showFps) return;
    sinceUpdateMs += engine.getDeltaTime();
    if (sinceUpdateMs < 500) return;
    sinceUpdateMs = 0;
    fpsText.text = `${Math.round(engine.getFps())} FPS`;
  });
  toggle(
    "fpsToggle",
    () => `Afficher les FPS : ${showFps ? "oui" : "non"}`,
    () => {
      showFps = !showFps;
      fpsText.isVisible = showFps;
    }
  );

  label("Accessibilité");
  toggle("colorblindToggle", () => `Palette daltonien : ${colorblind.get() ? "oui" : "non"}`, colorblind.toggle);

  label("Raccourcis");
  body.addControl(
    createText(
      "hotkeysText",
      "Flèches : déplacer la carte · Échap : fermer\nC : chasseurs · R : radars\nT : technologies · J : journal · G : réglages\nMaj-clic sur une planète : point de ralliement",
      "#c9d6e8",
      11,
      62
    )
  );
  return { panel };
}

function createModal(ui: AdvancedDynamicTexture, name: string, width: number, height: number, border: string) {
  const backdrop = new Rectangle(`${name}-backdrop`);
  backdrop.thickness = 0;
  backdrop.background = "rgba(0,0,0,0.75)";
  backdrop.isPointerBlocker = true;
  ui.addControl(backdrop);

  const panel = new Rectangle(name);
  panel.widthInPixels = width;
  panel.heightInPixels = height;
  panel.cornerRadius = 10;
  panel.thickness = 1;
  panel.color = border;
  panel.background = "#0a0e18";
  backdrop.addControl(panel);

  const stack = new StackPanel(`${name}-stack`);
  stack.widthInPixels = width - 48;
  stack.spacing = 12;
  panel.addControl(stack);

  const addText = (text: string, color: string, size: number, lines: number) => {
    const block = createText(`${name}-${stack.children.length}`, text, color, size, Math.round(size * 1.45 * lines));
    block.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    stack.addControl(block);
  };
  return { backdrop, stack, addText };
}

export function showEndOfGame(
  ui: AdvancedDynamicTexture,
  options: { title: string; text: string; color: string; buttonLabel: string; onClick: () => void }
) {
  const { backdrop, stack, addText } = createModal(ui, "endOfGame", 460, 230, options.color);
  addText(options.title, options.color, 28, 1);
  addText(options.text, "#c9d6e8", 14, 3);
  stack.addControl(
    createButton("endOfGameButton", options.buttonLabel, { width: 220, height: 42, background: "#2a4a6f" }, () => {
      backdrop.dispose();
      options.onClick();
    })
  );
}

/** Shown once, on first launch. */
export function showTutorial(ui: AdvancedDynamicTexture) {
  const SEEN_KEY = "orbitalConquest.tutorialSeen";
  if (window.localStorage.getItem(SEEN_KEY)) return;
  const { backdrop, stack, addText } = createModal(ui, "tutorial", 480, 500, "#3a4a66");
  addText("Bienvenue, commandant", "#ffd98a", 22, 1);
  [
    "Cliquez un gisement (cercle jaune ou gris) pour le revendiquer : il produit ensuite tout seul.",
    "Construisez un transporteur, envoyez-le sur une planète, puis faites un clic droit dessus pour la coloniser.",
    "Cliquez une colonie pour l'améliorer et construire des vaisseaux.",
    "Flèches pour déplacer la carte, boutons de zoom à droite, mini-carte en bas à gauche.",
    "Les cargos transportent les ressources entre planètes, et les trajets prennent du temps.",
  ].forEach((line) => addText(`• ${line}`, "#c9d6e8", 14, 3));
  stack.addControl(
    createButton("tutorialDismiss", "Compris", { width: 140, height: 40, background: "#2a6f3a" }, () => {
      window.localStorage.setItem(SEEN_KEY, "1");
      backdrop.dispose();
    })
  );
}

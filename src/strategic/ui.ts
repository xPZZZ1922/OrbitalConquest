import { editLivery, liveryLabel } from "../mission/livery";
import { hasVoice, toggleVoice, voiceOn } from "./commanderVoice";
import { tr, isEnglish, toggleLanguage } from "../core/language";
import { isMusicOn, setMusicOn } from "../core/music";
import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Scene } from "@babylonjs/core/scene";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Slider } from "@babylonjs/gui/2D/controls/sliders/slider";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { getMasterVolume, isMuted, playSfx, setMasterVolume, setMuted } from "../core/AudioManager";
import { isLowQuality, MAX_SENSITIVITY, MIN_SENSITIVITY, mouseSensitivity, setLowQuality, setMouseSensitivity } from "../core/settings";
import { createIcon, styleModal, THEME } from "../core/hudTheme";
import { HULL_STATS, isPlayerHull, PLAYER_HULLS, type PlayerHull } from "../mission/playerHulls";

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
  button.color = THEME.buttonBorder;
  button.background = options.background ?? THEME.active;
  button.cornerRadius = 9;
  button.thickness = 1;
  if (button.textBlock) button.textBlock.color = THEME.text;
  button.onPointerEnterObservable.add(() => { if (button.isEnabled) { button.background = THEME.hover; button.color = THEME.activeBorder; } });
  button.onPointerOutObservable.add(() => { button.background = options.background ?? THEME.active; button.color = THEME.buttonBorder; });
  button.onPointerUpObservable.add(onClick);
  return button;
}

export function createText(name: string, text: string, color: string, fontSize: number, height: number): TextBlock {
  const block = new TextBlock(name, text);
  block.color = color;
  block.fontSize = fontSize;
  block.heightInPixels = height;
  block.textWrapping = true;
  block.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  return block;
}

/** A titled, centred panel with a close cross, like the other windows. */
export function createSidePanel(ui: AdvancedDynamicTexture, name: string, title: string, height: number) {
  const panel = new Rectangle(name);
  panel.widthInPixels = 340;
  panel.heightInPixels = height;
  panel.cornerRadius = THEME.panelRadius;
  panel.thickness = 1;
  panel.color = THEME.border;
  styleModal(panel);
  panel.zIndex = 12;
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  ui.addControl(panel);

  const stack = new StackPanel(`${name}-stack`);
  stack.spacing = 8;
  panel.addControl(stack);

  const titleText = createText(`${name}-title`, title, THEME.activeBorder, 18, 22);
  titleText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  stack.addControl(titleText);

  const body = new StackPanel(`${name}-body`);
  body.widthInPixels = 280;
  body.spacing = 6;
  stack.addControl(body);

  const close = new Button(`${name}-close`);
  close.widthInPixels = 30;
  close.heightInPixels = 30;
  close.thickness = 0;
  close.background = "transparent";
  close.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  close.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  close.leftInPixels = -8;
  close.topInPixels = 8;
  close.addControl(createIcon("close", THEME.muted, 18));
  close.onPointerUpObservable.add(() => (panel.isVisible = false));
  panel.addControl(close);
  return { panel, body, titleText };
}

export function createSettingsPanel(
  ui: AdvancedDynamicTexture,
  engine: Engine,
  scene: Scene,
  colorblind: { get: () => boolean; toggle: () => void },
  save: () => void
) {
  const { panel, body } = createSidePanel(ui, "settingsPanel", "Réglages", 650);
  body.spacing = 5;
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
  toggle("musicToggle", () => `Musique : ${isMusicOn() ? "oui" : "non"}`, () => setMusicOn(!isMusicOn()));

  if (hasVoice()) toggle("voiceToggle", () => voiceOn() ? "Voix du commandant : oui" : "Voix du commandant : non", toggleVoice);

  label("Sensibilité de la souris en mission");
  const lookRow = new StackPanel("lookRow");
  lookRow.isVertical = false;
  lookRow.heightInPixels = 26;
  lookRow.spacing = 8;
  body.addControl(lookRow);
  const lookSlider = new Slider("lookSlider");
  lookSlider.widthInPixels = 190;
  lookSlider.heightInPixels = 18;
  lookSlider.minimum = MIN_SENSITIVITY;
  lookSlider.maximum = MAX_SENSITIVITY;
  lookSlider.value = mouseSensitivity();
  lookSlider.color = "#3a7a4a";
  lookSlider.background = "#1c2330";
  lookRow.addControl(lookSlider);
  const lookText = new TextBlock("lookValue", `${Math.round(mouseSensitivity() * 100)} %`);
  lookText.color = "white";
  lookText.fontSize = 12;
  lookText.widthInPixels = 50;
  lookRow.addControl(lookText);
  lookSlider.onValueChangedObservable.add((value) => {
    setMouseSensitivity(value);
    lookText.text = `${Math.round(value * 100)} %`;
  });

  label("Performances");
  toggle("qualityToggle", () => `Qualité des missions : ${isLowQuality() ? "basse" : "haute"}`, () => setLowQuality(!isLowQuality()));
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
  fpsText.topInPixels = 134;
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
  // Each button names the language it switches to.
  toggle("languageToggle", () => (isEnglish() ? "Langue : français" : "Language: English"), () => {
    // Switching reloads the page, so nothing since the last autosave may be lost.
    save();
    toggleLanguage();
  });
  toggle("colorblindToggle", () => `Palette daltonien : ${colorblind.get() ? "oui" : "non"}`, colorblind.toggle);

  label("Raccourcis");
  body.addControl(
    createText(
      "hotkeysText",
      "Flèches : déplacer la carte · Échap : fermer\nC : chasseurs · R : radars · V : soutien\nT : technologies · J : journal · G : réglages · E : empire\nMaj-clic sur une planète : point de ralliement\nM : repère au centre",
      "#c9d6e8",
      11,
      80
    )
  );
  return { panel };
}

/** The space sorties on offer, each with what it pays. */
const HULL_KEY = "orbitalConquest.spaceHull";

/** The hull picked last time, balanced the first time. */
export function chosenHull(): PlayerHull {
  const saved = window.localStorage.getItem(HULL_KEY);
  return isPlayerHull(saved) ? saved : "balanced";
}

export function showSortieChoice(
  ui: AdvancedDynamicTexture,
  sorties: Array<{ id: string; title: string; reward: string }>,
  onChoose: (id: string, hull: PlayerHull) => void,
  onCancel?: () => void
) {
  const { backdrop, stack, addText } = createModal(ui, "sortieChoice", 440, 550, THEME.border);
  let hull = chosenHull();
  if(matchMedia("(pointer: coarse)").matches){
    stack.isVisible=false;
    const root=document.createElement("section");
    root.className="oc-mobile";
    root.style.zIndex="105";
    root.innerHTML='<div class="oc-veil"><article><header></header><main><div class="oc-row"></div><p></p></main><footer></footer></article></div>';
    root.querySelector("header")!.textContent=tr("Choisissez votre sortie");
    const main=root.querySelector("main")!;
    const add=(parent:Element,text:string,action:()=>void)=>{
      const button=document.createElement("button");
      button.textContent=text;
      button.onclick=action;
      parent.append(button);
      return button;
    };
    const buttons=PLAYER_HULLS.map(id=>add(root.querySelector(".oc-row")!,tr(HULL_STATS[id].label),()=>{
      hull=id;
      localStorage.setItem(HULL_KEY,id);
      refresh();
    }));
    function refresh(){
      buttons.forEach((b,i)=>b.classList.toggle("active",PLAYER_HULLS[i]===hull));
      root.querySelector("p")!.textContent=tr(HULL_STATS[hull].blurb);
    }
    refresh();
    add(main,liveryLabel(),editLivery);
    for(const sortie of sorties)add(main,tr(sortie.title)+" · "+tr(sortie.reward),()=>{
      backdrop.dispose();
      onChoose(sortie.id,hull);
    });
    add(root.querySelector("footer")!,tr("Annuler"),()=>{backdrop.dispose();onCancel?.()});
    document.body.append(root);
    backdrop.onDisposeObservable.add(()=>root.remove());
    return;
  }
  addText("Choisissez votre sortie", "white", 20, 1);
  addText("Votre coque", THEME.muted, 12, 1);
  const row = new StackPanel("hullRow");
  row.isVertical = false;
  row.heightInPixels = 34;
  row.widthInPixels = 380;
  row.spacing = 10;
  stack.addControl(row);
  const blurb = createText("hullBlurb", HULL_STATS[hull].blurb, THEME.muted, 12, 18);
  blurb.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  const hullButtons = PLAYER_HULLS.map((id) => {
    const button = createButton(`hull-${id}`, HULL_STATS[id].label, { width: 120, height: 34 }, () => {
      hull = id;
      window.localStorage.setItem(HULL_KEY, id);
      blurb.text = HULL_STATS[id].blurb;
      paint();
    });
    row.addControl(button);
    return { id, button };
  });
  const paint = () => hullButtons.forEach(({ id, button }) => (button.background = id === hull ? "#2e6a9a" : THEME.panel));
  paint();
  stack.addControl(blurb);
  stack.addControl(createButton("customPaint",liveryLabel(),{width:380,height:36},editLivery));
  for (const sortie of sorties) {
    stack.addControl(
      createButton(`sortie-${sortie.id}`, sortie.title, { width: 380, height: 34 }, () => {
        backdrop.dispose();
        onChoose(sortie.id, hull);
      })
    );
    addText(sortie.reward, THEME.muted, 12, 1);
  }
  stack.addControl(createButton("sortieCancel", "Annuler", { width: 160, height: 32 }, () => { backdrop.dispose(); onCancel?.(); }));
}

function createModal(ui: AdvancedDynamicTexture, name: string, width: number, height: number, border: string) {
  const backdrop = new Rectangle(`${name}-backdrop`);
  backdrop.thickness = 0;
  backdrop.background = "rgba(0,0,0,0.75)";
  backdrop.isPointerBlocker = true;
  backdrop.zIndex = 20;
  ui.addControl(backdrop);

  const panel = new Rectangle(name);
  panel.widthInPixels = width;
  panel.heightInPixels = height;
  panel.cornerRadius = THEME.panelRadius;
  panel.thickness = 1;
  panel.color = border;
  styleModal(panel);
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
  options: {
    title: string;
    text: string;
    color: string;
    buttonLabel: string;
    onClick: () => void;
    /** The ruler's closing words. */
    speech: string;
    summary: Array<[string, string]>;
  }
) {
  const { backdrop, stack, addText } = createModal(ui, "endOfGame", 500, 470, options.color);
  const emblem = createIcon("crown", options.color, 48);
  stack.addControl(emblem);
  addText(options.title, options.color, 26, 1);
  const speech = createText("endSpeech", `« ${options.speech} »`, THEME.text, 17, 52);
  speech.fontFamily = "Georgia, serif";
  speech.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  stack.addControl(speech);
  addText(options.text, THEME.muted, 13, 2);
  const table = new StackPanel("endSummary");
  table.spacing = 2;
  for (const [name, value] of options.summary) {
    addSummaryRow(table, name, value);
  }
  stack.addControl(table);
  stack.addControl(
    createButton("endOfGameButton", options.buttonLabel, { width: 220, height: 40 }, () => {
      backdrop.dispose();
      options.onClick();
    })
  );
}

function addSummaryRow(table: StackPanel, name: string, value: string) {
  const row = new Rectangle(`endRow-${name}`);
  row.widthInPixels = 300;
  row.heightInPixels = 20;
  row.thickness = 0;
  const left = createText(`endName-${name}`, name, THEME.muted, 12, 20);
  const right = createText(`endValue-${name}`, value, THEME.text, 12, 20);
  right.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  row.addControl(left);
  row.addControl(right);
  table.addControl(row);
}

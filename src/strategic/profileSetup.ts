import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { InputText } from "@babylonjs/gui/2D/controls/inputText";
import type { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { block, createCard, iconSource, label, place, THEME } from "../core/hudTheme";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { DIFFICULTIES, EMBLEMS, readProfile, RULERS, type DifficultyId, type Profile, type RulerId } from "./profile";

const WIDTH = 560;
const HEIGHT = 594;
const CHOICES: RulerId[] = ["builder", "warrior", "scholar"];

function choice(parent: Rectangle, name: string, x: number, y: number, width: number, height: number, onClick: () => void) {
  const button = new Button(name);
  button.cornerRadius = 8;
  button.thickness = 1;
  button.onPointerUpObservable.add(onClick);
  return place(parent, button, x, y, width, height);
}

function highlight(button: Button, selected: boolean) {
  button.color = selected ? THEME.activeBorder : THEME.border;
  button.background = selected ? THEME.active : "#0b1324";
}

function write(parent: Rectangle | Button, name: string, x: number, y: number, width: number, height: number, size: number, color: string, text: string) {
  const line = place(parent, label(name, size, color), x, y, width, height);
  line.text = text;
  line.textWrapping = true;
  line.isHitTestVisible = false;
  return line;
}

/** Shown at the start of a new game: who you are, and how hard the enemy hits. */
export function showProfileSetup(ui: AdvancedDynamicTexture, onStart: (profile: Profile) => void) {
  const backdrop = block("setupBackdrop", "rgba(0,0,0,0.78)");
  backdrop.width = "100%";
  backdrop.height = "100%";
  backdrop.isPointerBlocker = true;
  backdrop.zIndex = 30;
  ui.addControl(backdrop);

  const panel = createCard("setupPanel", WIDTH, HEIGHT, 14);
  backdrop.addControl(panel);
  const content = place(panel, block("setupContent", "transparent"), 0, 0, WIDTH - 2, HEIGHT - 2);
  write(content, "setupTitle", 0, 14, WIDTH, 28, 20, THEME.warning, "Qui gouvernera ?");

  let systemCount = 5;
  let ruler: RulerId = "builder";
  let emblem = EMBLEMS[0];
  let difficulty: DifficultyId = "normal";

  const rulerButtons = CHOICES.map((id, i) => {
    const button = choice(content, `setupRuler-${id}`, 20 + i * 176, 52, 168, 96, () => {
      // Keep a name the player typed; replace a suggested one.
      if (input.text === RULERS[ruler].defaultName) input.text = RULERS[id].defaultName;
      ruler = id;
      refresh();
    });
    write(button, `setupRulerTitle-${id}`, 4, 14, 160, 22, 15, THEME.text, RULERS[id].title);
    write(button, `setupRulerBonus-${id}`, 8, 40, 152, 44, 12, THEME.gain, RULERS[id].bonus);
    return { id, button };
  });

  write(content, "setupNameLabel", 20, 162, 520, 18, 12, THEME.muted, "Votre nom");
  const input = new InputText("setupName", RULERS[ruler].defaultName);
  input.color = THEME.text;
  input.background = "#0b1324";
  input.focusedBackground = "#14213a";
  input.thickness = 1;
  input.fontSize = 15;
  place(content, input, 130, 184, 300, 34);

  write(content, "setupEmblemLabel", 20, 232, 520, 18, 12, THEME.muted, "Votre emblème");
  const emblemButtons = EMBLEMS.map((name, i) => {
    const button = choice(content, `setupEmblem-${name}`, 130 + i * 51, 254, 45, 45, () => {
      emblem = name;
      refresh();
    });
    const icon = new Image(`setupEmblemIcon-${name}`, iconSource(name, THEME.warning));
    icon.widthInPixels = 24;
    icon.heightInPixels = 24;
    icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    button.addControl(icon);
    return { name, button };
  });

  write(content, "setupDifficultyLabel", 20, 316, 520, 18, 12, THEME.muted, "Difficulté");
  const difficultyButtons = (Object.keys(DIFFICULTIES) as DifficultyId[]).map((id, i) => {
    const button = choice(content, `setupDifficulty-${id}`, 20 + i * 176, 338, 168, 64, () => {
      difficulty = id;
      refresh();
    });
    write(button, `setupDifficultyTitle-${id}`, 4, 8, 160, 22, 14, THEME.text, DIFFICULTIES[id].label);
    write(button, `setupDifficultyHint-${id}`, 4, 34, 160, 22, 11, THEME.muted, DIFFICULTIES[id].hint);
    return { id, button };
  });

  write(content, "setupGalaxyLabel", 20, 416, 520, 20, 12, THEME.muted, "Systèmes");
  const galaxyButtons = [5, 10, 25, 50].map((count, i) => {
    const button = choice(content, `setupGalaxy-${count}`, 20 + i * 132, 444, 124, 36, () => {systemCount = count; refresh();});
    write(button, `setupGalaxyText-${count}`, 0, 7, 124, 22, 14, THEME.text, String(count));
    return {count, button};
  });
  const start = choice(content, "setupStart", 180, 510, 200, 46, () => {
    backdrop.dispose();
    onStart(readProfile({ name: input.text.slice(0, 28), emblem, ruler, difficulty, systemCount }));
  });
  start.color = THEME.activeBorder;
  start.background = THEME.active;
  write(start, "setupStartText", 0, 12, 200, 22, 15, THEME.text, "Commencer");

  function refresh() {
    galaxyButtons.forEach(({count, button}) => highlight(button, count === systemCount));
    rulerButtons.forEach(({ id, button }) => highlight(button, id === ruler));
    emblemButtons.forEach(({ name, button }) => highlight(button, name === emblem));
    difficultyButtons.forEach(({ id, button }) => highlight(button, id === difficulty));
  }
  refresh();
}

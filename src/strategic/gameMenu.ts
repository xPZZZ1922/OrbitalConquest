import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { parseSave, SAVE_KEY, storeImportedSave } from "./save";
import { createButton, createSidePanel } from "./ui";

interface GameMenuActions {
  save: () => void;
  snapshot: () => unknown;
  notify: (message: string) => void;
  restart: () => void;
  showRecords: () => void;
  showStory: () => void;
  showHelp: () => void;
}

const SLOT_COUNT = 3;
const slotKey = (slot: number) => `${SAVE_KEY}.slot${slot}`;

/** Save now, three manual slots, new game. */
export function createGameMenu(ui: AdvancedDynamicTexture, actions: GameMenuActions) {
  const { panel, body } = createSidePanel(ui, "gamePanel", "Partie", 460);

  let feedback: number | undefined;
  const save = createButton("saveGameButton", "Sauvegarder", { width: 200, height: 32 }, () => {
    actions.save();
    if (!save.textBlock) return;
    save.textBlock.text = "Sauvegardé !";
    window.clearTimeout(feedback);
    feedback = window.setTimeout(() => {
      if (save.textBlock) save.textBlock.text = "Sauvegarder";
    }, 1200);
  });
  body.addControl(save);

  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    const row = new StackPanel(`slotRow-${slot}`);
    row.isVertical = false;
    row.spacing = 4;
    row.heightInPixels = 30;
    row.widthInPixels = 200;
    body.addControl(row);

    row.addControl(
      createButton(`saveSlot-${slot}`, `Sauver ${slot}`, { width: 98, height: 28, fontSize: 11 }, () => {
        try {
          window.localStorage.setItem(slotKey(slot), JSON.stringify(actions.snapshot()));
          actions.notify(`Partie enregistrée dans l'emplacement ${slot}.`);
        } catch (err) {
          console.warn("[SaveGame] Failed to save slot.", err);
        }
      })
    );
    row.addControl(
      createButton(`loadSlot-${slot}`, `Charger ${slot}`, { width: 98, height: 28, fontSize: 11, background: "#2a3246" }, () => {
        try {
          const raw = window.localStorage.getItem(slotKey(slot));
          if (!raw) {
            actions.notify(`L'emplacement ${slot} est vide.`);
            return;
          }
          if (!parseSave(raw)) {
            actions.notify(`La sauvegarde de l'emplacement ${slot} est illisible.`);
            return;
          }
          window.localStorage.setItem(SAVE_KEY, raw);
          window.location.reload();
        } catch (err) {
          console.warn("[SaveGame] Failed to load slot.", err);
        }
      })
    );
  }

  /** A copy of the game outside the browser, whose storage can be wiped at any time. */
  function exportSave() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(actions.snapshot())], { type: "application/json" }));
    link.download = `orbital-conquest-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function importSave() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      try {
        const raw = await input.files?.[0]?.text();
        if (raw === undefined) return;
        if (!storeImportedSave(window.localStorage, raw)) {
          actions.notify("Ce fichier n'est pas une sauvegarde lisible.");
          return;
        }
        window.location.reload();
      } catch (err) {
        console.warn("[SaveGame] Failed to import.", err);
        actions.notify("Impossible d’importer la sauvegarde.");
      }
    };
    input.click();
  }

  const files = new StackPanel("fileRow");
  files.isVertical = false;
  files.spacing = 4;
  files.heightInPixels = 30;
  files.widthInPixels = 200;
  body.addControl(files);
  files.addControl(createButton("exportButton", "Exporter", { width: 98, height: 28, fontSize: 11 }, exportSave));
  files.addControl(createButton("importButton", "Importer", { width: 98, height: 28, fontSize: 11, background: "#2a3246" }, importSave));

  body.addControl(createButton("helpButton", "Aide", { width: 200, height: 32 }, actions.showHelp));
  body.addControl(createButton("storyButton", "Histoire", { width: 200, height: 32 }, actions.showStory));
  body.addControl(createButton("recordsButton", "Succès et records", { width: 200, height: 32 }, actions.showRecords));
  body.addControl(createButton("newGameButton", "Nouvelle partie", { width: 200, height: 32, background: "#7a2a2a" }, actions.restart));
  return { panel };
}

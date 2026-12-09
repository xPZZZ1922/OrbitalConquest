import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { THEME } from "../core/hudTheme";
import { ACHIEVEMENTS, type Records } from "./achievements";
import { DIFFICULTIES, type DifficultyId } from "./profile";
import { formatMs } from "./rules";
import { createSidePanel, createText } from "./ui";

export function createRecordsPanel(ui: AdvancedDynamicTexture, records: Records) {
  const { panel, body } = createSidePanel(ui, "recordsPanel", "Succès et records", 500);
  body.spacing = 2;
  const line = (name: string, size: number) => {
    const text = createText(name, "", THEME.text, size, size + 11);
    text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    body.addControl(text);
    return text;
  };
  const summary = line("recordsSummary", 13);
  const rows = ACHIEVEMENTS.map((a) => ({ achievement: a, text: line(`record-${a.id}`, 11) }));
  const best = line("recordsBest", 12);

  function refresh() {
    if (!panel.isVisible) return;
    summary.text = `${records.unlocked.length} succès sur ${ACHIEVEMENTS.length}`;
    summary.color = THEME.warning;
    for (const { achievement, text } of rows) {
      const done = records.unlocked.includes(achievement.id);
      text.text = `${done ? "✔" : "○"}  ${achievement.label} — ${achievement.hint}`;
      text.color = done ? THEME.gain : THEME.muted;
    }
    const times = (Object.keys(DIFFICULTIES) as DifficultyId[])
      .filter((id) => records.bestMs[id] !== undefined)
      .map((id) => `${DIFFICULTIES[id].label} ${formatMs(records.bestMs[id]!)}`);
    best.text = times.length ? `Victoire la plus rapide : ${times.join(" · ")}` : "Aucune victoire enregistrée.";
  }

  return { panel, refresh };
}

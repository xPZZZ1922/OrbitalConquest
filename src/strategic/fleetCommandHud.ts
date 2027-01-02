import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { createCard, label, place, THEME } from "../core/hudTheme";
import { isEnglish, tr } from "../core/language";
import type { Fleet } from "./fleet";
import { FORMATIONS, STANCES, type Formation, type Stance } from "./fleetTactics";
import { glass } from "./hud";
import { createButton } from "./ui";

const FORMATION_LABELS: Record<Formation, string> = {
  loose: "Libre",
  line: "Ligne",
  wedge: "Chevron",
  column: "Colonne",
  circle: "Cercle",
  escort: "Escorte",
};
const STANCE_LABELS: Record<Stance, string> = {
  defensive: "Défensif",
  aggressive: "Agressif",
  passive: "Passif",
  hold: "Maintien",
  patrol: "Patrouille",
};

export function createFleetCommandHud(ui: AdvancedDynamicTexture, fleet: Fleet) {
  const panel = createCard("fleetCommands", 488, 150, 12);
  glass(panel);
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  panel.topInPixels = -82;
  ui.addControl(panel);

  const heading = place(panel, label("fleetSelection", 13, THEME.text, Control.HORIZONTAL_ALIGNMENT_LEFT), 10, 4, 250, 23);
  heading.isHitTestVisible = false;
  const shipTypes = place(panel, label("fleetShipTypes", 12, THEME.text, Control.HORIZONTAL_ALIGNMENT_LEFT), 10, 27, 425, 19);
  const stats = place(panel, label("fleetShipStats", 11, THEME.muted, Control.HORIZONTAL_ALIGNMENT_LEFT), 10, 45, 425, 17);
  const orders = place(panel, label("fleetShipOrders", 11, THEME.muted, Control.HORIZONTAL_ALIGNMENT_LEFT), 10, 62, 425, 17);
  const patrolHint = place(panel, label("fleetPatrolHint", 11, THEME.muted, Control.HORIZONTAL_ALIGNMENT_LEFT), 10, 151, 425, 19);
  for (const line of [shipTypes, stats, orders, patrolHint]) {
    line.isHitTestVisible = false;
    line.textWrapping = 2; // Babylon's TextWrapping.Ellipsis is an ambient const enum.
  }
  patrolHint.isHitTestVisible = false;
  patrolHint.text = "Cliquez pour patrouiller. Maj + clic ajoute une étape.";
  const command = (name: string, text: string, perform: () => void) =>
    place(panel, createButton(name, text, { width: 78, height: 30, fontSize: 11 }, perform), 0, 0, 78, 30);
  const stop = command("fleetStop", "Arrêter", fleet.stopSelected);
  const zone = command("surveyZone", "Zone · 24 u", fleet.surveyArea);
  const explore = command("fleetExplore", "Auto-explorer", fleet.toggleExploration);
  const formations = FORMATIONS.map((id) => ({ id, button: command(`formation-${id}`, FORMATION_LABELS[id], () => fleet.setFormation(id)) }));
  const stances = STANCES.map((id) => ({ id, button: command(`stance-${id}`, STANCE_LABELS[id], () => fleet.setStance(id)) }));

  return {
    panel,
    refresh(enabled = true) {
      const state = fleet.commandState();
      panel.isVisible = enabled && state.total > 0;
      if (!panel.isVisible) return;
      const width = Math.min(488, Math.max(268, ui.getSize().width - 26));
      panel.widthInPixels = width;
      const hasFleet = state.fleet > 0;
      patrolHint.isVisible = state.stance === "patrol";
      patrolHint.widthInPixels = width - 20;
      panel.heightInPixels = hasFleet ? (patrolHint.isVisible ? 175 : 150) : 85;
      heading.text = state.total === 1 ? "1 vaisseau sélectionné" : `${state.total} vaisseaux sélectionnés`;
      zone.isVisible=state.scouts>0;
      zone.leftInPixels=width-256;
      zone.topInPixels=4;
      zone.widthInPixels=84;
      zone.heightInPixels=24;
      heading.widthInPixels = width - (state.scouts>0?258:169);
      heading.fontSize = width < 400 ? 11 : 13;
      for (const line of [shipTypes, stats, orders]) line.widthInPixels = width - 20;
      shipTypes.text = state.shipTypes.map(tr).join(" · ");
      const format = (value: number) => value.toLocaleString(isEnglish() ? "en" : "fr", { maximumFractionDigits: 1 });
      const speed = state.speedMin === state.speedMax ? format(state.speedMin) : `${format(state.speedMin)}–${format(state.speedMax)}`;
      const rate = tr(`Vitesse ${speed}/s`);
      stats.text = state.maxHp
        ? [tr(`Coque ${Math.round(state.hp)}/${state.maxHp}`), tr(`Armes ${format(state.weaponPower)}`), rate].join(" · ")
        : [tr("Sans armes"), rate].join(" · ");
      orders.text = state.orders.map(tr).join(" · ");
      stop.leftInPixels = width - 68;
      stop.topInPixels = 4;
      stop.widthInPixels = 60;
      stop.heightInPixels = 24;
      stop.isVisible = hasFleet || fleet.selection.colonist !== null;
      explore.leftInPixels = width - 167;
      explore.topInPixels = 4;
      explore.widthInPixels = 95;
      explore.heightInPixels = 24;
      explore.isVisible = state.scouts > 0;
      explore.background = state.exploring ? "#245f60" : THEME.panel;
      explore.textBlock!.text = state.exploring ? "Fin exploration" : "Auto-explorer";
      for (const [row, buttons] of [formations, stances].entries()) {
        const cell = (width - 16) / buttons.length;
        buttons.forEach(({ id, button }, index) => {
          button.isVisible = hasFleet;
          button.leftInPixels = 8 + index * cell;
          button.topInPixels = 80 + row * 35;
          button.widthInPixels = cell - 4;
          button.fontSize = width < 370 ? 10 : 11;
          button.background = id === (row === 0 ? state.formation : state.stance) ? "#245f60" : THEME.panel;
        });
      }
    },
  };
}

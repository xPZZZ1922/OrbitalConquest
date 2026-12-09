import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Image } from "@babylonjs/gui/2D/controls/image";
import type { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { block, createCard, createIcon, label, place, THEME, type IconName } from "../core/hudTheme";
import type { GameStats } from "./types";

export interface StatsSnapshot {
  stats: GameStats;
  eraIndex: number;
  eraCount: number;
  eraName: string;
  integrity: number;
  integrityMax: number;
  planetsOwned: number;
  planetsTotal: number;
}

const WIDTH = 660;
const HEIGHT = 372;
const LEFT = Control.HORIZONTAL_ALIGNMENT_LEFT;

const TILES: Array<{ key: keyof GameStats; label: string; icon: IconName; color: string }> = [
  { key: "shipsBuilt", label: "Vaisseaux", icon: "rocket", color: "#7fb8e8" },
  { key: "buildingsUpgraded", label: "Bâtiments", icon: "building", color: "#ffd98a" },
  { key: "missionsWon", label: "Missions", icon: "flag", color: "#7fd88a" },
  { key: "aiBasesDestroyed", label: "Bases détruites", icon: "sword", color: "#e8706a" },
  { key: "nodesClaimed", label: "Gisements", icon: "minerals", color: "#e8b84a" },
  { key: "planetsColonized", label: "Colonies", icon: "planet", color: "#b69cff" },
];

/** Progress ring drawn as SVG; the GUI has no arc control. */
function ringSource(ratio: number): string {
  const circumference = 2 * Math.PI * 52;
  const circle = (color: string, extra = "") =>
    `<circle cx="65" cy="65" r="52" fill="none" stroke="${color}" stroke-width="12"${extra}/>`;
  const arc = ratio > 0 ? circle(THEME.warning, ` stroke-dasharray="${ratio * circumference} ${circumference}" transform="rotate(-90 65 65)"`) : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 130 130">${circle(THEME.border)}${arc}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function card(parent: Rectangle, name: string, x: number, y: number, width: number, height: number): Rectangle {
  const result = createCard(name, width, height);
  result.background = "#0b1324";
  return place(parent, result, x, y, width, height);
}

function text(parent: Rectangle, name: string, x: number, y: number, width: number, size: number, color: string, content = "", align = LEFT) {
  const result = place(parent, label(name, size, color, align), x, y, width, Math.round(size * 1.6));
  result.text = content;
  return result;
}

function gauge(parent: Rectangle, name: string, x: number, y: number, width: number, color: string) {
  place(parent, block(`${name}-track`, THEME.border, 3), x, y, width, 7);
  const fill = place(parent, block(`${name}-fill`, color, 3), x, y, 0, 7);
  return (ratio: number) => (fill.widthInPixels = Math.round(width * Math.min(1, Math.max(0, ratio))));
}

/** Dashboard of the empire: progress towards victory, defence, then the counters. */
export function createStatsPanel(ui: AdvancedDynamicTexture, snapshot: () => StatsSnapshot) {
  const panel = createCard("statsPanel", WIDTH, HEIGHT, 12);
  panel.zIndex = 12;
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  ui.addControl(panel);
  const content = place(panel, block("statsContent", "transparent"), 0, 0, WIDTH - 2, HEIGHT - 2);

  text(content, "statsTitle", 0, 11, WIDTH, 16, THEME.text, "Bilan de l'empire", Control.HORIZONTAL_ALIGNMENT_CENTER);
  const close = new Button("statsClose");
  close.thickness = 0;
  close.background = "transparent";
  close.addControl(createIcon("close", THEME.muted, 18));
  close.onPointerUpObservable.add(() => (panel.isVisible = false));
  place(content, close, WIDTH - 42, 8, 30, 30);

  const CENTER = Control.HORIZONTAL_ALIGNMENT_CENTER;
  const victory = card(content, "statsVictory", 19, 46, 220, 220);
  text(victory, "victoryTitle", 0, 10, 218, 14, THEME.text, "Vers la victoire", CENTER);
  const ring = place(victory, new Image("victoryRing"), 44, 40, 130, 130);
  const eraCount = text(victory, "victoryCount", 44, 87, 130, 22, THEME.text, "", CENTER);
  const eraName = text(victory, "victoryEra", 0, 182, 218, 12, THEME.muted, "", CENTER);

  const defence = card(content, "statsDefence", 249, 46, 390, 220);
  text(defence, "defenceTitle", 16, 10, 350, 14, THEME.text, "Défense");
  const raids = text(defence, "defenceRaids", 16, 36, 356, 19, THEME.gain);
  const raidsGauge = gauge(defence, "raidsGauge", 16, 74, 356, THEME.gain);
  const integrity = text(defence, "defenceIntegrity", 16, 100, 356, 12, THEME.muted);
  const integrityGauge = gauge(defence, "integrityGauge", 16, 122, 356, THEME.danger);
  const planets = text(defence, "defencePlanets", 16, 150, 356, 12, THEME.muted);
  const planetsGauge = gauge(defence, "planetsGauge", 16, 172, 356, "#7fb8e8");

  const tileValues = TILES.map((tile, i) => {
    const box = card(content, `statsTile-${tile.key}`, 19 + i * 104, 276, 100, 80);
    place(box, createIcon(tile.icon, tile.color, 18), 40, 8, 18, 18);
    const value = text(box, `tileValue-${tile.key}`, 0, 29, 98, 18, THEME.text, "", CENTER);
    text(box, `tileLabel-${tile.key}`, 0, 57, 98, 11, THEME.muted, tile.label, CENTER);
    return value;
  });

  /** Safe to call every frame: Babylon only redraws the properties that actually change. */
  function refresh() {
    const s = snapshot();
    const ratio = s.eraIndex / s.eraCount;
    ring.source = ringSource(ratio);
    eraCount.text = `${s.eraIndex}/${s.eraCount}`;
    eraName.text = s.eraName;

    const total = s.stats.raidsRepelled + s.stats.raidsTakenDamage;
    const plural = s.stats.raidsRepelled > 1 ? "s" : "";
    raids.text = total ? `${s.stats.raidsRepelled} raid${plural} repoussé${plural} sur ${total}` : "Aucun raid pour l'instant";
    raids.color = total ? THEME.gain : THEME.muted;
    raidsGauge(total ? s.stats.raidsRepelled / total : 0);
    integrity.text = `Intégrité de la base : ${Math.round(s.integrity)}/${s.integrityMax}`;
    integrityGauge(s.integrity / s.integrityMax);
    planets.text = `Système conquis : ${s.planetsOwned} planètes sur ${s.planetsTotal}`;
    planetsGauge(s.planetsOwned / s.planetsTotal);

    TILES.forEach((tile, i) => (tileValues[i].text = `${s.stats[tile.key]}`));
  }

  return { panel, refresh };
}

import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { THEME } from "../core/hudTheme";
import { formatCost } from "./config";
import { leaderOf, tributeCost, type Diplomacy } from "./diplomacy";
import { formatMs } from "./rules";
import { createButton, createSidePanel, createText } from "./ui";
import type { AiBase } from "./types";
import { alertTier, probeSeconds, stealthCosts } from "./intelligence";

interface DiplomacyActions {
  playMs(): number;
  stealth(): number;
  upgrade(): void;
  bases: AiBase[];
  nameOf(base: AiBase): string;
  remaining(base: AiBase): number;
  probing(): boolean;
  cooldown(): number;
  sendProbe(base: AiBase): void;
  infiltrate(base: AiBase): void;
  state: Diplomacy;
  /** False until the enemy has noticed the player. */
  known: () => boolean;
  canPay: () => boolean;
  pay: () => void;
  declare: () => void;
}

const STANCES = {
  hostile: { title: "Hostilité", color: THEME.warning, text: "L'ennemi lance des raids à son rythme." },
  truce: { title: "Trêve", color: THEME.gain, text: "Aucun raid. Attaquer l'ennemi la rompt." },
  war: { title: "Guerre ouverte", color: THEME.danger, text: "Raids plus fréquents, butin d'assaut +50 %." },
};

export function createDiplomacyPanel(ui: AdvancedDynamicTexture, actions: DiplomacyActions) {
  const { panel, body } = createSidePanel(ui, "diplomacyPanel", "Diplomatie", 420);
  const strategy = createText("raidStrategy", "", THEME.warning, 12, 24);
  const who = createText("diplomacyLeader", "", THEME.danger, 14, 22);
  const quote = createText("diplomacyQuote", "", THEME.text, 15, 44);
  quote.fontFamily = "Georgia, serif";
  const title = createText("diplomacyStance", "", THEME.text, 20, 30);
  const text = createText("diplomacyText", "", THEME.muted, 12, 40);
  const timer = createText("diplomacyTimer", "", THEME.gain, 13, 20);
  const pay = createButton("diplomacyPay", "", { width: 290, height: 40, fontSize: 12 }, () => {
    actions.pay();
    refresh();
  });
  const war = createButton("diplomacyWar", "Déclarer la guerre", { width: 290, height: 34, fontSize: 12, background: "#7a2a2a" }, () => {
    actions.declare();
    refresh();
  });
  const relations = [who, quote, strategy, title, text, timer, pay, war];
  let spying = false;
  let selected: AiBase | undefined;
  const button = (id: string, label: string, click: () => void) =>
    createButton(id, label, { width: 276, height: 34, fontSize: 13 }, click);
  const target = button("intelTarget", "", () => {
    const living = actions.bases.filter((b) => b.alive);
    if (selected && living.length) selected = living[(living.indexOf(selected) + 1) % living.length];
    refresh();
  });
  const report = createText("intelReport", "", THEME.gain, 14, 72);
  const scan = button("intelProbe", "", () => {
    if (selected && !actions.probing()) actions.sendProbe(selected);
    refresh();
  });
  const mission = button("intelMission", "", () => {
    if (selected && !actions.cooldown()) actions.infiltrate(selected);
  });
  const hint = createText("intelHint", "Infiltrer révèle toutes les bases pendant 3 min et rompt la trêve.", THEME.muted, 12, 44);
  hint.textWrapping = true;
  const vigilance = createText("intelAlert", "", THEME.warning, 12, 20);
  const upgrade = createButton("intelStealth", "", { width: 276, height: 44, fontSize: 12 }, () => {
    actions.upgrade();
    refresh();
  });
  const intelligence = [target, report, vigilance, scan, mission, hint, upgrade];
  const switchView = button("intelSwitch", "Renseignements", () => {
    spying = !spying;
    refresh();
  });
  for (const control of [...relations, ...intelligence, switchView]) body.addControl(control);

  function refresh() {
    if (!panel.isVisible) return;
    const known = actions.known();
    if (!known) spying = false;
    switchView.isVisible = known;
    if (switchView.textBlock) switchView.textBlock.text = spying ? "Diplomatie" : "Renseignements";
    for (const control of intelligence) control.isVisible = spying;
    for (const control of relations) {
      if (spying || (control !== pay && control !== war)) control.isVisible = !spying;
    }
    if (spying) {
      if (!selected?.alive) selected = actions.bases.find((b) => b.alive);
      if (!selected) {
        for (const control of intelligence) control.isVisible = control === report;
        report.text = "Aucune base ennemie.";
        return;
      }
      const left = actions.remaining(selected);
      const cooldown = actions.cooldown();
      if (target.textBlock) target.textBlock.text = `Cible : ${actions.nameOf(selected)} ›`;
      const raid = actions.state.stance === "truce" ? "Trêve" : `Départ du raid dans ${formatMs(selected.raidCooldownMs)}`;
      report.text = left > 0
        ? `Surveillance : ${formatMs(left)}\nPuissance : ${Math.round(selected.power)}\n${raid}`
        : "Aucune surveillance active.";
      scan.isEnabled = !actions.probing();
      const level = actions.stealth();
      const now = actions.playMs();
      const cost = stealthCosts[level];
      vigilance.text = `Vigilance ${alertTier(selected, now)}/3 · Furtivité ${level}/3`;
      upgrade.isEnabled = Boolean(cost);
      if (upgrade.textBlock) upgrade.textBlock.text = cost
        ? `Améliorer la furtivité · détection −10 %\n${formatCost(cost).join(" · ")}`
        : "Furtivité maximale · détection −30 %";
      if (scan.textBlock) scan.textBlock.text = scan.isEnabled
        ? `Envoyer une sonde · ${probeSeconds(selected, now, level)} s` : "Sonde en vol";
      mission.isEnabled = cooldown <= 0;
      if (mission.textBlock) mission.textBlock.text = cooldown > 0 ? `Infiltration dans ${formatMs(cooldown)}` : "Infiltrer le réseau";
      return;
    }
    const stance = STANCES[actions.state.stance];
    const leader = leaderOf(actions.state);
    strategy.text = known ? RAID_TRAITS[leader.strategy] : "";
    who.text = known ? `${leader.name}, ${leader.title.toLowerCase()}` : "";
    quote.text = known ? `« ${leader.lines[actions.state.said]} »` : "";
    title.text = known ? stance.title : "Aucun contact";
    title.color = known ? stance.color : THEME.muted;
    text.text = known ? stance.text : "L'ennemi vous ignore jusqu'à l'âge spatial.";
    timer.text = actions.state.stance === "truce" ? `Fin de la trêve dans ${formatMs(actions.state.truceMs)}` : "";
    pay.isVisible = known && actions.state.stance !== "truce";
    war.isVisible = known && actions.state.stance !== "war";
    if (pay.textBlock) pay.textBlock.text = `Payer un tribut : ${formatCost(tributeCost(actions.state)).join(", ")}`;
    pay.alpha = actions.canPay() ? 1 : 0.45;
  }

  return { panel, refresh };
}

const RAID_TRAITS = {
  siege: "Vise surtout votre capitale.",
  plunder: "Privilégie les colonies riches en ressources.",
  exploit: "Recherche les défenses les plus faibles.",
};

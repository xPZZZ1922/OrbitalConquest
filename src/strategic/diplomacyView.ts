import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { THEME } from "../core/hudTheme";
import { formatCost } from "./config";
import { leaderOf, tributeCost, type Diplomacy } from "./diplomacy";
import { formatMs } from "./rules";
import { createButton, createSidePanel, createText } from "./ui";

interface DiplomacyActions {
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
  const { panel, body } = createSidePanel(ui, "diplomacyPanel", "Diplomatie", 390);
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
  for (const control of [who, quote, title, text, timer, pay, war]) body.addControl(control);

  function refresh() {
    if (!panel.isVisible) return;
    const known = actions.known();
    const stance = STANCES[actions.state.stance];
    const leader = leaderOf(actions.state);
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

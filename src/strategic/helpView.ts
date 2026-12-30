import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { THEME } from "../core/hudTheme";
import { createSidePanel, createText } from "./ui";

const SECTIONS: Array<[string, string]> = [
  ["Grandir", "Construisez un extracteur, revendiquez des gisements, puis recherchez les ères dans « Tech »."],
  ["Coloniser", "À l'âge spatial, envoyez un transporteur près d'une planète et colonisez-la."],
  ["Se défendre", "Batteries, boucliers et chasseurs arrêtent les raids. Après une attaque, réparez depuis la base. La partie est perdue si l'intégrité tombe à zéro."],
  ["Gagner", "Détruisez les bases ennemies, avec des chasseurs ou par deux assauts au sol."],
  ["Exploration", "Sélectionnez un vaisseau et cliquez dans le vide pour explorer. Portée : 4, éclaireur : 7, radar : 11."],
  ["Commandes de la carte", "Glisser : déplacer · molette : zoomer · P : pause · Échap : fermer."],
  ["Flotte", "Maj + glisser : sélectionner. Ctrl + chiffre : enregistrer un groupe. Clic droit sur le radar : envoyer la sélection."],
  ["Commandes en mission", "ZQSD / WASD : se déplacer · clic : tirer · E : changer d'arme · Espace : esquiver."],
];

export function createHelpPanel(ui: AdvancedDynamicTexture) {
  const { panel, body } = createSidePanel(ui, "helpPanel", "Aide", 655);
  body.spacing = 4;
  SECTIONS.forEach(([title, text], i) => {
    for (const [name, content, color, size, height] of [
      [`helpTitle-${i}`, title, THEME.warning, 13, 20],
      [`helpText-${i}`, text, THEME.text, 12, 48],
    ] as const) {
      const block = createText(name, content, color, size, height);
      block.textWrapping = true;
      block.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      body.addControl(block);
    }
  });
  return { panel };
}

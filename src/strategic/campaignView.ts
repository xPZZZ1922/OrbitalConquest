import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { THEME } from "../core/hudTheme";
import { CHAPTERS, EPILOGUE } from "./campaign";
import { createSidePanel, createText } from "./ui";

export function createCampaignPanel(ui: AdvancedDynamicTexture, state: () => { chapter: number; ruler: string }) {
  const { panel, body } = createSidePanel(ui, "campaignPanel", "Histoire", 380);
  const block = (name: string, size: number, height: number, color: string) => {
    const text = createText(name, "", color, size, height);
    text.textWrapping = true;
    body.addControl(text);
    return text;
  };
  const heading = block("campaignHeading", 14, 40, THEME.warning);
  const story = block("campaignStory", 13, 130, THEME.text);
  const author = block("campaignAuthor", 11, 24, THEME.muted);
  const goal = block("campaignGoal", 12, 40, THEME.gain);

  function refresh() {
    if (!panel.isVisible) return;
    const { chapter, ruler } = state();
    const current = CHAPTERS[chapter];
    heading.text = current ? `Chapitre ${chapter + 1} sur ${CHAPTERS.length} — ${current.title}` : EPILOGUE.title;
    story.text = `« ${(current ?? EPILOGUE).story} »`;
    author.text = `— ${ruler}`;
    goal.text = current ? `À accomplir : ${current.goal}` : "";
  }

  return { panel, refresh };
}

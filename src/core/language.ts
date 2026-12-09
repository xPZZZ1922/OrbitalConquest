// The chosen language, applied to every GUI text as it is laid out.
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { ENGLISH } from "./english";
import { createTranslator } from "./translate";

const KEY = "orbitalConquest.language";

export const isEnglish = () => localStorage.getItem(KEY) === "en";

export function toggleLanguage() {
  localStorage.setItem(KEY, isEnglish() ? "fr" : "en");
  // The reload applies it everywhere; the map is saved on the way out.
  window.location.reload();
}

const english = createTranslator(ENGLISH);

/** For text drawn outside the GUI. */
export const tr = (text: string) => (isEnglish() ? english(text) : text);

export function installLanguage() {
  if (!isEnglish()) return;
  document.documentElement.lang = "en";
  const proto = TextBlock.prototype as unknown as { _breakLines(this: { _text: string }, ...args: unknown[]): unknown };
  const breakLines = proto._breakLines;
  proto._breakLines = function (...args) {
    const original = this._text;
    this._text = english(original);
    try {
      return breakLines.apply(this, args);
    } finally {
      this._text = original;
    }
  };
}

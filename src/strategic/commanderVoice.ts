import { isEnglish, tr } from "../core/language";
import { getMasterVolume, isMuted } from "../core/AudioManager";

const key = "orbitalConquest.commanderVoice";
export const hasVoice = () => Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
export const voiceOn = () => hasVoice() && localStorage.getItem(key) === "1";
export function toggleVoice() {
  if (!hasVoice()) return;
  localStorage.setItem(key, voiceOn() ? "0" : "1");
  if (!voiceOn()) speechSynthesis.cancel();
  else speak("Commandant en ligne.", true);
}

let last = -Infinity;
export function speak(message: string, urgent = false) {
  if (!voiceOn() || isMuted() || getMasterVolume() <= 0 || document.hidden) return;
  if (!urgent && (performance.now() - last < 3500 || speechSynthesis.speaking)) return;
  const voice = new SpeechSynthesisUtterance(tr(message));
  voice.lang = isEnglish() ? "en-US" : "fr-FR";
  const local = speechSynthesis.getVoices().find(v => v.localService && v.lang.startsWith(voice.lang.slice(0, 2)));
  if (local) voice.voice = local;
  voice.volume = getMasterVolume();
  if (urgent) speechSynthesis.cancel();
  speechSynthesis.speak(voice);
  last = performance.now();
}

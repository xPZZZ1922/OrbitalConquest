import { isEnglish } from "./language";
import "./install.css";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const android = /Android/i.test(navigator.userAgent);
const reminder = "orbitalConquest.installAfter";
let pending: InstallEvent | undefined;
let installed = false;
let dialog: HTMLDialogElement | undefined;

export function canInstall() {
  return (ios || android) && !installed &&
    !(navigator as Navigator & { standalone?: boolean }).standalone &&
    !matchMedia("(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)").matches;
}

window.addEventListener("beforeinstallprompt", event => {
  if (!android || !canInstall()) return;
  event.preventDefault();
  pending = event as InstallEvent;
  dialog?.querySelector("button")?.removeAttribute("hidden");
  dialog?.querySelector("ol")?.setAttribute("hidden", "");
});

window.addEventListener("appinstalled", () => {
  installed = true;
  pending = undefined;
  dialog?.close();
});

export function offerInstall(manual = false) {
  if (!canInstall() || dialog || (!manual && Number(localStorage.getItem(reminder)) > Date.now())) return;
  const text = (fr: string, en: string) => isEnglish() ? en : fr;
  const box = document.createElement("dialog");
  dialog = box;
  box.className = "oc-install";
  box.setAttribute("aria-labelledby", "oc-install-title");
  const icon = document.createElement("img");
  icon.src = "icons/icon-192.png";
  icon.alt = "";
  const heading = document.createElement("h2");
  heading.id = "oc-install-title";
  heading.textContent = text("Ajouter à l’écran d’accueil", "Add to Home Screen");
  const description = document.createElement("p");
  description.textContent = text(
    "Lance Orbital Conquest depuis son icône pour jouer sans la barre du navigateur.",
    "Launch Orbital Conquest from its icon to play without the browser toolbar."
  );
  const instructions = document.createElement("ol");
  const steps = ios ? [
    text("Dans Safari, ouvre le menu Partager.", "In Safari, open the Share menu."),
    text("Choisis « Sur l’écran d’accueil ».", "Choose “Add to Home Screen”."),
    text("Active « Ouvrir comme app web » si proposé, puis touche « Ajouter ».", "Enable “Open as Web App” if available, then tap “Add”.")
  ] : [
    text("Dans Chrome, ouvre le menu ⋮.", "In Chrome, open the ⋮ menu."),
    text("Choisis « Ajouter à l’écran d’accueil », puis « Installer » si proposé.", "Choose “Add to Home screen”, then “Install” if available.")
  ];
  for (const line of steps) {
    const step = document.createElement("li");
    step.textContent = line;
    instructions.append(step);
  }
  const install = document.createElement("button");
  install.textContent = text("Installer Orbital Conquest", "Install Orbital Conquest");
  install.hidden = !pending;
  instructions.hidden = !!pending;
  install.onclick = async () => {
    const request = pending;
    if (!request) return;
    pending = undefined;
    install.disabled = true;
    try {
      await request.prompt();
      const choice = await request.userChoice;
      if (choice.outcome === "accepted") installed = true;
      box.close();
    } catch {
      install.hidden = true;
      install.disabled = false;
      instructions.hidden = false;
    }
  };
  const later = document.createElement("button");
  later.textContent = manual ? text("Fermer", "Close") : text("Plus tard", "Later");
  later.onclick = () => box.close();
  box.onkeydown = event => event.stopPropagation();
  box.onclose = () => {
    box.remove();
    dialog = undefined;
    localStorage.setItem(reminder, String(Date.now() + 7 * 86400000));
  };
  box.append(icon, heading, description, instructions, install, later);
  document.body.append(box);
  box.showModal();
}

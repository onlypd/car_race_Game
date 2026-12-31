interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
let promptEvent: InstallPrompt | undefined;
const standalone = matchMedia("(display-mode: standalone)");
let installed = !!(navigator as Navigator & { standalone?: boolean })
  .standalone;
function hideInstall() {
  installed = true;
  promptEvent = undefined;
  document.querySelector('[data-a="install"]')?.remove();
}
window.addEventListener("appinstalled", hideInstall);
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  promptEvent = event as InstallPrompt;
});
export const canInstall = () => !installed && !standalone.matches;
export async function install(showHelp: () => void) {
  const request = promptEvent;
  if (!request) return showHelp();
  promptEvent = undefined;
  try {
    await request.prompt();
    if ((await request.userChoice).outcome === "accepted") hideInstall();
  } catch {
    showHelp();
  }
}
const ios =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const instructions =
  (ios
    ? "<p>Open this page in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.</p><p>If the option is missing, scroll down to Edit Actions.</p>"
    : /Android/.test(navigator.userAgent)
      ? "<p>Open this page in Chrome. Tap ⋮ and choose Add to Home screen. Select Install or Create shortcut, then confirm.</p>"
      : "<p>In Chrome or Edge, choose Install Apex Riot from the address bar or browser menu. On Mac, Safari also offers File → Add to Dock.</p>") +
  "<small>Launch Apex Riot from its icon. An internet connection is required to load races.</small>";
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(console.warn);
}

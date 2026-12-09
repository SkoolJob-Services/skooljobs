// "Install app": the browser's install prompt (Android Chrome / Edge, desktop Chrome / Edge)
// is caught here as early as possible — it fires once, often before any page has rendered —
// and kept until a button asks for it. iPhone / iPad Safari has no prompt: the app shows how
// to use Share → Add to Home Screen instead. Imported once from main.jsx.

import { useSyncExternalStore } from "react";

let deferredPrompt = null;
let installed = false;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // keep the browser's mini-bar away; the app shows its own button
    deferredPrompt = event;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
    notify();
  });
}

const ua = () => (typeof navigator === "undefined" ? "" : navigator.userAgent || "");
/** iPhone / iPad (iPadOS reports a Mac with touch). */
const isIos = () =>
  /iPhone|iPad|iPod/i.test(ua()) || (/Macintosh/i.test(ua()) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
/** Safari itself, not Chrome / Firefox / Edge for iOS or an app's built-in browser (they can't add to Home Screen). */
const isIosSafari = () => isIos() && /Safari\//i.test(ua()) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua());

let snapshot = null;
function getSnapshot() {
  const next = {
    /** Already running as the installed app (or just installed). */
    installed: installed || isStandalone(),
    /** The browser offered its install prompt. */
    canPrompt: Boolean(deferredPrompt),
    /** iPhone / iPad: install by hand from the Share menu. */
    iosManual: !isStandalone() && isIosSafari(),
  };
  if (
    !snapshot ||
    snapshot.installed !== next.installed ||
    snapshot.canPrompt !== next.canPrompt ||
    snapshot.iosManual !== next.iosManual
  ) {
    snapshot = next;
  }
  return snapshot;
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows the browser's install prompt; resolves to "accepted", "dismissed" or "unavailable". */
export async function promptInstall() {
  const prompt = deferredPrompt;
  if (!prompt) return "unavailable";
  deferredPrompt = null; // a prompt can be used once
  notify();
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  return outcome;
}

/** { installed, canPrompt, iosManual } — re-renders when the prompt arrives or the app is installed. */
export function useInstallApp() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

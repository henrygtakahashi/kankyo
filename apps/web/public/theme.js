/* global localStorage, document */
// Applies the theme stored on this device before the first paint (ticket 02).
// A classic, render-blocking script loaded from <head>: an external file, so a strict CSP
// (script-src 'self') allows it without 'unsafe-inline'. No attribute means System:
// the stylesheet follows prefers-color-scheme. Keep in step with src/theme/theme.ts.
(function () {
  try {
    var choice = localStorage.getItem("kankyo.theme");
    if (choice === "light" || choice === "dark") document.documentElement.setAttribute("data-theme", choice);
  } catch {
    // Storage unavailable (private mode, blocked): stay on System.
  }
})();

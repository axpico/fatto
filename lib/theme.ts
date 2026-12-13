export const THEME_STORAGE_KEY = "fatto-theme";

// Resolves to data-theme unconditionally (stored choice, else OS preference) so globals.css only
// needs one dark ruleset ([data-theme="dark"]) instead of duplicating it under a prefers-color-scheme
// media query too. Exported (not inlined in layout.tsx) so next.config.ts can hash this exact string
// for the script-src CSP directive instead of falling back to 'unsafe-inline'.
//
// It also sets data-slot (the kitchen-light hour slot). The hour logic is duplicated from
// resolveSlot() below on purpose: this runs pre-hydration as a string, so it can't import it.
// Keep the two in sync (giorno 6-16, sera 17-20, notte 21-5).
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark")t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t;var h=new Date().getHours();document.documentElement.dataset.slot=h>=6&&h<=16?"giorno":h>=17&&h<=20?"sera":"notte";}catch(e){}})();`;

export type Slot = "giorno" | "sera" | "notte";

/** Hour of day (0-23, local) to kitchen-light slot. Mirrored inside THEME_INIT_SCRIPT. */
export function resolveSlot(hour: number): Slot {
  if (hour >= 6 && hour <= 16) return "giorno";
  if (hour >= 17 && hour <= 20) return "sera";
  return "notte";
}

export type Theme = "light" | "dark";

export function resolveTheme(stored: string | null, prefersDark: boolean): Theme {
  if (stored === "light" || stored === "dark") return stored;
  return prefersDark ? "dark" : "light";
}

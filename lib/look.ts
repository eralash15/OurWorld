export type Look = { theme: "dark" | "light"; blur: number; alpha: number; palette: number; motion: boolean };
export const PALETTES = [["Вино", "#8c2449", "#4a2670"], ["Лаванда", "#6d3fb0", "#2b3c80"], ["Роза", "#b8486c", "#7a3560"], ["Океан", "#1f6f8c", "#2b3580"]];
export function loadLook(): Look {
  const base: Look = { theme: "dark", blur: 22, alpha: 7, palette: 0, motion: true };
  try { return { ...base, ...JSON.parse(localStorage.getItem("look") || "{}") }; } catch { return base; }
}
export function applyLook(l: Look) {
  const r = document.documentElement, p = PALETTES[l.palette] || PALETTES[0];
  r.dataset.theme = l.theme;
  r.dataset.still = l.motion ? "" : "1";
  r.style.setProperty("--blur", l.blur + "px");
  r.style.setProperty("--alpha", String(l.alpha / 100));
  r.style.setProperty("--wine", p[1]);
  r.style.setProperty("--violet", p[2]);
  try { localStorage.setItem("look", JSON.stringify(l)); } catch {}
}

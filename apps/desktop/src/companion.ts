import { useSyncExternalStore } from "react";
export const palettes = [
  {
    name: "Glacier",
    shell: "#e1edff",
    body: "#cadbf5",
    light: "#67ffde",
    trim: "#00b6a2",
  },
  {
    name: "Lavande",
    shell: "#cfc1ff",
    body: "#9d88ed",
    light: "#efd4ff",
    trim: "#ad77ff",
  },
  {
    name: "Corail",
    shell: "#ffc8aa",
    body: "#f58c74",
    light: "#ffdfa0",
    trim: "#ff8e52",
  },
  {
    name: "Océan",
    shell: "#a6dbff",
    body: "#579bdf",
    light: "#8df5ff",
    trim: "#48ceff",
  },
];
export const sizes = [86, 104, 124];
export const defaults = { size: 104, palette: 0, still: false };
const key = "akasia.companion.v1";
function read() {
  try {
    const p = JSON.parse(localStorage.getItem(key) || "{}");
    return {
      size: sizes.includes(p.size) ? Number(p.size) : defaults.size,
      palette:
        Number.isInteger(p.palette) && palettes[p.palette]
          ? Number(p.palette)
          : 0,
      still: p.still === true,
    };
  } catch {
    return defaults;
  }
}
let current = read();
const listeners = new Set<() => void>();
function refresh() {
  const next = read();
  if (
    current.size === next.size &&
    current.palette === next.palette &&
    current.still === next.still
  )
    return;
  current = next;
  listeners.forEach((f) => f());
}
window.addEventListener("storage", refresh);
window.addEventListener("focus", refresh);
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function saveCompanion(p: typeof defaults) {
  localStorage.setItem(key, JSON.stringify(p));
  refresh();
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function motion(fn: () => void) {
  reduced.addEventListener("change", fn);
  return () => reduced.removeEventListener("change", fn);
}
export function useCompanion() {
  const prefs = useSyncExternalStore(subscribe, () => current);
  const system = useSyncExternalStore(motion, () => reduced.matches);
  return {
    prefs,
    system,
    still: prefs.still || system,
    colors: palettes[prefs.palette],
  };
}

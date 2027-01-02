export type Profile = { id: string; name: string; url: string; model?: string };
export function profiles(key: string): Profile[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(rows) ? rows.filter((p): p is Profile =>
      typeof p?.id === "string" && typeof p.name === "string" && typeof p.url === "string" &&
      (p.model === undefined || typeof p.model === "string")) : [];
  } catch { return []; }
}
export function saveProfiles(key: string, rows: Profile[]) {
  localStorage.setItem(key, JSON.stringify(rows));
}
export function newProfileId() {
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}

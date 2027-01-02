import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";

const dist = new URL("../apps/desktop/dist/", import.meta.url);
const html = readFileSync(new URL("index.html", dist), "utf8");
const assets = readdirSync(new URL("assets/", dist));
const initial = new Set();
for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
  const path = tag.match(/(?:src|href)=["']\/?(assets\/[^"']+\.js)["']/)?.[1];
  if (path) initial.add(path);
}
assert(initial.size, "No JavaScript entry in the production HTML");
for (const prefix of ["Robot3D-", "Workspace-"]) {
  const chunk = assets.find(name => name.startsWith(prefix) && name.endsWith(".js"));
  assert(chunk, prefix + " should be a separate module");
  assert(!initial.has("assets/" + chunk), chunk + " unexpectedly preloaded");
}
const bytes = [...initial].reduce((n, file) => n + statSync(new URL(file, dist)).size, 0);
console.log("Initial JavaScript (raw bytes)", bytes);
assert(bytes <= 320 * 1024, "Review initial JavaScript growth above 320 KiB");

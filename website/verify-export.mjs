import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const html = readFileSync("out/index.html", "utf8");
const assets = new Set();
for (const match of html.matchAll(/(?:href|src)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)) {
  const url = new URL(match[1], "https://getlexicon.xyz/");
  if (url.origin === "https://getlexicon.xyz") assets.add(url.pathname);
}
for (const extension of [".css", ".js"]) {
  if (![...assets].some(path => path.endsWith(extension))) {
    throw new Error("Missing reference to " + extension);
  }
}
for (const path of assets) {
  const file = statSync(join("out", path), { throwIfNoEntry: false });
  if (!file?.isFile() || !file.size) throw new Error("Missing exported asset: " + path);
}
console.log("Verified", assets.size, "scripts and stylesheets at the domain root.");

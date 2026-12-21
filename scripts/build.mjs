import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function validateJs(code, label) {
  new vm.Script(code, { filename: label });
}

const template = readText(path.join(src, "template.html"));
const styles = readText(path.join(src, "styles.css"));

const jsFiles = [
  "data/formations.js",
  "data/glossary.js",
  "data/act1.js",
  "data/act2.js",
  "data/act3.js",
  "data/act4.js",
  "data/act5.js",
  "pitch.js",
  "app.js"
];

const chunks = ["window.EPISODES = window.EPISODES || [];"];
let loadedCount = 0;

for (const rel of jsFiles) {
  const full = path.join(src, rel);
  if (!fs.existsSync(full)) {
    if (rel.startsWith("data/act")) {
      continue;
    }
    throw new Error(`Missing required source file: ${rel}`);
  }
  const code = readText(full);
  validateJs(code, rel);
  chunks.push(`/* --- ${rel} --- */\n${code}`);
  loadedCount++;
}

const bundle = chunks.join("\n\n").replace(/<\/script>/gi, "<\\/script>");
const output = template
  .replace("/*__STYLES__*/", styles)
  .replace("/*__SCRIPTS__*/", bundle);

const outPath = path.join(root, "index.html");
fs.writeFileSync(outPath, output, "utf8");

console.log(`Built index.html (${Math.round(Buffer.byteLength(output, "utf8") / 1024)} KB, ${loadedCount} JS modules)`);

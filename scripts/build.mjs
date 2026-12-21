import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const template = fs.readFileSync(path.join(ROOT, "src/template.html"), "utf8");
const rawCss = fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8");

// Embed local Latin variable WOFF2 fonts as data URIs for crisp offline rendering
function fontFaceRule(family, fileName, weightRange) {
  const full = path.join(ROOT, "src/fonts", fileName);
  if (!fs.existsSync(full)) return "";
  const b64 = fs.readFileSync(full).toString("base64");
  return `@font-face{font-family:"${family}";font-style:normal;font-weight:${weightRange};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2");}`;
}

const embeddedFonts = [
  fontFaceRule("Barlow Condensed", "barlow-condensed-700-latin.woff2", "700"),
  fontFaceRule("Archivo", "archivo-latin.woff2", "100 900"),
  fontFaceRule("JetBrains Mono", "jetbrains-mono-latin.woff2", "100 800")
].filter(Boolean).join("\n");

const css = embeddedFonts + "\n" + rawCss;

const jsOrder = [
  "src/data/formations.js",
  "src/data/glossary.js",
  "src/data/act1.js",
  "src/data/act2.js",
  "src/data/act3.js",
  "src/data/act4.js",
  "src/data/act5.js",
  "src/pitch.js",
  "src/app.js"
];

const chunks = [];
for (const rel of jsOrder) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing JS module: ${rel}`);
  }
  const code = fs.readFileSync(full, "utf8");
  new vm.Script(code, { filename: rel });
  chunks.push(`/* --- ${rel} --- */\n${code}`);
}

const bundleJs = chunks.join("\n\n");
new vm.Script(bundleJs, { filename: "bundle.js" });

const output = template
  .replace("/*__STYLES__*/", () => css)
  .replace("/*__SCRIPTS__*/", () => bundleJs);

const outPath = path.join(ROOT, "index.html");
fs.writeFileSync(outPath, output, "utf8");
const kb = Math.round(Buffer.byteLength(output, "utf8") / 1024);
console.log(`Built index.html (${kb} KB, ${jsOrder.length} JS modules, fonts embedded)`);

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const errors = [];

function fail(msg) {
  errors.push(msg);
}

// 1. Verify index.html exists and has valid inline JS
const htmlPath = path.join(ROOT, "index.html");
if (!fs.existsSync(htmlPath)) {
  fail("Missing built index.html. Run `node scripts/build.mjs` first.");
} else {
  const html = fs.readFileSync(htmlPath, "utf8");
  if (!/^<!doctype html>/i.test(html.trim())) fail("index.html missing DOCTYPE");
  if (html.includes("/* INLINE_CSS */") || html.includes("/* INLINE_JS */")) {
    fail("index.html still has unreplaced build placeholders");
  }
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (!scriptMatches.length) {
    fail("index.html has no inline <script> block");
  } else {
    scriptMatches.forEach((m, i) => {
      try {
        new vm.Script(m[1], { filename: `index.html#script-${i}` });
      } catch (e) {
        fail(`JS syntax error in index.html script #${i}: ${e.message}`);
      }
    });
  }
}

// 2. Load data modules in sandboxed VM
const ctx = { window: {} };
vm.createContext(ctx);
const dataFiles = [
  "src/data/formations.js",
  "src/data/glossary.js",
  "src/data/act1.js",
  "src/data/act2.js",
  "src/data/act3.js",
  "src/data/act4.js",
  "src/data/act5.js"
];

for (const rel of dataFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    fail(`Missing data file: ${rel}`);
    continue;
  }
  try {
    vm.runInContext(fs.readFileSync(full, "utf8"), ctx, { filename: rel });
  } catch (e) {
    fail(`Error loading ${rel}: ${e.message}`);
  }
}

const formations = ctx.window.FORMATIONS || {};
const glossary = ctx.window.GLOSSARY || {};
const episodes = ctx.window.EPISODES || [];

// 3. Check 22 episodes in order
const expectedIds = [
  "prologue",
  ...Array.from({ length: 20 }, (_, i) => `ch${String(i + 1).padStart(2, "0")}`),
  "epilogue"
];

if (episodes.length !== 22) {
  fail(`Expected 22 episodes, found ${episodes.length}`);
}
expectedIds.forEach((id, idx) => {
  if (!episodes[idx] || episodes[idx].id !== id) {
    fail(`Episode #${idx + 1}: expected '${id}', got '${episodes[idx]?.id}'`);
  }
});

function checkPoint(pt, label) {
  if (!Array.isArray(pt) || pt.length !== 2) {
    fail(`${label}: invalid coordinate`);
    return;
  }
  const [x, y] = pt;
  if (typeof x !== "number" || typeof y !== "number" || x < 0 || x > 100 || y < 0 || y > 68) {
    fail(`${label}: coordinate out of bounds [${x}, ${y}]`);
  }
}

const BANNED_PROSE_WORDS = /\b(crucial|pivotal|delve|delves|delving|tapestry|landscape|testament|showcase|showcases|showcasing|underscore|underscores|underscoring|highlight|highlights|highlighting|vibrant|meticulous|meticulously|interplay|intricate|intricacies|realm|beacon)\b/gi;

function auditProse(text, where) {
  if (typeof text !== "string") return;
  if (text.includes("\u2014")) fail(`${where}: contains em dash`);
  if (text.includes("\u2013")) fail(`${where}: contains en dash`);
  if (text.includes(";")) fail(`${where}: contains semicolon in prose`);
  const m = text.match(BANNED_PROSE_WORDS);
  if (m) fail(`${where}: banned word(s): ${[...new Set(m)].join(", ")}`);
  for (const tok of text.matchAll(/\{\{([a-z0-9-]+)\}\}/g)) {
    if (!glossary[tok[1]]) fail(`${where}: unknown glossary key '{{${tok[1]}}}'`);
  }
}

// 4. Validate formations
for (const [fid, f] of Object.entries(formations)) {
  if (!Array.isArray(f.players) || f.players.length !== 11) {
    fail(`Formation '${fid}' must have 11 players, has ${f.players?.length}`);
  } else {
    f.players.forEach((p, idx) => {
      checkPoint([p.x, p.y], `Formation ${fid} player ${idx}`);
      auditProse(p.duty, `Formation ${fid} player ${p.id} duty`);
    });
  }
  auditProse(f.summary, `Formation ${fid} summary`);
  auditProse(f.pros, `Formation ${fid} pros`);
  auditProse(f.cons, `Formation ${fid} cons`);
  auditProse(f.unlockNote, `Formation ${fid} unlockNote`);
}

// 5. Validate glossary
for (const [gk, g] of Object.entries(glossary)) {
  auditProse(g.short, `Glossary ${gk} short`);
  auditProse(g.detail, `Glossary ${gk} detail`);
}

// 6. Validate episodes
const seenPuzzleIds = new Set();
for (const ep of episodes) {
  const tag = `Episode ${ep.id}`;
  if (!formations[ep.formationId]) fail(`${tag}: unknown formationId '${ep.formationId}'`);
  if (ep.unlockFormation && !formations[ep.unlockFormation]) {
    fail(`${tag}: unknown unlockFormation '${ep.unlockFormation}'`);
  }
  auditProse(ep.title, `${tag} title`);
  auditProse(ep.hook, `${tag} hook`);
  if (!Array.isArray(ep.beats) || ep.beats.length < 3) {
    fail(`${tag}: needs at least 3 beats`);
  } else {
    ep.beats.forEach((b, i) => {
      auditProse(b.heading, `${tag} beat[${i}].heading`);
      auditProse(b.text, `${tag} beat[${i}].text`);
      if (b.formationId && !formations[b.formationId]) {
        fail(`${tag} beat[${i}]: unknown formationId '${b.formationId}'`);
      }
      if (b.ball) checkPoint(b.ball, `${tag} beat[${i}].ball`);
      (b.opponent || []).forEach((o, j) => checkPoint([o.x, o.y], `${tag} beat[${i}].opponent[${j}]`));
      (b.arrows || []).forEach((a, j) => {
        checkPoint(a.from, `${tag} beat[${i}].arrows[${j}].from`);
        checkPoint(a.to, `${tag} beat[${i}].arrows[${j}].to`);
      });
    });
  }

  if (ep.replay) {
    if (!formations[ep.replay.formationId]) {
      fail(`${tag} replay: unknown formationId '${ep.replay.formationId}'`);
    }
    auditProse(ep.replay.title, `${tag} replay.title`);
    auditProse(ep.replay.caption, `${tag} replay.caption`);
    if (!Array.isArray(ep.replay.steps) || ep.replay.steps.length < 2) {
      fail(`${tag} replay: needs at least 2 steps`);
    } else {
      ep.replay.steps.forEach((s, i) => {
        auditProse(s.label, `${tag} replay.steps[${i}].label`);
        auditProse(s.caption, `${tag} replay.steps[${i}].caption`);
        if (s.ball) checkPoint(s.ball, `${tag} replay.steps[${i}].ball`);
        (s.home || []).forEach((h, j) => checkPoint([h.x, h.y], `${tag} replay.steps[${i}].home[${j}]`));
        (s.opponent || []).forEach((o, j) => checkPoint([o.x, o.y], `${tag} replay.steps[${i}].opponent[${j}]`));
        (s.arrows || []).forEach((a, j) => {
          checkPoint(a.from, `${tag} replay.steps[${i}].arrows[${j}].from`);
          checkPoint(a.to, `${tag} replay.steps[${i}].arrows[${j}].to`);
        });
      });
    }
  }

  if (!Array.isArray(ep.puzzles) || ep.puzzles.length < 1) {
    fail(`${tag}: needs at least 1 puzzle`);
  } else {
    ep.puzzles.forEach((pz, i) => {
      if (!pz.id || seenPuzzleIds.has(pz.id)) {
        fail(`${tag} puzzle[${i}]: missing or duplicate id '${pz.id}'`);
      }
      seenPuzzleIds.add(pz.id);
      if (pz.formationId && !formations[pz.formationId]) {
        fail(`${tag} puzzle[${i}]: unknown formationId '${pz.formationId}'`);
      }
      auditProse(pz.prompt, `${tag} puzzle[${i}].prompt`);
      if (!Array.isArray(pz.options) || pz.options.length < 2) {
        fail(`${tag} puzzle[${i}]: needs at least 2 options`);
      } else {
        const correctCount = pz.options.filter((o) => o.correct === true).length;
        if (correctCount !== 1) {
          fail(`${tag} puzzle[${i}]: expected 1 correct option, found ${correctCount}`);
        }
        pz.options.forEach((o, j) => {
          if (!o.label || !o.label.trim()) fail(`${tag} puzzle[${i}].options[${j}]: empty label`);
          if (!o.feedback || !o.feedback.trim()) fail(`${tag} puzzle[${i}].options[${j}]: empty feedback`);
          auditProse(o.label, `${tag} puzzle[${i}].options[${j}].label`);
          auditProse(o.feedback, `${tag} puzzle[${i}].options[${j}].feedback`);
        });
      }
    });
  }

  if (ep.deepCut) {
    auditProse(ep.deepCut.title, `${tag} deepCut.title`);
    (ep.deepCut.paragraphs || []).forEach((p, i) => auditProse(p, `${tag} deepCut.paragraphs[${i}]`));
  }
}

// 7. Forbidden attribution scan across all repo files
const FORBIDDEN_TERMS = /\b(chatgpt|openai|anthropic|claude|gemini|co-authored-by|generated by ai|built with ai|large language model|llm)\b/i;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === ".impeccable") continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  if (rel === "tests/verify.mjs" || rel === "PRODUCT.md" || rel === "DESIGN.md") continue;
  if (/\.(woff2|png|jpg|jpeg|webp|gif|ico)$/i.test(rel)) continue;
  const content = fs.readFileSync(file, "utf8");
  const m = content.match(FORBIDDEN_TERMS);
  if (m) fail(`Forbidden term '${m[0]}' found in ${rel}`);
}

console.log(`Checked ${episodes.length} episodes, ${Object.keys(formations).length} formations, ${Object.keys(glossary).length} glossary terms, ${seenPuzzleIds.size} puzzles.`);

// 8. Quality invariants (position-only labels, balanced quizzes, lean interactive beats)
const FORBIDDEN_PLAYER_LABELS = /\b(Pel[eé]|Messi|Facchetti|Baresi|Maldini|Banks|Krol|Cruyff|Pusk[aá]s|Hidegkuti|Kocsis|Bozsik|Zakari[aá]s|Grosics|Sindelar|Busquets|Iniesta|Xavi|Alves|Puyol|Piqu[eé]|Villa|Pedro|Vald[eé]s|Abidal|Gullit|Van Basten|Rijkaard|Ancelotti|Donadoni|Costacurta|Tassotti|Colombo|Moore|Charlton|Stiles|Hurst|Hunt|Peters|Wilson|Cohen|Ball|Jair|Mazzola|Milani|Corso|Su[aá]rez|Tagnin|Burgnich|Zito|Didi|Zagallo|Vav[aá]|Garrincha|Santos|Haan|Rijsbergen|Suurbier|Jansen|Neeskens|Van Hanegem|Rensenbrink|Rep)\b/i;
for (const [fid, f] of Object.entries(formations)) {
  for (const p of f.players || []) {
    if (FORBIDDEN_PLAYER_LABELS.test(p.label)) {
      fail(`Formation '${fid}' player '${p.id}' uses a person name as label: '${p.label}'`);
    }
  }
}

const idxDist = {};
let totalBeats = 0, interBeats = 0, beatWords = 0;
for (const ep of episodes) {
  for (const pz of ep.puzzles || []) {
    const ci = (pz.options || []).findIndex((o) => o.correct === true);
    if (ci >= 0) idxDist[ci] = (idxDist[ci] || 0) + 1;
  }
  for (const b of ep.beats || []) {
    totalBeats++;
    beatWords += (b.text || "").split(/\s+/).filter(Boolean).length;
    if (b.formationId || b.arrows || b.opponent || b.ball) interBeats++;
  }
}
const maxIdxCount = Math.max(0, ...Object.values(idxDist));
if (seenPuzzleIds.size > 0 && maxIdxCount / seenPuzzleIds.size > 0.45) {
  fail(`Puzzle correct-answer distribution is skewed: ${JSON.stringify(idxDist)}`);
}
if (totalBeats > 0 && beatWords / totalBeats > 34) {
  fail(`Average words per beat too high: ${(beatWords / totalBeats).toFixed(1)} (target <= 34)`);
}
if (totalBeats > 0 && interBeats / totalBeats < 0.7) {
  fail(`Interactive beat ratio too low: ${interBeats}/${totalBeats} (target >= 70%)`);
}
console.log(`Quality: quizzes ${JSON.stringify(idxDist)}, beats ${interBeats}/${totalBeats} interactive, avg ${(beatWords / Math.max(1, totalBeats)).toFixed(1)} words/beat.`);

if (errors.length) {
  console.error(`FAILED with ${errors.length} error(s):`);
  errors.forEach((e) => console.error("  ERR:", e));
  process.exit(1);
}
console.log("ALL CHECKS PASSED.");

// Node smoke test for dp-core.js selection/exclusivity/export logic.
// Run: node scripts/smoke_core.js  (from the repo root)
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// --- minimal browser stubs ---
const store = {};
const sandbox = {
  window: {},
  document: { createElement: () => ({ style: {}, click() {}, remove() {} }), head: { appendChild() {} }, body: { appendChild() {} } },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = v) },
  console, URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
  Blob: function () {}, setTimeout,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

function run(f) { fs.writeFileSync; vm.runInContext(fs.readFileSync(f, "utf8"), sandbox, { filename: f }); }
run(path.join(__dirname, "..", "assets", "dp-core.js"));
const DP = sandbox.window.DP;
if (!DP) throw new Error("DP not exported");

const src = fs.readFileSync(path.join(__dirname, "..", "packs", "registry.js"), "utf8");
vm.runInContext(src, sandbox);
const sources = sandbox.window.DP_SOURCES;
for (const s of sources) run(path.join(__dirname, "..", s));

// --- assertions ---
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; } else console.log("ok  :", m); };

const gs = DP.groups().map(g => g.name).sort();
assert(JSON.stringify(gs) === JSON.stringify(["color", "icon", "motion", "style", "typography"]), "5 groups registered: " + gs);

// style exclusivity across three packs sharing group=style
DP.choose("style", "aurora");
assert(DP.getSelected("style").id === "aurora", "select aurora from ui-styles pack");
DP.choose("style", "d-minimalism-and-swiss-style");
assert(DP.getSelected("style").id === "d-minimalism-and-swiss-style", "cross-pack selection replaces (single group)");
DP.choose("style", "d-minimalism-and-swiss-style");
assert(DP.getSelected("style").id === "d-minimalism-and-swiss-style", "deep pack replaces across packs");
DP.choose("style", "d-neumorphism");
assert(DP.getSelected("style").id === "d-neumorphism", "third selection replaces");

// icon single
DP.choose("icon", "lucide");
assert(DP.getSelected("icon").name === "Lucide", "icon single-select");

// motion single-per-category
const mAll = DP.items("motion");
const hover = mAll.filter(i => i.category === "Hover Micro-interaction");
DP.choose("motion", hover[0].id);
DP.choose("motion", hover[2].id);
let msel = DP.getSelected("motion");
assert(Object.keys(msel).length === 1 && msel["Hover Micro-interaction"].id === hover[2].id, "same category exclusive");
const scroll = mAll.find(i => i.category === "Scroll Reveal");
DP.choose("motion", scroll.id);
msel = DP.getSelected("motion");
assert(Object.keys(msel).length === 2, "different categories coexist");

// deselect
DP.choose("style", "d-neumorphism");
assert(DP.getSelected("style") === null, "re-click deselects");
DP.choose("style", "d-minimalism-and-swiss-style");

// export
DP.choose("typography", "t-1");
DP.choose("color", DP.items("color")[0].id);
DP.setLang("zh");
const plan = DP.exportPlan();
assert(plan.md.includes("## 1. 视觉风格"), "zh md has style section");
assert(plan.md.includes("## 2. 动效规范"), "zh md has motion section");
assert(plan.md.includes("## 3. 图标系列"), "zh md has icon section");
assert(plan.md.includes("prefers-reduced-motion"), "md carries hard rules");
DP.setLang("en");
const planEn = DP.exportPlan();
assert(planEn.md.includes("## 1. Visual Style: "), "en md style section");
assert(planEn.md.includes("## 3. Icon Set: "), "en md icon section");
assert(planEn.md.includes("Engineering Baseline"), "en md baseline");
assert(planEn.designmd.includes("Icon system: "), "en DESIGN.md icon prose");
assert(planEn.designmd.includes("## Motion & Micro-interaction"), "en DESIGN.md keeps spec section names");
DP.setLang("zh");
const toks = JSON.parse(plan.tokens);
assert(toks.style.id === "d-neumorphism", "tokens json correct style");
assert(toks.motion.length === 2, "tokens json motion count");
assert(plan.css.includes("--palette-1:") || plan.css.includes("--bg:"), "css contains palette or tokens");
assert(plan.css.includes("--primary:"), "css contains color pack tokens");
assert(plan.designmd.startsWith("---\n"), "DESIGN.md has yaml front matter");
assert(plan.designmd.includes("## Motion & Micro-interaction"), "DESIGN.md section order per spec");
assert(plan.designmd.includes("## Do's and Don'ts"), "DESIGN.md ends with do/dont");
assert(/motion:\n  hover/.test(plan.designmd), "DESIGN.md motion tokens emitted");
assert(plan.designmd.includes("## Components") && plan.designmd.includes("Lucide"), "DESIGN.md icon mapping");
fs.mkdirSync(path.join(__dirname, "..", "work"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-DESIGN.md"), plan.designmd);
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-plan.md"), plan.md);
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-plan.tokens.json"), plan.tokens);
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-plan.css"), plan.css);
console.log("\nsample plan:", plan.md.length, "chars -> work/sample-plan.md");
console.log(process.exitCode ? "SMOKE FAILED" : "SMOKE PASS");

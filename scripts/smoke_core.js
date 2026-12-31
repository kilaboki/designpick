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

run(path.join(__dirname, "..", "packs", "dimensions.js"));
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
DP.choose("style", "swiss");
assert(DP.getSelected("style").id === "swiss", "dimension registry select applies");
DP.choose("style", "swiss");
DP.choose("style", "glassmorphism");
assert(DP.getSelected("style").id === "glassmorphism", "third selection replaces");

// icon single
DP.choose("icon", "lucide");
assert(DP.getSelected("icon").name === "Lucide", "icon single-select");

// motion single-per-category
const mAll = DP.items("motion");
const hover = mAll.filter(i => i.category === "hover-feedback");
DP.choose("motion", hover[0].id);
DP.choose("motion", hover[2].id);
let msel = DP.getSelected("motion");
assert(Object.keys(msel).length === 1 && msel["hover-feedback"].id === hover[2].id, "same category exclusive");
const scroll = mAll.find(i => i.category === "entrance");
DP.choose("motion", scroll.id);
msel = DP.getSelected("motion");
assert(Object.keys(msel).length === 2, "different categories coexist");

// deselect
DP.choose("style", "glassmorphism");
assert(DP.getSelected("style") === null, "re-click deselects");
DP.choose("style", "glassmorphism");
assert(DP.getSelected("style").id === "glassmorphism", "re-select after deselect");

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
assert(toks.style.id === "glassmorphism", "tokens json correct style");
assert(toks.motion.length === 2, "tokens json motion count");
DP.choose("style", "aurora");
assert(DP.exportPlan().css.includes("--bg:"), "css contains live style tokens");
DP.choose("style", "aurora");
assert(plan.css.includes("--primary:"), "css contains color pack tokens");
assert(plan.designmd.startsWith("---\n"), "DESIGN.md has yaml front matter");
assert(plan.designmd.includes("## Motion & Micro-interaction"), "DESIGN.md section order per spec");
assert(plan.designmd.includes("## Do's and Don'ts"), "DESIGN.md ends with do/dont");
assert(/^# 前端设计方案 · \d{4}-\d{2}-\d{2} \d{2}:\d{2}/m.test(plan.designmd), "H1 title carries export timestamp");
assert(plan.designmd.includes("<details><summary>") && plan.designmd.includes("design-tokens.json"), "tokens embedded as details block");
assert(plan.designmd.includes("ui-styles` skill"), "style source pointer present");
assert(plan.designmd.includes("upstream: https://github.com/buracules/ui-styles"), "upstream repo in pointer");
assert(plan.designmd.includes("### 弹层与展开") || plan.designmd.includes("### Overlay"), "empty motion category rendered from taxonomy");
assert(/motion:\n  hover/.test(plan.designmd), "DESIGN.md motion tokens emitted");
assert(plan.designmd.includes("## Components") && plan.designmd.includes("Lucide"), "DESIGN.md icon mapping");
// taxonomy-remap residue: stale bucket keys must collapse to one pick per current category
store[DP.LS_KEY] = JSON.stringify({ motion: { "Hover Micro-interaction": "m-hover-lift", "Loading / Skeleton": "m-skeleton-shimmer", loading: "m-dots-bounce" } });
DP.reload();
const rs = DP.getSelected("motion");
assert(Object.keys(rs).length === 2 && rs["loading-async"].id === "m-dots-bounce", "stale keys re-bucketed, last write wins per category");
DP.clear();

// v2: dimension registry + taxonomy + single-file export
assert(DP.dims().length >= 15, "15+ dimensions registered (reserved included)");
const mg = DP.groups().find(x => x.name === "motion");
assert(mg && mg.categories && Object.keys(mg.categories).length === 11, "motion has 11-category taxonomy");
assert(DP.groups().some(x => x.name === "style" && x.select === "single"), "style dimension single from registry");
assert(!DP.groups().some(x => x.name === "layout"), "reserved dims without content stay hidden");
assert(DP.items("style").some(i => i.deep && i.deep.promptKeywords), "live cards carry merged deep material");
assert(DP.items("style").every(i => !i.id.startsWith("d-")), "deep option ids retired from style group");
assert(DP.items("motion").every(i => i.categoryLabel && i.categoryLabel.zh), "motion presets carry bilingual category labels");
fs.mkdirSync(path.join(__dirname, "..", "work"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-DESIGN.md"), plan.designmd);
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-plan.md"), plan.md);
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-plan.tokens.json"), plan.tokens);
fs.writeFileSync(path.join(__dirname, "..", "work", "sample-plan.css"), plan.css);
console.log("\nsample plan:", plan.md.length, "chars -> work/sample-plan.md");
console.log(process.exitCode ? "SMOKE FAILED" : "SMOKE PASS");

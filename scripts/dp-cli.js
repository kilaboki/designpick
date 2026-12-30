// designpick headless CLI — generate a design plan / DESIGN.md without a browser.
// Usage:
//   node scripts/dp-cli.js --list
//   node scripts/dp-cli.js --style <id> --icon <id> --motion <id>,<id> --typography <id> --color <id> [--lang zh|en|auto] -o out/
// Loads dp-core.js + all registered packs under Node with browser stubs (same
// code path as the panel). Run --list to see available ids per group.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const store = {};
const sandbox = {
  window: {},
  document: { createElement: () => ({ style: {}, click() {}, remove() {} }), head: { appendChild() {} }, body: { appendChild() {} } },
  localStorage: { getItem: () => null, setItem: () => {} },
  console, URL: { createObjectURL: () => "", revokeObjectURL() {} }, Blob: function () {}, setTimeout,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const run = f => vm.runInContext(fs.readFileSync(f, "utf8"), sandbox, { filename: f });
run(path.join(ROOT, "assets", "dp-core.js"));
const DP = sandbox.window.DP;
run(path.join(ROOT, "packs", "registry.js"));
sandbox.window.DP_SOURCES.forEach(s => run(path.join(ROOT, s)));

const argv = process.argv.slice(2);
const getOpt = name => { let i = argv.indexOf("--" + name); if (i < 0 && name.length === 1) i = argv.indexOf("-" + name); return i >= 0 ? argv[i + 1] : null; };

if (argv.includes("--list")) {
  for (const g of DP.groups()) {
    console.log(`\n[${g.name}] ${g.label}  (select: ${g.select})`);
    DP.items(g.name).forEach(i => console.log(`  ${i.id}  ${i.name}`));
  }
  process.exit(0);
}

const picks = { style: "style", icon: "icon", typography: "typography", color: "color" };
let n = 0;
for (const [flag, group] of Object.entries(picks)) {
  const v = getOpt(flag);
  if (!v) continue;
  if (!DP.item(group, v)) { console.error(`unknown ${group} id: ${v} (see --list)`); process.exit(1); }
  DP.choose(group, v); n++;
}
const mot = getOpt("motion");
if (mot) mot.split(",").forEach(id => { if (DP.item("motion", id)) { DP.choose("motion", id); n++; } else { console.error("unknown motion id:", id); process.exit(1); } });

if (!n) { console.error("nothing selected — use --style/--icon/--motion/--typography/--color or --list"); process.exit(1); }

const lang = getOpt("lang");
if (lang && lang !== "auto") DP.setLang(lang === "zh" || lang === "en" ? lang : (process.exit("--lang must be zh|en|auto"), "zh"));
const plan = DP.exportPlan();
const out = getOpt("o") || ".";
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "DESIGN.md"), plan.designmd);
if (argv.includes("--full")) { fs.writeFileSync(path.join(out, "design-plan.md"), plan.md); fs.writeFileSync(path.join(out, "design-tokens.json"), plan.tokens); fs.writeFileSync(path.join(out, "design-tokens.css"), plan.css); }
console.log(`wrote DESIGN.md${argv.includes("--full") ? " (+plan/tokens/css)" : ""} -> ${out}`);

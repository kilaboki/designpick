# -*- coding: utf-8 -*-
"""Generate the bare skeleton: dist/designpick-shell/ = engine + UI + docs +
toolchain + example pack ONLY (no bundled content packs). Run:
  E:/Python313/python.exe -I scripts/make_shell.py
"""
import io, os, shutil, json

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "dist", "designpick-shell")

COPY_DIRS = ["assets", "docs", "scripts"]
COPY_FILES = ["index.html", "LICENSE", "README.md", "AGENTS.md", "SKILL.md", ".gitignore"]

REGISTRY = '''/* Pack registry — THE pluggable interface (shell edition: no bundled packs).
 * Create packs under packs/<name>/pack.js and add one line here.
 * Start from packs/example.starter/ — see docs/adding-a-pack.md
 */
window.DP_SOURCES = [
  "packs/example.starter/pack.js", // template pack; replace with your own
];
'''

SHELL_MD = '''# designpick — shell edition

This is the bare skeleton: engine (`assets/dp-core.js`), panel UI, pack
toolchain and one template pack (`packs/example.starter/`). No design content
is bundled — add your own via `packs/registry.js` (one line per pack).

- Guide: `docs/adding-a-pack.md`
- Open `index.html` (double-click, works offline from file://)
- Headless export: `node scripts/dp-cli.js --list`
- The full edition with 107 styles / 17 motion presets / 12 icon sets / 74
  font pairings / 192 palettes: https://github.com/kilaboki/designpick

`scripts/gen_*.py` show how the shipped packs were generated from upstream
open-source data (Iconify collections, style galleries, research CSVs) — use
them as templates for your own data pipelines.
'''

SMOKE_SHELL = '''// Shell smoke: engine wiring with the example pack only.
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const store = {};
const sandbox = { window: {}, document: { createElement: () => ({ style: {}, click() {}, remove() {} }), head: { appendChild() {} }, body: { appendChild() {} } }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = v) }, console, URL: { createObjectURL: () => "", revokeObjectURL() {} }, Blob: function () {}, setTimeout };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const run = f => vm.runInContext(fs.readFileSync(f, "utf8"), sandbox, { filename: f });
run(path.join(ROOT, "assets", "dp-core.js"));
const DP = sandbox.window.DP;
run(path.join(ROOT, "packs", "registry.js"));
sandbox.window.DP_SOURCES.forEach(s => run(path.join(ROOT, s)));
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; } else console.log("ok  :", m); };
assert(DP.groups().length >= 1, "packs registered");
assert(DP.items("style").some(i => i.id === "ex-line"), "example pack loaded");
DP.choose("style", "ex-line");
const plan = DP.exportPlan();
assert(plan.designmd.startsWith("---"), "DESIGN.md front matter");
assert(plan.md.length > 100, "plan markdown generated");
console.log(process.exitCode ? "SHELL SMOKE FAILED" : "SHELL SMOKE PASS");
'''

def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    for d in COPY_DIRS:
        shutil.copytree(os.path.join(ROOT, d), os.path.join(OUT, d))
    for f in COPY_FILES:
        src = os.path.join(ROOT, f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(OUT, f))
    os.makedirs(os.path.join(OUT, "packs"), exist_ok=True)
    shutil.copytree(os.path.join(ROOT, "packs", "example.starter"), os.path.join(OUT, "packs", "example.starter"))
    io.open(os.path.join(OUT, "packs", "registry.js"), "w", encoding="utf-8").write(REGISTRY)
    io.open(os.path.join(OUT, "SHELL.md"), "w", encoding="utf-8").write(SHELL_MD)
    io.open(os.path.join(OUT, "scripts", "smoke_core.js"), "w", encoding="utf-8").write(SMOKE_SHELL)
    n = sum(len(fs) for _, _, fs in os.walk(OUT))
    print(f"shell written -> {OUT} ({n} files)")

if __name__ == "__main__":
    main()

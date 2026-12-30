# designpick

**A visual decision board for design direction — pick a style, motion, icons, type and colors by *looking*, then export a spec-compliant [`DESIGN.md`](https://github.com/google-labs-code/design.md) your coding agent can build from.**

No build step. No dependencies. Double-click `index.html`.

![what you get](docs/hero.svg)

## Why

Handing "make it look good" to an AI agent produces slop. Handing it a design brief you *chose visually* produces your design. designpick ships 400+ curated, researched design options — 107 visual styles (18 of them rendered **live** on the same component set), 17 motion presets (each plays in-panel), 12 icon sets (real SVGs, not names), 74 font pairings, 192 color systems — grouped with **mutually exclusive selection** (one style, one icon set; one tier per motion category). One click exports everything an agent needs.

## Workflow

```
clone → open index.html → click through previews → pick (groups are exclusive)
      → Export → DESIGN.md + design-plan.md + design-tokens.{json,css}
      → drop DESIGN.md into your project → any agent (Claude Code, Codex,
        Cursor, ZCode, Jules…) builds the UI from it
```

The export follows the open **DESIGN.md** format by Google Labs: machine-readable YAML tokens (`colors`, `typography`, `rounded`, `spacing`, `motion`, `components`) + human-readable rationale sections. Self-check it with the official linter:

```bash
npx @google/design.md lint DESIGN.md
```

## What's inside (all pluggable)

| Group | Selection | Content | Source |
|---|---|---|---|
| 视觉风格 Styles | single | 18 live-CSS styles rendered on one component set + 89 deep styles with AI prompt keywords/checklists | [buracules/ui-styles](https://github.com/buracules/ui-styles) (MIT), [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) data |
| 动效预设 Motion | single per category | 17 GSAP presets across 6 categories, each playable in-panel via WAAPI previews | ui-ux-pro-max motion data |
| 图标系列 Icons | single | 12 open-source sets × 14 real inline SVG samples + usage rules + licenses | [@iconify-json](https://github.com/iconify/iconify) collections |
| 字体搭配 Typography | single | 74 heading×body pairings with Google Fonts links | ui-ux-pro-max typography data |
| 配色方案 Colors | single | 192 product-type token palettes (Primary/on-primary/…) | ui-ux-pro-max colors data |

**Add or remove content = edit one line in [`packs/registry.js`](packs/registry.js).** Any open-source design gallery can become a pack — see [docs/adding-a-pack.md](docs/adding-a-pack.md), and the `scripts/gen_*.py` generators that produced the shipped packs from upstream data.

## Languages

The panel ships **two interfaces: English (original) and 中文 (translated)**, switchable from the top bar. The default follows your browser language (`navigator.language` starting with `zh` → Chinese, otherwise English); a manual choice is remembered. Exports follow the panel language — an English panel produces an English `DESIGN.md`/`design-plan.md`, a Chinese panel produces Chinese prose (tokens, font names and prompt keywords stay English in both, since agents execute them). Headless: `node scripts/dp-cli.js --lang zh|en|auto …` (auto = system locale). Content packs may carry a `zh` field per item for translated details; missing fields fall back to the original.

## Using it with your agent

- **You**: pick in the panel, export, put `DESIGN.md` at your project root, say "build the app".
- **The agent, headless**: it can drive the same engine without a browser —
  ```bash
  node scripts/dp-cli.js --list
  node scripts/dp-cli.js --style aurora --icon lucide --motion m-hover-lift -o .
  ```
- **AGENTS.md** in this repo tells any agent what the repo is and how to extend it.

## Repo layout

```
index.html            the panel (file://-safe, classic scripts only)
assets/dp-core.js     registry · exclusive-selection state · localStorage
                      · DESIGN.md / plan / tokens exporters
assets/app.js         UI: group sections, search, 5 preview renderers, compose view
packs/registry.js     ← THE pluggable interface (one line per pack)
packs/*/pack.js       content: styles · motion · icons · type · colors
scripts/              pack generators + headless CLI + smoke tests
docs/                 adding-a-pack guide · DESIGN.md format notes
work/                 build scratch (not committed)
```

## Three ways to consume it

1. **Full edition** (this repo): 107 styles + 17 motion presets + 12 icon sets + 74 font pairings + 192 palettes, ready to browse and export.
2. **Shell edition** (bare skeleton, no bundled content): `python scripts/make_shell.py` → `dist/designpick-shell/` — engine, panel, toolchain and the template pack only. Start here when you want to build your own content library from your team's design system or any open-source galleries.
3. **As an agent skill**: [`SKILL.md`](SKILL.md) teaches any coding agent (Claude Code, Codex, Cursor, ZCode…) to open the panel with you, run the headless CLI for you, add packs for you, and implement from the exported `DESIGN.md`.

## Agent-friendliness is a first-class feature

Everything is designed to be read and operated by coding agents: packs are plain JS data with a documented schema, selection + export run headless under Node, output targets an open spec with an official linter, and the panel itself has zero toolchain to reason about. See [AGENTS.md](AGENTS.md).

## Credits & licenses

- [google-labs-code/design.md](https://github.com/google-labs-code/design.md) (Apache-2.0) — the export format.
- [buracules/ui-styles](https://github.com/buracules/ui-styles) (MIT) — 18 live styles & demo component.
- Front-end-Design-Styles (MIT) — 50 style detail cards.
- [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — styles/motion/typography/colors datasets.
- Icon bodies via [@iconify-json](https://github.com/iconify/iconify) — each icon set keeps its upstream license (listed per item in the panel).
- This repo: MIT.

## 中文速览

一个**零构建、零依赖**的设计方案挑选面板：107 种视觉风格（18 种同组件实时渲染）、17 条可实拍播放的动效预设、12 套带真实 SVG 样例的图标系列、74 组字体搭配、192 套配色，分组互斥勾选，一键导出符合 Google Labs [DESIGN.md](https://github.com/google-labs-code/design.md) 开放规范的完整设计方案——以后做前端，把这个方案直接交给任何 AI 编码智能体即可。内容全部打包成可插拔的 pack，加一行注册即可引入任何开源设计资源（详见 `docs/adding-a-pack.md`）。

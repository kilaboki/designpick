---
name: designpick
description: Use when a frontend task needs a concrete visual design direction (style, motion, icons, typography, colors) or a DESIGN.md for a coding agent — pick options in the designpick panel or generate one headless via node scripts/dp-cli.js.
---

# designpick — design-direction picker for coding agents

This repository IS the skill. It is a zero-build, zero-dependency static panel
(`index.html`, works from `file://`) plus a headless CLI that produces
[DESIGN.md](https://github.com/google-labs-code/design.md)-format design plans.

## When the user asks you to…

**"帮我选个设计风格 / 出一份设计方案 / 生成 DESIGN.md"**

1. Prefer the panel when the user wants to look and click: tell them to open
   `index.html` (double-click works). Dimensions are exclusive per the registry
   in `packs/dimensions.js` (style single, motion one-per-category, icons
   single, color optional-override, components multi); Export writes one
   `DESIGN.md` — YAML tokens + per-decision **source pointers** (skill name,
   local path, upstream repo) + embedded machine-readable tokens.
2. Go headless when the user asks YOU to produce it directly:
   ```bash
   node scripts/dp-cli.js --list
   node scripts/dp-cli.js --style glassmorphism --icon lucide \
        --motion m-hover-lift,m-reveal-fade --lang zh -o .
   npx @google/design.md lint DESIGN.md
   ```
   `--lang zh|en|auto` picks prose language (auto = system locale); `--full`
   additionally writes design-plan.md / design-tokens.{json,css}.
3. **Honor the source pointers**: implement by loading/reusing the pointed
   skill assets (local dir or upstream repo) — do not reinvent styles the
   plan already points at. Fall back to tokens + notes only when an asset is
   unavailable. Follow the Do's and Don'ts section (self-hosted icons/fonts,
   transform/opacity-only motion, reduced-motion support, contrast ≥ 4.5:1).

## When asked to add/remove design content

Content lives in pluggable packs: `packs/registry.js` (`DP_SOURCES`) is the
single mount point. Schema + how to turn any open-source design gallery into a
pack: `docs/adding-a-pack.md`. Translated `zh` fields are injected via
`scripts/merge_i18n.py` (extract with `scripts/extract_i18n.py`).

## When asked for the bare skeleton (no bundled content)

```bash
python scripts/make_shell.py        # → dist/designpick-shell/ (engine + UI +
                                    #   example pack only, no content packs)
```

## Verify after touching engine or packs

```bash
node scripts/smoke_core.js          # selection/exclusivity/export assertions
```

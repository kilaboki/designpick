/* designpick core — pack registry, selection state, export engine.
 * Zero dependencies. Works from file:// and from any static server.
 * UI layer talks to this API only:
 *   DP.registerPack(meta, items)          packs self-register on script exec
 *   DP.load(SOURCES, done)                injects pack.js files (file:// safe)
 *   DP.groups() / DP.items(g) / DP.item(g,id)
 *   DP.getSelected(g)                     single -> item|null; single-per-category -> {cat:item}
 *   DP.choose(g, itemId)                  toggles respecting select mode; fires listeners
 *   DP.clear() / DP.hasSelection()
 *   DP.subscribe(fn)                      change listener
 *   DP.exportPlan() -> {md, tokens, css}  the AI-consumable design plan
 *   DP.download(filename, text, mime)
 */
(function () {
  const packs = new Map();     // groupId -> [{meta, items}] (multiple packs may share a group)
  const order = [];            // group insertion order
  const listeners = new Set();
  const LS_KEY = "designpick.selection.v1";
  let sel = {};                // group -> itemId | {category:itemId}

  function registerPack(meta, items) {
    if (!meta || !meta.group || !Array.isArray(items)) {
      console.error("[designpick] bad pack", meta);
      return;
    }
    if (!packs.has(meta.group)) { packs.set(meta.group, []); order.push(meta.group); }
    items.forEach(it => { it._pack = meta.id; it._group = meta.group; });
    packs.get(meta.group).push({ meta, items });
  }

  function load(sources, done) {
    let pending = sources.length;
    if (!pending) return done && done();
    sources.forEach(src => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => { if (--pending === 0 && done) done(); };
      s.onerror = () => { console.error("[designpick] pack failed:", src); if (--pending === 0 && done) done(); };
      document.head.appendChild(s);
    });
  }

  const groups = () => order.map(g => {
    const ps = packs.get(g);
    return {
      name: g,
      label: ps[0].meta.groupLabel || g,
      select: ps[0].meta.select || "single",
      description: ps[0].meta.description || "",
      packs: ps.map(p => p.meta),
    };
  });

  const items = g => (packs.get(g) || []).flatMap(p => p.items);
  const item = (g, id) => items(g).find(i => i.id === id) || null;

  function defaultsFromState() { try { sel = JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) { sel = {}; } }
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(sel)); } catch (e) { /* private mode */ } }
  function fire() { persist(); listeners.forEach(fn => fn()); }
  const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };

  function getSelected(g) {
    const mode = (packs.get(g) && packs.get(g)[0].meta.select) || "single";
    const v = sel[g];
    if (mode !== "single-per-category") {
      return v ? item(g, v) : null;
    }
    const out = {};
    if (v && typeof v === "object") Object.keys(v).forEach(c => { const it = item(g, v[c]); if (it) out[c] = it; });
    return out;
  }

  function choose(g, itemId) {
    const mode = (packs.get(g) && packs.get(g)[0].meta.select) || "single";
    const it = item(g, itemId);
    if (!it) return;
    if (mode === "single") {
      sel[g] = sel[g] === itemId ? null : itemId;
      if (!sel[g]) delete sel[g];
    } else if (mode === "single-per-category") {
      const cat = it.category || "default";
      const cur = sel[g] || (sel[g] = {});
      cur[cat] = cur[cat] === itemId ? null : itemId;
      if (!cur[cat]) delete cur[cat];
      if (!Object.keys(cur).length) delete sel[g];
    } else { // multi
      const set = new Set(sel[g] || []);
      set.has(itemId) ? set.delete(itemId) : set.add(itemId);
      if (set.size) sel[g] = [...set]; else delete sel[g];
    }
    fire();
  }

  function clear() { sel = {}; fire(); }
  const hasSelection = () => Object.keys(sel).length > 0;

  /* ---------- export ---------- */
  const esc = s => String(s == null ? "" : s).trim();
  // zh-first field access: item.zh may hold Chinese overrides for human-readable fields
  const z = (it, f) => (it && it.zh && it.zh[f] != null && it.zh[f] !== "") ? it.zh[f] : (it ? it[f] : "");
  const zlist = (it, f) => {
    const v = z(it, f);
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") return Object.keys(v).sort((a, b) => +a - +b).map(k => v[k]);
    return v ? [v] : [];
  };

  function summaryLine() {
    const parts = [];
    const st = getSelected("style"); if (st) parts.push(`视觉风格用「${z(st,"name")}」`);
    const mo = Object.values(getSelected("motion"));
    if (mo.length) parts.push(`动效整体走 ${mo.map(m => m.tier).join("/")} 档`);
    const ic = getSelected("icon"); if (ic) parts.push(`图标统一用 ${ic.name}`);
    const ty = getSelected("typography"); if (ty) parts.push(`字体用 ${ty.headingFont} + ${ty.bodyFont}`);
    const co = getSelected("color"); if (co) parts.push(`配色以「${z(co,"name")}」方案为准`);
    return parts.join("；") + "。";
  }

  function buildMD() {
    const L = [];
    const d = new Date().toISOString().slice(0, 10);
    L.push(`# 前端设计方案 / Design Plan`);
    L.push(``);
    L.push(`> 由 designpick 面板导出于 ${d}。这是给 AI 编码智能体（Claude Code / Codex / Cursor / ZCode 等）的设计实施契约：实现界面时必须遵循以下风格、动效、图标、字体与配色决策。`);
    L.push(``);
    L.push(`## 0. 一句话摘要`);
    L.push(``);
    L.push(esc(summaryLine()));
    L.push(``);

    const st = getSelected("style");
    if (st) {
      L.push(`## 1. 视觉风格：${z(st,"name")}`);
      L.push(``);
      if (z(st,"tagline")) L.push(`**定调：** ${z(st,"tagline")}`);
      if (st.description) L.push(`\n${st.description}`);
      if (st.era) L.push(`\n- 年代/源流：${st.era}`);
      if (st.complexity) L.push(`- 复杂度：${st.complexity}`);
      if (z(st,"keywords")) L.push(`- 关键词：${z(st,"keywords")}`);
      if (st.primaryColors) L.push(`- 主色：${st.primaryColors}`);
      if (st.secondaryColors) L.push(`- 辅助色：${st.secondaryColors}`);
      if (z(st,"effects")) L.push(`- 效果与动效基调：${z(st,"effects")}`);
      if (z(st,"bestFor")) L.push(`- 适用：${z(st,"bestFor")}`);
      if (z(st,"avoid")) L.push(`- 不适用/回避：${z(st,"avoid")}`);
      if ((st.use || []).length) L.push(`- 适用：\n${st.use.map(x => `  - ${x}`).join("\n")}`);
      if ((st.avoid || []).length && Array.isArray(st.avoid)) L.push(`- 注意：\n${st.avoid.map(x => `  - ${x}`).join("\n")}`);
      if ((st.features || []).length) {
        L.push(`\n**风格特征：**`);
        st.features.forEach(f => L.push(`- ${f.t}：${f.d}`));
      }
      if ((st.palette || []).length) L.push(`\n**色板：** ${st.palette.map(p => `\`${p.hex}\`${p.label ? `(${p.label})` : ""}`).join(" ")}`);
      if (st.promptKeywords) L.push(`\n**AI prompt 关键词（可直接用于生图/文案上下文）：**\n\n> ${st.promptKeywords}`);
      if (st.cssKeywords) L.push(`\n**CSS/技术要点：** ${st.cssKeywords}`);
      if (st.checklist) L.push(`\n**实现清单：** ${st.checklist}`);
      if (st.recipe) L.push(`\n**关键 CSS 配方：**\n\n\`\`\`css\n${st.recipe}\n\`\`\``);
      if (Object.keys(st.tokens || {}).length) {
        L.push(`\n**设计变量（CSS custom properties）：**\n\n\`\`\`css\n:root {\n${Object.entries(st.tokens).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}\n\`\`\``);
      }
      if (st.lightMode) L.push(`\n- 明暗模式：light ${st.lightMode} / dark ${st.darkMode || ""} / 移动端 ${st.mobile || ""} / 无障碍 ${st.accessibility || ""}`);
      if ((st.fonts || []).length) L.push(`- 风格原生字体（可选）：${st.fonts.join(", ")}（正式项目以字体搭配章节为准）`);
      L.push(``);
    }

    const motion = getSelected("motion");
    const mitems = Object.values(motion);
    if (mitems.length) {
      L.push(`## 2. 动效规范（${mitems.length} 类）`);
      L.push(``);
      mitems.forEach(m => {
        L.push(`### ${z(m,"category")} — ${m.tier} 档`);
        L.push(``);
        L.push(`- 触发：${z(m,"trigger")} ｜ 时长：${m.duration} ｜ 缓动：${m.easing}${m.cubic ? `（${m.cubic}）` : ""}`);
        L.push(`- 要点：${z(m,"do")}`);
        L.push(`- 禁忌：${z(m,"dont")}`);
        L.push(`- 性能注记：${z(m,"perf")}`);
        if (m.gsap) L.push(`\n\`\`\`js\n${m.gsap}\n\`\`\``);
        if (m.framework) L.push(`\n框架注意：${m.framework}`);
        L.push(``);
      });
      L.push(`全局硬规则：只动画 transform/opacity（禁 width/height/margin 动画）；所有动效尊重 \`prefers-reduced-motion\`；弹层/过渡 0.2~0.3s。\n`);
    }

    const ic = getSelected("icon");
    if (ic) {
      L.push(`## 3. 图标系列：${ic.name}`);
      L.push(``);
      L.push(`- 风格：${ic.style} ｜ 数量：${ic.count} ｜ 许可：${ic.license}`);
      L.push(`- 安装：${ic.install} ｜ 画廊：<${ic.gallery}>`);
      L.push(`- 定位：${ic.blurb}`);
      L.push(`\n**使用规则：**\n${ic.rules.map(r => `- ${r}`).join("\n")}`);
      L.push(`\n**代表图标映射（语义 → ${ic.name} 图标名）：**\n`);
      L.push(`| 语义 | 图标 |`);
      L.push(`|---|---|`);
      ic.samples.forEach(s => L.push(`| ${s.label} | \`${s.icon}\` |`));
      L.push(`\n图标纪律：SVG 本地托管（禁依赖 CDN，断网/国内会退化成方框）；禁 emoji 当图标；图标按钮必须有可访问名称（aria-label 或 tooltip）；全站只用这一套图标系。\n`);
    }

    const ty = getSelected("typography");
    if (ty) {
      L.push(`## 4. 字体搭配：${z(ty,"name")}`);
      L.push(``);
      L.push(`- 标题：${ty.headingFont} ｜ 正文：${ty.bodyFont} ｜ 类别：${z(ty,"category")}`);
      L.push(`- 气质：${z(ty,"mood")} ｜ 适用：${z(ty,"bestFor")}`);
      if (z(ty,"notes")) L.push(`- 注记：${z(ty,"notes")}`);
      if (ty.gfonts) L.push(`\n**Google Fonts：** ${ty.gfonts}（生产环境建议本地托管 woff2）`);
      if (ty.cssImport) L.push(`\n\`\`\`css\n${ty.cssImport}\n\`\`\``);
      if (ty.tailwind) L.push(`\n**Tailwind 配置：**\n\n\`\`\`\n${ty.tailwind}\n\`\`\``);
      L.push(``);
    }

    const co = getSelected("color");
    if (co) {
      L.push(`## 5. 配色方案：${z(co,"name")}`);
      L.push(``);
      L.push(`| token | 值 |`);
      L.push(`|---|---|`);
      Object.entries(co.tokens).forEach(([k, v]) => L.push(`| ${k} | \`${v}\` |`));
      if (co.notes) L.push(`\n> ${co.notes}`);
      L.push(``);
    }

    L.push(`## 6. 工程验收底线（不论上面选了什么都必须满足）`);
    L.push(``);
    L.push(`1. 图标/字体本地托管，禁止运行时依赖境外 CDN；`);
    L.push(`2. 动效只用 transform/opacity，支持 \`prefers-reduced-motion\`；`);
    L.push(`3. 文本对比度 ≥ 4.5:1，可点击元素有可见 focus 态；`);
    L.push(`4. 风格一致性优先于图标数量：宁可少图标，也不混用两套图标系；`);
    L.push(`5. 用兜底默认值掩盖配置缺失是缺陷（错误要暴露，不要静默降级）。`);
    L.push(``);
    L.push(`---`);
    L.push(`导出器：designpick（本文件的机读版见 tokens.json）`);
    return L.join("\n");
  }

  function buildTokens() {
    const t = { generated: new Date().toISOString(), style: null, motion: [], icon: null, typography: null, color: null };
    const st = getSelected("style");
    if (st) t.style = { id: st.id, name: st.name, source: st._pack, tagline: st.tagline || "", tokens: st.tokens || {}, promptKeywords: st.promptKeywords || "", cssKeywords: st.cssKeywords || "", checklist: st.checklist || "", recipe: st.recipe || "" };
    Object.values(getSelected("motion")).forEach(m => t.motion.push({ id: m.id, category: m.category, tier: m.tier, trigger: m.trigger, duration: m.duration, easing: m.easing, cubic: m.cubic, gsap: m.gsap }));
    const ic = getSelected("icon");
    if (ic) t.icon = { id: ic.id, name: ic.name, license: ic.license, install: ic.install, rules: ic.rules };
    const ty = getSelected("typography");
    if (ty) t.typography = { id: ty.id, name: ty.name, heading: ty.headingFont, body: ty.bodyFont, gfonts: ty.gfonts, cssImport: ty.cssImport };
    const co = getSelected("color");
    if (co) t.color = { id: co.id, name: co.name, tokens: co.tokens };
    return t;
  }

  function buildCSS() {
    const out = [];
    const st = getSelected("style");
    if (st && Object.keys(st.tokens || {}).length) {
      out.push(`/* style: ${st.name} */\n:root {`);
      Object.entries(st.tokens).forEach(([k, v]) => out.push(`  ${k}: ${v};`));
      out.push(`}`);
    }
    if (st && !Object.keys(st.tokens || {}).length && (st.palette || []).length) {
      out.push(`/* palette: ${st.name} */\n:root {`);
      st.palette.forEach((p, i) => out.push(`  --palette-${i + 1}: ${p.hex};${p.label ? ` /* ${p.label} */` : ""}`));
      out.push(`}`);
    }
    if (st && st.recipe) out.push(`/* recipe highlights: ${st.name} */\n${st.recipe}`);
    const co = getSelected("color");
    if (co) {
      out.push(`/* palette: ${co.name} */\n:root {`);
      Object.entries(co.tokens).forEach(([k, v]) => out.push(`  --${k.toLowerCase().replace(/\s+/g, "-")}: ${v};`));
      out.push(`}`);
    }
    const ty = getSelected("typography");
    if (ty && ty.cssImport) out.push(`/* fonts: ${ty.name} */\n${ty.cssImport}`);
    return out.join("\n\n");
  }

  /* ---------- DESIGN.md (google-labs-code/design.md format, spec v0.5) ---------- */
  const kebab = s => String(s || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-+|-+$/g, "") || "x";
  const yq = v => {
    const s = String(v);
    return /^["'#\[{}\|>&*!%@`]/.test(s.trim()) || /[:#]\s|\s#/.test(s) || s !== s.trim() ? JSON.stringify(s) : s;
  };

  function yamlFrontmatter() {
    const st = getSelected("style"), co = getSelected("color"), ty = getSelected("typography");
    const mItems = Object.values(getSelected("motion"));
    const ic = getSelected("icon");
    const L = ["---"];
    L.push(`name: ${yq(st ? z(st,"name") : "DesignPick Plan")}`);
    if (st && (z(st,"tagline") || z(st,"description"))) L.push(`description: ${yq((z(st,"tagline") || "") + (z(st,"description") ? " " + z(st,"description") : ""))}`);
    // colors: from color pack tokens (semantic) else style tokens palette-ish
    const colors = {};
    if (co) Object.entries(co.tokens).forEach(([k, v]) => { colors[kebab(k)] = v; });
    else if (st && st.tokens) {
      const map = { "--bg": "background", "--fg": "foreground", "--surface": "surface", "--accent": "accent", "--muted": "muted", "--border": "outline", "--ok": "success", "--warn": "warning", "--err": "danger" };
      Object.entries(map).forEach(([tk, cn]) => { if (st.tokens[tk]) colors[cn] = String(st.tokens[tk]).split(" ")[0]; });
      if (st.primaryColors && typeof st.primaryColors === "string") {
        const hx = st.primaryColors.match(/#[0-9a-fA-F]{3,8}/g);
        if (hx) { colors["primary"] = hx[0]; if (hx[1]) colors["secondary"] = hx[1]; }
      }
      if (!colors.primary && colors.accent) colors.primary = colors.accent;
      if (!colors.primary && (st.palette || []).length) colors.primary = st.palette[0].hex;
    }
    if (Object.keys(colors).length) { L.push("colors:"); Object.entries(colors).forEach(([k, v]) => L.push(`  ${k}: ${yq(v)}`)); }
    // typography
    const heads = st && st.fonts && st.fonts.length ? st.fonts : [];
    if (ty || heads.length) {
      L.push("typography:");
      const hf = ty ? ty.headingFont : heads[0], bf = ty ? ty.bodyFont : heads[0];
      if (hf) L.push(`  h1:\n    fontFamily: ${yq(hf)}\n    fontSize: 2.5rem`);
      if (hf) L.push(`  h2:\n    fontFamily: ${yq(hf)}\n    fontSize: 1.75rem`);
      if (bf) L.push(`  body-md:\n    fontFamily: ${yq(bf)}\n    fontSize: 1rem`);
      L.push(`  label-caps:\n    fontFamily: ${yq(bf || "system-ui")}\n    fontSize: 0.75rem`);
    }
    // rounded / spacing from style tokens if present
    const r = st && st.tokens && st.tokens["--radius"];
    if (r && /px/.test(String(r))) L.push(`rounded:\n  sm: 4px\n  md: ${String(r).split(" ")[0]}\n  lg: ${String(r).split(" ")[0]}`);
    // motion tokens
    if (mItems.length) {
      L.push("motion:");
      mItems.forEach(m => {
        L.push(`  ${kebab(m.category)}:`);
        if (m.durationMs) L.push(`    duration: ${m.durationMs}ms`);
        L.push(`    timingFunction: ${m.cubic || "ease-out"}`);
      });
    }
    L.push("---");
    return L.join("\n");
  }

  function buildDesignMD() {
    const st = getSelected("style"), co = getSelected("color"), ty = getSelected("typography"), ic = getSelected("icon");
    const mItems = Object.values(getSelected("motion"));
    const r = st && st.tokens && st.tokens["--radius"];
    const P = [];
    P.push(yamlFrontmatter());
    P.push("\n## Overview\n");
    if (st) {
      if (z(st,"tagline")) P.push(z(st,"tagline") + "\n");
      if (z(st,"description")) P.push(z(st,"description") + "\n");
      if (z(st,"keywords")) P.push(`风格关键词：${z(st,"keywords")}\n`);
      if (st.promptKeywords) P.push(`> Prompt keywords（供生图/文案复用，保持英文）: ${st.promptKeywords}\n`);
      if (z(st,"bestFor")) P.push(`适用场景：${z(st,"bestFor")}\n`);
      if (z(st,"era")) P.push(`年代/源流：${z(st,"era")}\n`);
    } else P.push("未选择风格——仅应用下方 tokens。\n");
    P.push("\n## Colors\n");
    if (co) { P.push(`${z(co,"name")}。${z(co,"notes") || ""}\n`); P.push("全部语义色值已声明在 front matter 的 `colors` 组；引用 token，不要硬编码 hex。\n"); }
    else if (st && (st.primaryColors || (st.palette || []).length)) P.push(`Primary: ${st.primaryColors || st.palette.map(p => p.hex + (p.label ? " " + p.label : "")).join(", ")}.\n`);
    else P.push("颜色沿用所选风格的默认值。\n");
    P.push("\n## Typography\n");
    if (ty) P.push(`搭配「${z(ty,"name")}」（${z(ty,"category")}）：标题字体 **${ty.headingFont}**，正文字体 **${ty.bodyFont}**。\n气质：${z(ty,"mood")}。\nGoogle Fonts: ${ty.gfonts} —— 生产环境请本地托管 woff2（禁止运行时依赖 CDN）。\n`);
    else P.push("使用 front matter 的 typography 组；全站最多一套标题字体 + 一套正文字体。\n");
    P.push("\n## Layout\n");
    P.push(st && st.cssKeywords ? `布局与密度要点：${st.cssKeywords}\n` : "工具类产品用高密度网格，营销页留白充分；只用一套间距刻度。\n");
    P.push("\n## Elevation & Depth\n");
    P.push(st && z(st,"tagline") ? `${z(st,"tagline")}\n（阴影/模糊/层级严格跟随上述风格；不得混用两套高度体系）\n` : "单一 elevation 阶梯；仅在深度表达层级处使用阴影。\n");
    P.push("\n## Shapes\n");
    P.push(r && /px/.test(String(r)) ? `圆角跟随风格 token（sm 4px / md ${String(r).split(" ")[0]}）；同一视图内禁混圆角与直角。\n` : "全站只用一套圆角刻度。\n");
    P.push("\n## Motion & Micro-interaction\n");
    if (mItems.length) {
      P.push("所有动画只允许 transform/opacity（禁 width/height/margin 动画）。必须尊重 `prefers-reduced-motion`：跳过非必要动效并直接渲染终态。弹层与路由转场控制在 0.2–0.6s。\n");
      mItems.forEach(m => {
        P.push(`\n### ${z(m,"category")}（${m.tier} 档）\n`);
        P.push(`- 触发：${z(m,"trigger")} ｜ 时长：${m.duration} ｜ 缓动：${m.easing}（${m.cubic}）`);
        P.push(`- Do：${z(m,"do")}`);
        P.push(`- Don't：${z(m,"dont")}`);
        P.push(`- 性能：${z(m,"perf")}\n`);
        if (m.gsap) P.push("```js\n" + m.gsap + "\n```");
      });
    } else P.push("默认刻度：悬停反馈 150–250ms，入场显现 300–500ms，路由转场 200–600ms，缓动统一 ease-out 系。\n");
    P.push("\n## Components\n");
    if (ic) {
      P.push(`图标体系：**${ic.name}**（${ic.style}，${ic.count}）。${ic.blurb}\n安装：${ic.install} ｜ 画廊：${ic.gallery} ｜ 许可：${ic.license}\n`);
      P.push(`\n语义映射（装饰性图标 aria-hidden；无可见文字的语义图标须给文本替代；可交互图标按钮须有可访问名称）：\n`);
      P.push(`\n| 场景 | 图标 (${ic.name}) |\n|---|---|`);
      ic.samples.forEach(s => P.push(`| ${s.label} | \`${s.icon}\` |`));
      P.push("\n规则：" + ic.rules.join(" / ") + "。图标必须本地托管 SVG，禁运行时 CDN。\n");
    } else P.push("全站只用一套图标系；纯图标按钮必须有可访问名称。\n");
    if (st && st.recipe) P.push(`\n关键表面 CSS 配方：\n\n\`\`\`css\n${st.recipe}\n\`\`\`\n`);
    P.push("\n## Do's and Don'ts\n");
    const dos = [], donts = [];
    if (st) {
      if (z(st,"bestFor")) dos.push(`适用：${z(st,"bestFor")}`);
      if (st.avoid && (Array.isArray(st.avoid) ? st.avoid.length : true)) zlist(st,"avoid").forEach(a => donts.push(String(a)));
      zlist(st,"use").forEach(u => dos.push(u));
    }
    dos.push("全产品只保留一种风格、一套图标、一个圆角/高度体系。");
    dos.push("所有设计值以 front matter token 暴露；组件内禁魔数。");
    donts.push("禁 emoji 当图标；禁混用图标系。");
    donts.push("禁动画布局属性（width/height/margin）；禁无 reduced-motion 回退的动效。");
    donts.push("禁用掩盖配置缺失的静默兜底；错误要如实暴露。");
    P.push(dos.map(d => `- ✅ ${d}`).join("\n") + "\n" + donts.map(d => `- ❌ ${d}`).join("\n") + "\n");
    return P.join("\n");
  }

  function exportPlan() { return { md: buildMD(), designmd: buildDesignMD(), tokens: JSON.stringify(buildTokens(), null, 2), css: buildCSS() }; }

  function download(filename, text, mime) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: mime || "text/plain;charset=utf-8" }));
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  defaultsFromState();
  window.DP = { registerPack, load, groups, items, item, getSelected, choose, clear, hasSelection, subscribe, exportPlan, download, LS_KEY };
  if (typeof globalThis !== "undefined") globalThis.DP = window.DP; // node/test contexts
})();

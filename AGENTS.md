# AGENTS.md — designpick（给 AI 编码智能体的仓库自述）

你是被叫来看这个仓库的编码智能体（Claude Code / Codex / Cursor / ZCode / Jules / DSH…）。30 秒理解：

**这是什么**：一个零构建、零依赖、无后端的静态前端"设计方案选择面板"。人类用它可视化挑选 风格/动效/图标/字体/配色（组内互斥），导出符合 [DESIGN.md 开放格式](https://github.com/google-labs-code/design.md)（google-labs-code，Apache-2.0）的设计契约。你（agent）拿到导出的 `DESIGN.md` 后，应当按它的 YAML tokens 与章节 prose 实现界面。

**三种常见任务的做法**：

1. **使用/验证导出**（不需要浏览器）：
   ```bash
   node scripts/dp-cli.js --list                          # 所有可选项 id
   node scripts/dp-cli.js --style aurora --icon lucide \
        --motion m-hover-lift,m-reveal-fade --color c-1 --lang zh -o out/
   npx @google/design.md lint out/DESIGN.md               # 官方校验器
   ```
   `--lang zh|en|auto`（默认 auto=系统 locale）决定导出散文语言；面板顶栏有同款切换器，默认跟随浏览器语言。
   核心引擎 `assets/dp-core.js` 在 Node 的 vm + 浏览器桩下运行，与浏览器里是同一份代码——不要维护第二套导出逻辑。

2. **增删设计内容**（最常见）：一切内容都在 `packs/<id>/pack.js`，注册表是 `packs/registry.js` 的 `DP_SOURCES` 数组——加/删/注释一行即插拔。pack 的数据 schema（group 互斥语义、5 种 preview 类型、item 字段）见 `docs/adding-a-pack.md`；最小模板 `packs/example.starter/pack.js`。把某个开源设计项目变成 pack 的方法也在该文档（图标走 `@iconify-json/<collection>`，风格 CSS 需按 `scripts/gen_styles.py` 的 scope_css 加 `.dpdemo[data-style]` 前缀）。
   - 同一 `group` 名的所有 pack 共享互斥（风格三个 pack 同属 `group:"style"`，只能选一个）。
   - 数据文件是 AUTO-GENERATED（头部有注明）：改内容改 `scripts/gen_*.py` 重跑，或手工新增独立 pack，别手改生成物。

3. **改面板 UI**：只动 `index.html` / `assets/app.js` / `assets/panel.css`。硬约束（违反即回归）：
   - 必须保持 **file:// 双击可用**：只用 classic `<script>`、禁止 `type=module`/`import`/`fetch` 本地文件（CORS）；
   - 零外部依赖、零 CDN（含字体）；
   - 预览渲染器按 `item.preview.type` 分派（live-css / motion / swatch / swatch-row / font-sample / 图标 samples 内联 SVG），新 preview 类型要在 `assets/app.js` 的 RENDERERS 注册；
   - 动效只用 transform/opacity 且尊重 `prefers-reduced-motion`。

**跑测试**：`node scripts/smoke_core.js`（引擎 21+ 断言，产物落 `work/`）。改动 `dp-core.js` 或 packs 后必须跑；有浏览器时人工过一遍 index.html 的互斥与导出。

**目录地图**：`assets/` 引擎与 UI · `packs/` 内容插件 · `scripts/` 生成器/CLI/测试 · `docs/` 扩展指南 · `work/` 构建草稿(gitignored)。

**领域背景**：面板里的每个 item 都带来源 attribution 与许可证；导出 DESIGN.md 时图标规则、字体自托管、对比度等工程底线会强制写入 Do's and Don'ts——这是刻意的，别删。

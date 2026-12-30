# 添加/移除内容包（Adding a content pack）

designpick 的一切内容都是 **pack**。面板代码不认识任何具体风格/图标/动效——它只认 `DP.registerPack(meta, items)`。

## 插拔一个 pack = 改一行

`packs/registry.js` 里的 `DP_SOURCES` 数组就是注册表：

```js
window.DP_SOURCES = [
  "packs/styles.ui-styles/pack.js",
  "packs/motion.gsap17/pack.js",
  // 加一行 = 挂载；删一行 = 卸载；注释掉 = 暂时禁用
];
```

新建一个 pack：复制 `packs/example.starter/`，改内容，把路径加进 registry。完毕。

## pack 结构

```js
DP.registerPack(
  {
    id: "icons.my-icons",          // 全局唯一，惯例 <维度>.<来源>
    group: "icon",                 // ★ 维度 id（见 packs/dimensions.js，15 个预置；写新 id 自动兜底成新维度）
    groupLabel: "图标系列",          // 仅当维度未在注册表登记时使用
    select: "single",              // single | single-per-category | multi | override（注册表已登记时以注册表为准）
    description: "…",              // 维度说明，显示在组头
    attribution: "…",              // 数据来源与许可证（务必写）
    source: {                      // ★ 导出源指针（DESIGN.md 每条决策都会带上）
      skill: "my-icons",           //    skill/项目名
      repo: "https://github.com/…",//    上游仓库
      path: "icons/<id>/",         //    包内定位（<id> 会被替换成所选条目 id）
      license: "MIT",
      agentNote: "直接复用该目录 SVG，不要重画图标"   // 给接收 agent 的执行指令
    },
    version: "1",
  },
  [ /* items */ ]
);
```

### 层级与互斥（设计律）

**互斥单位决定层级**：维度 tab →（仅 `single-per-category` 有）类别块 → skill 来源块 → 卡片。`single`/`multi`/`override` 维度没有类别层，直接 skill 块。类别块标题取 `item.category`（`single-per-category` 维度必填；motion 的 11 类注册在 `packs/dimensions.js`，新类别先登记再使用，双语标签）。

### 互斥语义

| select | 行为 | 用例 |
|---|---|---|
| `single` | 组内全局单选（**跨 pack 也互斥**） | 风格：18+50+89 个候选共用 `group:"style"`，只能选一种 |
| `single-per-category` | 按 `item.category` 分桶，桶内互斥、跨桶共存 | 动效：hover 类选一档、滚动类选一档 |
| `multi` | 任意多选 | 自定义补充类内容 |

### item 字段

公共字段：`id`（组内唯一）、`name`、`tagline`、`description`、`keywords`、`bestFor`、`avoid`，以及决定卡片怎么渲染的 `preview`。其余字段按你的内容自由增补——详情弹层与导出会尽力展示它们（导出引擎读取的已知字段见 `assets/dp-core.js` 的 `buildDesignMD`/`buildMD`）。

### preview 类型

```js
preview: { type: "live-css", css }      // css 必须作用域化：选择器前缀 .dpdemo[data-style="<item.id>"]，:root 写成该选择器
preview: { type: "motion", kind, spec } // kind ∈ card-lift|card-tilt|reveal|scrub-reveal|pop-grid|split-text|route-change|flip-morph|parallax|shimmer|dots|carousel
preview: { type: "swatch" }             // 配合 item.palette=[{hex,label}]、item.features=[{t,d}]
preview: { type: "swatch-row" }         // 配合 item.tokens={"Primary":"#…",…}
preview: { type: "font-sample" }        // 配合 item.headingFont / item.bodyFont
```

图标类 item 用内联 SVG：`samples: [{label, icon, svg: "<svg …>…</svg>"}]`（见 `packs/icons.sets/pack.js`）。

### 中文字段（可选）

item 可带 `zh: {字段名: 中文}`，字段名与英文字段同名（name/tagline/description/use/avoid/category/do/dont/perf…，数组字段用 `{"0":…,"1":…}` 数字键）。面板与导出**中文优先、缺省回退原文**（`z()`/`zlist()` 实现，见 `assets/dp-core.js`）。批量补译流程：`scripts/extract_i18n.py` 提取待译 → 翻译写 `work/i18n/zh-<pack>.json` → `scripts/merge_i18n.py` 注入。

## 把别的开源设计项目变成 pack

这是本项目最重要的扩展方式——**任何开源风格/动效/图标资源都能插进来**：

1. **图标集**：绝大多数流行图标集都在 Iconify 有官方数据。`npm pack @iconify-json/<collection>`，解压取 `icons.json`，把 `icons[name].body` 塞进 `samples[].svg`。参考 `scripts/gen_icons.py`（就是干这个的生成器）。
2. **风格画廊**（如 ui-styles 式"同一组件多风格"仓库）：取每个风格的 CSS，用 `scripts/gen_styles.py` 的 `scope_css()` 加作用域前缀，输出 `preview:{type:"live-css"}`。
3. **风格描述库**（只有色板与说明）：整理成 `palette/features/tagline` 字段，用 `swatch` 渲染。
4. **动效画廊**（GSAP/Framer/Motion 示例站）：把每条动画的 时长/缓动/位移 翻译成 `motion.kind + spec`；缓动字符串写成 cubic-bezier 放进 `cubic` 字段（WAAPI 预览直接用），原库代码放 `gsap` 字段（导出用）。
5. **品牌 DESIGN.md 库**（如 VoltAgent/awesome-design-md）：解析其 front matter → `tokens` 字段，导出通道直接透传。

## 验证

```bash
node scripts/smoke_core.js        # 引擎断言 + 生成 work/sample-DESIGN.md
npx @google/design.md lint work/sample-DESIGN.md   # 官方规范校验（应 0 error）
```

规则：**数据改动不碰 `assets/` 下任何文件**；生成器脚本放 `scripts/`，产物头部注明 AUTO-GENERATED；每个 pack 的 `attribution` 必须写清上游仓库与许可证。

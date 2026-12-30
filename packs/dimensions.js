/* Dimension registry — the taxonomy of design decisions.
 * The panel renders only dimensions with mounted content; reserved dimensions
 * (no packs yet) stay hidden until someone mounts a pack for them.
 * select semantics:
 *   single              one choice for the whole dimension
 *   single-per-category one choice per category block
 *   multi               stack freely
 *   override            optional; when set it replaces the inherited value
 * Hierarchy rule: category blocks exist ONLY for single-per-category.
 * Packs declare their dimension via meta.group; unknown groups auto-register
 * as generic dimensions (label from groupLabel) so third-party types work.
 */
DP.registerDimensions({
  style:      { order: 1, label: { zh: "视觉风格", en: "Visual Style" }, select: "single",
                note: { zh: "决定整体观感方向，跨来源互斥", en: "Overall look direction; exclusive across sources" } },
  layout:     { order: 2, label: { zh: "布局范式", en: "Layout Pattern" }, select: "single", reserved: true,
                note: { zh: "页面结构骨架（bento/杂志/仪表盘…）", en: "Page structure skeleton (bento/magazine/dashboard…)" } },
  component:  { order: 3, label: { zh: "组件模式", en: "Component Patterns" }, select: "multi", reserved: true,
                note: { zh: "可与风格叠加，不互斥", en: "Stacks with style; not exclusive" } },
  motion:     { order: 4, label: { zh: "动效预设", en: "Motion Presets" }, select: "single-per-category",
                note: { zh: "每个类别各选一档", en: "One pick per category" },
                categories: {
                  "hover-feedback":     { zh: "悬停反馈", en: "Hover Feedback" },
                  "press-feedback":     { zh: "按压与表单反馈", en: "Press & Form Feedback" },
                  "entrance":           { zh: "入场动画", en: "Entrance" },
                  "list-data":          { zh: "列表与数据变化", en: "List & Data Changes" },
                  "route-transition":   { zh: "页面转场", en: "Page & Route Transitions" },
                  "overlay-disclosure": { zh: "弹层与展开", en: "Overlay & Disclosure" },
                  "loading-async":      { zh: "加载与异步", en: "Loading & Async" },
                  "scroll-story":       { zh: "滚动叙事", en: "Scroll Storytelling" },
                  "ambient":            { zh: "氛围与装饰", en: "Ambient & Decorative" },
                  "physics":            { zh: "物理手感", en: "Physics Feel" },
                  "loop-carousel":      { zh: "轮播与循环", en: "Loop & Carousel" },
                } },
  icon:       { order: 5, label: { zh: "图标系列", en: "Icon Sets" }, select: "single",
                note: { zh: "全站一套，风格一致优先", en: "One family product-wide; consistency wins" } },
  typography: { order: 6, label: { zh: "字体搭配", en: "Typography" }, select: "single",
                note: { zh: "标题×正文字体对", en: "Heading × body pairing" } },
  color:      { order: 7, label: { zh: "配色方案", en: "Color System" }, select: "override",
                note: { zh: "可选：不选则跟随风格配色", en: "Optional: inherits the style palette when unset" } },
  illustration: { order: 8, label: { zh: "插画风格", en: "Illustration" }, select: "single", reserved: true },
  chart:      { order: 9, label: { zh: "图表可视化", en: "Charts & Data Viz" }, select: "single", reserved: true },
  imagery:    { order: 10, label: { zh: "影像风格", en: "Imagery & Photography" }, select: "single", reserved: true },
  brand:      { order: 11, label: { zh: "品牌调性", en: "Brand Tone" }, select: "single", reserved: true },
  voice:      { order: 12, label: { zh: "文案语调", en: "Copy Voice" }, select: "single", reserved: true },
  density:    { order: 13, label: { zh: "信息密度", en: "Information Density" }, select: "single", reserved: true },
  darkmode:   { order: 14, label: { zh: "暗色策略", en: "Dark Mode Strategy" }, select: "single", reserved: true },
  a11y:       { order: 15, label: { zh: "无障碍等级", en: "Accessibility Level" }, select: "single", reserved: true },
});

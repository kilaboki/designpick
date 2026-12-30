/* Pack registry — THE pluggable interface.
 * Add/remove a line to plug a content pack in or out of the panel.
 * Each pack.js calls DP.registerPack({group:"style",select:"single",...}, items).
 * Packs sharing the same group stay mutually exclusive across pack boundaries.
 * To create your own pack: copy packs/example.starter/ and follow docs/adding-a-pack.md
 */
window.DP_SOURCES = [
  "packs/styles.ui-styles/pack.js",   // 18 live-CSS styles (buracules/ui-styles, MIT)
  "packs/styles.gallery/pack.js",     // 50 descriptive styles + palettes (Front-end-Design-Styles, MIT)
  "packs/styles.deep/pack.js",        // 89 deep styles: prompt keywords/checklist (ui-ux-pro-max)
  "packs/motion.gsap17/pack.js",      // 17 motion presets, in-panel live previews
  "packs/icons.sets/pack.js",         // 12 icon sets × 14 real SVG samples (Iconify data)
  "packs/typography.pairings/pack.js",// 74 font pairings
  "packs/colors.palettes/pack.js",    // 192 product-type color systems
  // "packs/example.starter/pack.js", // uncomment to see the minimal pack template
];

// Brand asset pipeline (dev-only, not part of the app bundle).
// Source of truth: assets/brand/mera-maidaan-logo.svg (official logo, single path).
//   node scripts/brand/render-brand-assets.js
// -> src/components/brand/logoPaths.ts + assets/{splash-logo,icon,android-icon-*,favicon}.png
// Needs playwright@1.49.1 available (e.g. a temp install).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const src = fs.readFileSync(path.join(root, 'assets/brand/mera-maidaan-logo.svg'), 'utf8');
const d = src.match(/ d="([^"]+)"/)[1];
const VB = '0 0 1512 438';
const ASPECT = 1512 / 438;

fs.writeFileSync(
  path.join(root, 'src/components/brand/logoPaths.ts'),
  `// Generated from assets/brand/mera-maidaan-logo.svg by scripts/brand/render-brand-assets.js. Do not hand-edit.\n` +
    `export const LOGO_VIEWBOX = '${VB}';\nexport const LOGO_W = 1512;\nexport const LOGO_ASPECT = 1512 / 438;\nexport const LOGO_PATH =\n  '${d}';\n`,
);

const logo = (fill) => `<path d='${d}' fill='${fill}' fill-rule='evenodd'/>`;
const nested = (x, y, w, fill) => `<svg x='${x}' y='${y}' width='${w}' height='${w / ASPECT}' viewBox='${VB}'>${logo(fill)}</svg>`;
const pages = [
  ['splash-logo.png', 1200, Math.round(1200 / ASPECT), `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${VB}' width='1200' height='${Math.round(1200 / ASPECT)}'>${logo('#D7FF00')}</svg>`, true],
  ['icon.png', 1024, 1024, `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><rect width='1024' height='1024' fill='#071B49'/>${nested(132, 512 - 760 / ASPECT / 2, 760, '#D7FF00')}</svg>`, false],
  ['android-icon-foreground.png', 1024, 1024, `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'>${nested(232, 512 - 560 / ASPECT / 2, 560, '#D7FF00')}</svg>`, true],
  ['android-icon-monochrome.png', 1024, 1024, `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'>${nested(232, 512 - 560 / ASPECT / 2, 560, '#FFFFFF')}</svg>`, true],
  ['android-icon-background.png', 1024, 1024, `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><rect width='1024' height='1024' fill='#071B49'/></svg>`, false],
  ['favicon.png', 96, 96, `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' rx='20' fill='#071B49'/>${nested(8, 48 - 80 / ASPECT / 2, 80, '#D7FF00')}</svg>`, false],
];
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h, svg, transparent] of pages) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await p.screenshot({ path: path.join(root, 'assets', name), omitBackground: transparent });
    await p.close();
  }
  await b.close();
})();

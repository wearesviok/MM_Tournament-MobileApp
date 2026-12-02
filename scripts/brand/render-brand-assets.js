// Brand asset pipeline (dev-only, not part of the app bundle).
// 1) node scripts/brand/gen-logo-paths.js      -> scripts/brand/logo.json (glyph outlines)
// 2) node scripts/brand/render-brand-assets.js . -> src/components/brand/logoPaths.ts + assets/*.png
// Needs opentype.js@1.3.4 and playwright@1.49.1 available (e.g. a temp install).
const {chromium}=require('playwright'); const fs=require('fs');
const o=require('./logo.json');
const bar='M36 128 H134 L131 134 H33 Z M166 128 H267 L264 134 H163 Z';
const inner=f=>`<path fill='${f}' d='${o.mera}'/><path fill='${f}' d='${o.maidaan}'/><path fill='${f}' d='${bar}'/><circle cx='150' cy='131' r='8' fill='none' stroke='${f}' stroke-width='4'/>`;
const VB='0 14 300 132';
// TSX component
fs.writeFileSync(process.argv[2]+'/src/components/brand/logoPaths.ts',
`// Generated from Barlow Condensed Bold/ExtraBold Italic glyph outlines. Do not hand-edit.\nexport const LOGO_VIEWBOX = '${VB}';\nexport const LOGO_ASPECT = 300 / 132;\nexport const LOGO_MERA = '${o.mera}';\nexport const LOGO_MAIDAAN = '${o.maidaan}';\nexport const LOGO_BAR = '${bar}';\nexport const LOGO_SPOT = { cx: 150, cy: 131, r: 8, strokeWidth: 4 } as const;\n`);
const pages=[
 ['splash-logo.png',1200,528,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${VB}' width='1200' height='528'>${inner('#D7FF00')}</svg>`,true],
 ['icon.png',1024,1024,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024' width='1024' height='1024'><rect width='1024' height='1024' fill='#071B49'/><svg x='152' y='312' width='720' height='317' viewBox='${VB}'>${inner('#D7FF00')}</svg></svg>`,false],
 ['android-icon-foreground.png',1024,1024,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024' width='1024' height='1024'><svg x='252' y='356' width='520' height='229' viewBox='${VB}'>${inner('#D7FF00')}</svg></svg>`,true],
 ['android-icon-monochrome.png',1024,1024,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024' width='1024' height='1024'><svg x='252' y='356' width='520' height='229' viewBox='${VB}'>${inner('#FFFFFF')}</svg></svg>`,true],
 ['android-icon-background.png',1024,1024,`<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><rect width='1024' height='1024' fill='#071B49'/></svg>`,false],
 ['favicon.png',96,96,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96' width='96' height='96'><rect width='96' height='96' rx='20' fill='#071B49'/><svg x='8' y='28' width='80' height='35' viewBox='${VB}'>${inner('#D7FF00')}</svg></svg>`,false],
];
(async()=>{const b=await chromium.launch();
for(const [name,w,h,svg,transparent] of pages){const p=await b.newPage({viewport:{width:w,height:h}});
await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
await p.screenshot({path:process.argv[2]+'/assets/'+name,omitBackground:transparent});await p.close();}
await b.close();})();

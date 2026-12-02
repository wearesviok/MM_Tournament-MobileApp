// Brand asset pipeline (dev-only, not part of the app bundle).
// 1) node scripts/brand/gen-logo-paths.js      -> scripts/brand/logo.json (glyph outlines)
// 2) node scripts/brand/render-brand-assets.js . -> src/components/brand/logoPaths.ts + assets/*.png
// Needs opentype.js@1.3.4 and playwright@1.49.1 available (e.g. a temp install).
const opentype = require('opentype.js');
const F = require('path').resolve(__dirname, '../../node_modules') + '/@expo-google-fonts/barlow-condensed/';
const bold = opentype.loadSync(F + '700Bold_Italic/BarlowCondensed_700Bold_Italic.ttf');
const xb = opentype.loadSync(F + '800ExtraBold_Italic/BarlowCondensed_800ExtraBold_Italic.ttf');
function word(font, text, size, tracking, y) {
  // lay out glyph by glyph with tracking
  let x = 0; const paths = [];
  for (const ch of text) {
    const g = font.charToGlyph(ch);
    const p = g.getPath(x, y, size); paths.push(p);
    x += g.advanceWidth * size / font.unitsPerEm + tracking;
  }
  const all = new opentype.Path(); paths.forEach(p => all.extend(p));
  const bb = all.getBoundingBox();
  return { all, bb };
}
const W = 300;
const a = word(bold, 'MERA', 34, 9, 44);
const b = word(xb, 'MAIDAAN', 88, 1, 118);
function centered(w) {
  const dx = (W - (w.bb.x2 - w.bb.x1)) / 2 - w.bb.x1;
  w.all.commands.forEach(c => { for (const k of ['x','x1','x2']) if (c[k] !== undefined) c[k] += dx; });
  return w.all;
}
const pa = centered(a), pb = centered(b);
const bbA = pa.getBoundingBox(), bbB = pb.getBoundingBox();
const out = { W, top: bbA.y1, bottomText: bbB.y2, mera: pa.toPathData(2), maidaan: pb.toPathData(2), bbA, bbB };
require('fs').writeFileSync(__dirname + '/logo.json', JSON.stringify(out));
console.log(JSON.stringify({bbA, bbB}));

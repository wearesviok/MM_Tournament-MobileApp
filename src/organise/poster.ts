import { sportConfig } from './config';
import type { FileRef, PosterInput, PosterText } from './types';

/**
 * Mera Maidaan's poster maker: a 16:9 poster built from the tournament's name, sport, dates and venue.
 * It is a template renderer (no image model yet): `variant` picks one of four looks, so Regenerate gives a new one.
 * The result is an SVG data URI; the server accepts it as a poster only when it carries POSTER_MARK.
 */
export const POSTER_MARK = 'data-mm-poster="1"';
export const POSTER_MIME = 'image/svg+xml';
const MAX_BYTES = 64_000;

const LOOKS = [
  { bg1: '#071B49', bg2: '#0F2F7A', band: '#D7FF00', title: '#FFFFFF', accent: '#D7FF00', sub: '#C9D3EE', bandText: '#071B49' },
  { bg1: '#D7FF00', bg2: '#B8E000', band: '#071B49', title: '#071B49', accent: '#071B49', sub: '#22325F', bandText: '#D7FF00' },
  { bg1: '#0B1633', bg2: '#2350B8', band: '#FFFFFF', title: '#FFFFFF', accent: '#D7FF00', sub: '#DCE4F7', bandText: '#071B49' },
  { bg1: '#F6F8FC', bg2: '#DCE4F7', band: '#071B49', title: '#071B49', accent: '#2350B8', sub: '#3B4A72', bandText: '#D7FF00' },
] as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return y && m && d ? { d, m: MONTHS[m - 1]!, y } : null;
};
/** "12–14 Mar 2027", "30 Mar – 2 Apr 2027" or "12 Mar 2027". */
export function posterDates(start: string, end: string): string {
  const a = day(start);
  const b = day(end);
  if (!a) return '';
  if (!b || end === start) return `${a.d} ${a.m} ${a.y}`;
  if (a.m === b.m && a.y === b.y) return `${a.d}–${b.d} ${b.m} ${b.y}`;
  return `${a.d} ${a.m} – ${b.d} ${b.m} ${b.y}`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Wrap words into at most `max` lines of about `width` characters (the last line ends in … if cut). */
export function wrap(text: string, width: number, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > width && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = `${kept[max - 1]!.replace(/[.,;:]?$/, '')}…`;
  return kept;
}

/** The text the poster shows: the organiser's edits, else the tournament name and "<dates> · <venue>". */
export function posterTextOf(i: PosterInput): PosterText {
  const sport = sportConfig(i.sport)?.name ?? 'Sports';
  return {
    title: i.text?.title.trim() || i.name.trim() || `${sport} tournament`,
    tagline: i.text?.tagline.trim() || [posterDates(i.startDate, i.endDate), i.venue.trim()].filter(Boolean).join(' · '),
  };
}

export function posterSvg(i: PosterInput): string {
  const look = LOOKS[((i.variant % LOOKS.length) + LOOKS.length) % LOOKS.length]!;
  const { title, tagline } = posterTextOf(i);
  const sport = (sportConfig(i.sport)?.name ?? 'Sports').toUpperCase();
  const lines = wrap(title.toUpperCase(), 13, 3);
  const size = lines.length === 1 ? 108 : lines.length === 2 ? 100 : 88;
  const top = 420 - ((lines.length - 1) * size * 0.95) / 2;
  const titleText = lines.map((l, n) => `<text x="96" y="${Math.round(top + n * size * 0.95)}" font-size="${size}">${esc(l)}</text>`).join('');
  const tag = wrap(tagline, 58, 1)[0] ?? '';
  // A different court / ball mark per variant keeps Regenerate visibly new.
  const mark =
    i.variant % 2 === 0
      ? `<circle cx="1330" cy="300" r="190" fill="none" stroke="${look.accent}" stroke-width="22" opacity="0.9"/><circle cx="1330" cy="300" r="92" fill="${look.accent}" opacity="0.18"/>`
      : `<rect x="1150" y="130" width="330" height="360" rx="28" fill="none" stroke="${look.accent}" stroke-width="18" opacity="0.9"/><line x1="1150" y1="310" x2="1480" y2="310" stroke="${look.accent}" stroke-width="14" opacity="0.9"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" ${POSTER_MARK}>`,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${look.bg1}"/><stop offset="1" stop-color="${look.bg2}"/></linearGradient></defs>`,
    `<rect width="1600" height="900" fill="url(#g)"/>`,
    `<polygon points="980,900 1600,380 1600,900" fill="${look.band}" opacity="0.95"/>`,
    mark,
    `<g font-family="Arial Black, Helvetica Neue, Arial, sans-serif" font-weight="900" font-style="italic">`,
    `<text x="96" y="210" font-size="38" letter-spacing="8" fill="${look.accent}">${esc(sport)} TOURNAMENT</text>`,
    `<g fill="${look.title}">${titleText}</g>`,
    `</g>`,
    `<text x="96" y="${Math.round(top + lines.length * size * 0.95 + 40)}" font-family="Helvetica Neue, Arial, sans-serif" font-size="40" font-weight="700" fill="${look.sub}">${esc(tag)}</text>`,
    `<text x="1504" y="840" text-anchor="end" font-family="Helvetica Neue, Arial, sans-serif" font-size="30" font-weight="800" letter-spacing="6" fill="${look.bandText}">MERA MAIDAAN</text>`,
    `</svg>`,
  ].join('');
}

/** The poster as a file: an SVG data URI the app shows like any other image. */
export function makePoster(i: PosterInput): FileRef {
  const svg = posterSvg(i);
  const uri = `data:${POSTER_MIME};charset=utf-8,${encodeURIComponent(svg)}`;
  return { uri, name: `poster-${i.variant}.svg`, mimeType: POSTER_MIME, sizeBytes: svg.length };
}

/** True for a poster this maker produced (and only those: other SVGs are refused as uploads). */
export function isMadePoster(f: FileRef): boolean {
  if (f.mimeType !== POSTER_MIME || !f.uri.startsWith(`data:${POSTER_MIME}`) || f.uri.length > MAX_BYTES * 3) return false;
  let svg: string;
  try {
    svg = decodeURIComponent(f.uri);
  } catch {
    return false;
  }
  return svg.includes(POSTER_MARK) && !/<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(svg);
}

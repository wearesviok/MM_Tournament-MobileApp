/**
 * Built-in player avatars, drawn here as SVG in the three brand colours (no picture files). Square and full-bleed:
 * every place that shows one crops it to a circle.
 */
const N = '#0B1633';
const L = '#D7FF00';
const W = '#FFFFFF';
const svg = (bg: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${bg}"/>${body}</svg>`;

/** Shoulders, neck and head; hair and kit details go on top. */
const bust = (kit: string, skin: string, line: string) =>
  `<path d="M24 200c2-38 24-54 54-58h44c30 4 52 20 54 58z" fill="${kit}" stroke="${line}" stroke-width="4"/>` +
  `<path d="M82 112h36v32c-6 12-30 12-36 0z" fill="${skin}" stroke="${line}" stroke-width="4"/>` +
  `<path d="M64 74c0-26 14-40 36-40s36 14 36 40c0 30-16 52-36 52S64 104 64 74z" fill="${skin}" stroke="${line}" stroke-width="4"/>`;
const eyes = `<circle cx="86" cy="82" r="3.6" fill="${N}"/><circle cx="114" cy="82" r="3.6" fill="${N}"/><path d="M90 104c6 5 14 5 20 0" stroke="${N}" stroke-width="4" stroke-linecap="round" fill="none"/>`;

export const AVATAR_IDS = ['striker', 'captain', 'playmaker', 'batter', 'keeper', 'football', 'cricket', 'shuttle'] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];

export const AVATAR_SVG: Record<AvatarId, string> = {
  // Short hair, navy kit with a lime stripe.
  striker: svg(
    L,
    bust(N, W, N) +
      `<path d="M60 76c-4-34 14-52 42-52 26 0 42 16 38 50-4-14-10-20-18-22-18 4-34 2-46-4-8 6-13 14-16 28z" fill="${N}"/>` +
      eyes +
      `<path d="M86 146l14 16 14-16" stroke="${L}" stroke-width="6" fill="none" stroke-linejoin="round"/><path d="M48 160v40M152 160v40" stroke="${L}" stroke-width="8"/>`,
  ),
  // Curly lime hair, lime kit, captain's C.
  captain: svg(
    N,
    bust(L, W, N) +
      [[66, 60, 14], [74, 42, 16], [92, 32, 17], [112, 33, 17], [128, 44, 16], [135, 61, 13]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${L}"/>`).join('') +
      eyes +
      `<path d="M84 146l16 14 16-14" stroke="${N}" stroke-width="6" fill="none"/><circle cx="132" cy="172" r="13" fill="${N}"/><text x="132" y="178" font-size="17" font-weight="bold" font-family="Arial" text-anchor="middle" fill="${W}">C</text>`,
  ),
  // Hair tied up with a lime band.
  playmaker: svg(
    W,
    `<circle cx="100" cy="22" r="17" fill="${N}"/><path d="M56 78c-4-36 14-54 44-54s48 18 44 54l-2 34c-6-4-8-14-8-30H66c0 16-2 26-8 30z" fill="${N}"/>` +
      bust(N, W, N) +
      `<path d="M62 74c-2-30 14-44 38-44s40 14 38 44c-8-8-16-16-22-24-12 12-34 18-54 24z" fill="${N}"/><path d="M69 48c18-12 44-12 62 0" stroke="${L}" stroke-width="8" fill="none"/>` +
      eyes +
      `<path d="M82 145c6 14 30 14 36 0" stroke="${L}" stroke-width="7" fill="none"/><text x="100" y="194" font-size="30" font-weight="bold" font-family="Arial" text-anchor="middle" fill="${L}">10</text>`,
  ),
  // Cricket helmet with a grille.
  batter: svg(
    N,
    bust(W, W, N) +
      eyes +
      `<path d="M56 64c-2-32 16-46 44-46s46 14 44 46z" fill="${L}" stroke="${N}" stroke-width="4"/><path d="M52 62h84c12 0 18 4 18 10H56c-4 0-4-10-4-10z" fill="${L}" stroke="${N}" stroke-width="4"/>` +
      `<path d="M62 74v32c6 18 18 26 38 26s32-8 38-26V74M64 95h72M68 112h64" stroke="${L}" stroke-width="5" fill="none"/><path d="M100 20v40" stroke="${N}" stroke-width="5"/>` +
      `<path d="M84 148l16 22 16-22" stroke="${N}" stroke-width="5" fill="none"/>`,
  ),
  // Cap, white kit.
  keeper: svg(
    L,
    `<path d="M60 66h80v34c4 12 2 22-4 28H64c-6-6-8-16-4-28z" fill="${N}"/>` +
      bust(W, W, N) +
      eyes +
      `<path d="M60 66c0-28 16-42 40-42s40 14 40 42z" fill="${N}"/><path d="M58 62h60c22 0 38 4 42 14H58z" fill="${N}"/><circle cx="100" cy="46" r="8" fill="${L}"/>` +
      `<path d="M84 148l16 18 16-18M46 164l10 36M154 164l-10 36" stroke="${N}" stroke-width="6" fill="none"/>`,
  ),
  football: svg(
    N,
    `<circle cx="100" cy="100" r="62" fill="${W}"/><path d="M100 74l25 18-10 29H85L75 92z" fill="${N}"/>` +
      `<path d="M100 74V50M125 92l24-8M115 121l14 22M85 121l-14 22M75 92l-24-8" stroke="${N}" stroke-width="6"/>` +
      `<path d="M82 41l18 11 18-11c-12-4-24-4-36 0zM152 66l-4 18 14 12c0-12-4-22-10-30zM48 66l4 18-14 12c0-12 4-22 10-30zM146 141l-17 2-5 14c9-4 16-9 22-16zM54 141l17 2 5 14c-9-4-16-9-22-16z" fill="${N}"/>` +
      `<circle cx="100" cy="100" r="74" fill="none" stroke="${L}" stroke-width="6" stroke-dasharray="116 40" stroke-linecap="round"/>`,
  ),
  cricket: svg(
    L,
    `<g transform="rotate(42 100 100)"><rect x="93" y="22" width="14" height="50" rx="7" fill="${N}"/><path d="M82 78c0-8 6-12 18-12s18 4 18 12v82c0 10-6 16-18 16s-18-6-18-16z" fill="${W}" stroke="${N}" stroke-width="6"/><path d="M100 82v78" stroke="${N}" stroke-width="4"/></g>` +
      `<circle cx="138" cy="138" r="22" fill="${N}"/><path d="M126 124c8 8 8 20 0 28M150 124c-8 8-8 20 0 28" stroke="${L}" stroke-width="4" fill="none"/>`,
  ),
  shuttle: svg(
    W,
    `<g transform="rotate(38 100 100)"><path d="M66 40c10-8 58-8 68 0l-18 78H84z" fill="${L}" stroke="${N}" stroke-width="6" stroke-linejoin="round"/><path d="M88 36l6 80M112 36l-6 80M73 70h54M79 94h42" stroke="${N}" stroke-width="5"/><path d="M80 118h40v12c0 18-8 28-20 28s-20-10-20-28z" fill="${N}"/></g>`,
  ),
};

/**
 * Mera Maidaan colour tokens: Premium Light Theme.
 *
 * Ratio rule: White ~60% (backgrounds, cards) · Navy ~30% (headers, nav,
 * headings, scoreboards) · Lime ~10% (primary CTAs, LIVE, active tab, key scores).
 * Lime is NEVER used for text on white (contrast ~1.1:1). Lime text only on navy.
 */
export const palette = {
  navy900: '#0B1633', // brand Deep Navy (was #071B49; owner spec Dec 2026: one navy app-wide)
  navy800: '#0C2459',
  navy700: '#13306D',
  navy600: '#22407F',
  navy100: '#E7ECF6',
  navy50: '#F3F6FB',

  lime500: '#D7FF00', // brand Neon Lime
  lime300: '#E9FF66', // streak core / highlight
  lime100: '#F6FFC2',

  white: '#FFFFFF',
  slate700: '#33415F', // 10.6:1 on white
  slate500: '#56627D', // 6.2:1 on white
  slate400: '#6E7894', // 4.6:1 on white (AA body minimum)
  slate300: '#A9B1C5',
  slate200: '#DCE1EC',
  slate100: '#EDF0F6',
  grey50: '#F3F5F7', // brand Light Grey
  grey25: '#F6F7F9', // Home action-card surface
  grey150: '#E6E9EF', // Home card border / art ring
  ink700: '#1C2E5C', // body text on light cards
  ink500: '#3E4F7A', // secondary text on light cards (7:1 on #F6F7F9)
  ink400: '#5F6B85', // tertiary text on white (5.3:1)
  openBg: '#EAF3DE',
  openFg: '#27500A',
  fillingBg: '#FAEEDA',
  fillingFg: '#633806',
  red500: '#E24B4A',
  // Home v2 brand system
  blue600: '#0B1633', // primary brand colour: Deep Navy (was #071B49, before that cobalt #1240D6)
  blue800: '#0B1633', // was Deep Blue #0A2A8F; now the same Deep Navy (owner spec, Dec 2026)
  navyLaunch: '#0B1633', // loading (splash) + onboarding background (owner spec, Dec 2026)
  sportAccent: '#5B6B8C', // secondary blue-grey for sport icon accents (4.9:1 on white)
  blue50: '#E8EDFB', // Blue Tint
  cool50: '#F5F7FC', // Cool White
  ink900: '#0A1A4A', // Ink
  slateBlue500: '#5A6688', // Muted (5.8:1 on white)
  line200: '#E3E8F5', // Line
  sample300: '#C6CEE6', // Sample tag border
  blue500: '#0B1633', // dock (was #0066E8; now Deep Navy)
  paleLime: '#EEFFB0', // onboarding: Beginner level, icon circles
  fastRed: '#D23A1E', // 'Filling fast' text (join tournament spec)
  fastRedBar: '#FF5A3C', // 'Filling fast' bar
  dash300: '#C9D0E4', // dashed quick-filter border
  dash400: '#B9C3E2', // dashed create-team border
  navyGlow: '#1C317E', // soft blue glow on Home action cards (owner's card design)
  fastRedTint: '#FFE9E4', // squad-short status pill
  kickerGrey: '#7A84A3', // onboarding sheet kicker (spec)
  disabledGrey: '#ADB3C2', // onboarding disabled Confirm (spec)
  black: '#000000',
  googleBlue: '#4285F4', // third-party brand mark only
  googleRed: '#EA4335',
  googleYellow: '#FBBC05',
  googleGreen: '#34A853',

  red600: '#C8283A', // 5.6:1 on white
  red50: '#FDEDEF',
  green600: '#13804A', // 5.1:1 on white
  green50: '#E8F6EE',
  amber600: '#9A5B00', // 5.2:1 on white
  amber50: '#FFF5E0',
} as const;

export const colors = {
  // surfaces (60%)
  background: palette.white,
  surface: palette.white,
  surfaceSunken: palette.navy50,
  surfaceMuted: palette.slate100,
  /** Light grey sheet behind Home's lower sections. */
  sheet: palette.grey50,
  cardSurface: palette.grey25,
  cardBorder: palette.grey150,
  /** Home final spec: card text is brand navy. */
  cardText: palette.navy900,
  cardTextSecondary: palette.ink500,
  cardTextMuted: palette.ink400,
  statusOpenBg: palette.openBg,
  statusOpen: palette.openFg,
  statusFillingBg: palette.fillingBg,
  statusFilling: palette.fillingFg,

  // brand (30%)
  navy: palette.navy900,
  navyRaised: palette.navy800,
  navyLine: palette.navy700,
  navyTint: palette.navy100,

  // accent (10%)
  lime: palette.lime500,
  limeBright: palette.lime300,
  limeTint: palette.lime100,

  // text on light
  text: palette.navy900,
  textSecondary: palette.slate500,
  textMuted: palette.slate400,
  textDisabled: palette.slate300,

  // text on navy
  onNavy: palette.white,
  onNavySecondary: 'rgba(255,255,255,0.72)',
  onNavyMuted: 'rgba(255,255,255,0.56)',
  /** Text/icons on lime are always Deep Blue (Home v2 rule). */
  onLime: palette.blue800,

  border: palette.slate200,
  borderStrong: palette.slate300,
  divider: palette.slate100,

  danger: palette.fastRed,
  dangerBar: palette.fastRedBar,
  /** Red LIVE pill / pulsing dot on Home's live cards (per Home layout spec). */
  live: palette.red500,
  dangerTint: palette.red50,
  success: palette.green600,
  successTint: palette.green50,
  warning: palette.amber600,
  warningTint: palette.amber50,

  scrim: 'rgba(11,22,51,0.48)',

  /* ---- Home v2 (approved): Maidaan Blue + Neon Lime + White, shades/opacities only ---- */
  blue: palette.blue600,
  blueDeep: palette.blue800,
  coolWhite: palette.cool50,
  ink: palette.ink900,
  muted: palette.slateBlue500,
  line: palette.line200,
  blueTint: palette.blue50,
  /** Floating dock background. */
  dock: palette.blue500,
  onBlue: palette.white,
  onBlueSoft: 'rgba(255,255,255,0.88)',
  onBlueFaint: 'rgba(255,255,255,0.14)',
  blueFaint: 'rgba(11,22,51,0.25)',
  limeBorder: 'rgba(215,255,0,0.35)',
  limeSoft: 'rgba(215,255,0,0.60)',
  sampleBorder: palette.sample300,
  shadowBlue: 'rgba(11,22,51,0.25)',
  outlineOnDark: 'rgba(255,255,255,0.40)',
  shadowSoft: 'rgba(10,26,74,0.08)',
  /** Community card: soft natural lift, neumorphic icon well on white, frosted chip on photos. */
  clubShadow: '0px 10px 24px rgba(11,22,51,0.08), 0px 2px 6px rgba(11,22,51,0.05)',
  neuLight: '-3px -3px 6px rgba(255,255,255,0.95), 3px 3px 8px rgba(11,22,51,0.12)',
  glassLime: 'rgba(215,255,0,0.88)',
  /** Earn More Rewards: per-activity icon accents (on navy) + glass card surface. */
  /** Community bubbles: Deep Navy #0B1633, its lifted gradient top, soft flowing curves. */
  bubbleNavy: palette.navyLaunch,
  bubbleNavyTop: '#1E2D5C',
  bubbleCurve: 'rgba(11,22,51,0.07)',
  rewardSky: '#6CC8FF',
  rewardCoral: '#FF9A6B',
  rewardGlass: 'rgba(255,255,255,0.06)',
  rewardGlassBorder: 'rgba(255,255,255,0.14)',
  glassLimeTint: 'rgba(238,255,176,0.72)',
  /** Split dock glass (white only — no new hues). */
  glassOverlay: 'rgba(255,255,255,0.72)',
  glassSolid: 'rgba(255,255,255,0.94)',
  glassBorder: 'rgba(255,255,255,0.6)',
  shadowDock: 'rgba(10,26,74,0.12)',
  overlayBlue: 'rgba(10,26,74,0.55)',
  limeShadow: 'rgba(215,255,0,0.45)',
  limeShadowSoft: 'rgba(215,255,0,0.35)', // glow for the action-card icon rings (owner spec: 0 0 12px @ 35%)
  panelBlue: 'rgba(11,22,51,0.82)',
  skeleton: palette.blue50,
  skeletonHighlight: palette.navy50,
  transparent: 'transparent',
} as const;

export type ColorToken = keyof typeof colors;

/**
 * Home on a solid deep blue-black background + the night-stadium live card
 * (owner's spec, Dec 2026). Accent lime here is #D4FF00 as specified.
 */
export const lv = {
  // Home page: white fading to a faint cool white (linear, top → bottom).
  pageTop: '#FFFFFF',
  pageBottom: '#EEF2F8',
  bg: '#0A1228', // deep navy: Home background + card surface behind the photo
  lime: '#D4FF00',
  lime16: 'rgba(212,255,0,0.16)',
  lime08: 'rgba(212,255,0,0.08)',
  lime18: 'rgba(212,255,0,0.18)',
  limeGlow: 'rgba(212,255,0,0.55)',
  text: '#FFFFFF',
  text85: 'rgba(255,255,255,0.85)',
  text75: 'rgba(255,255,255,0.75)',
  text70: 'rgba(255,255,255,0.7)',
  comp: 'rgba(255,255,255,0.85)',
  meta: 'rgba(255,255,255,0.75)',
  red: '#E5484D', // wicket / red card
  yellow: '#F5C518', // yellow card
  chip: 'rgba(255,255,255,0.14)',
  soon: 'rgba(255,255,255,0.12)',
  track: 'rgba(255,255,255,0.18)',
  border: 'rgba(255,255,255,0.08)',
  shadow: 'rgba(0,0,0,0.45)',
  dot: 'rgba(255,255,255,0.25)',
  skyBottom: '#142038', // skeleton fill
  overlay: '#080E20', // rgba(8,14,32): photo overlay, opacity set per gradient stop
  // Neumorphic surfaces on lv.bg: light from the top-left, dark shade to the bottom-right.
  neuRaised: '-6px -6px 16px rgba(255,255,255,0.085), 8px 8px 20px rgba(0,0,0,0.7)',
  neuRaisedSm: '-3px -3px 7px rgba(255,255,255,0.09), 4px 4px 9px rgba(0,0,0,0.7)',
  /** A white card raised from the navy page: neuRaised outside, a soft bevel inside (Welcome back). */
  neuWhite: '-6px -6px 16px rgba(255,255,255,0.085), 8px 8px 20px rgba(0,0,0,0.7), inset 2px 2px 4px #FFFFFF, inset -4px -4px 9px rgba(11,22,51,0.16)',
  neuInset: 'inset 3px 3px 6px rgba(0,0,0,0.7), inset -2px -2px 5px rgba(255,255,255,0.09)',
  // Home action cards (owner spec, Dec 2026): navy gradient fill, thin light border, lime-glow icon badge.
  cardTop: '#0E1C3E',
  cardBottom: '#0A1428',
  cardBorder: 'rgba(200,214,240,0.22)',
  cardSub: 'rgba(255,255,255,0.72)',
  cardSubtitle: '#C4CCDE', // action-card subtitle (owner spec, Dec 2026)
  badgeFill: '#0C1734', // action-card icon badge fill (owner spec, Dec 2026)
  badgeBorder: 'rgba(255,255,255,0.14)',
  // Carousel page dots (owner spec, Dec 2026): navy inactive dots, lime active pill.
  dotNavy: '#0C1734',
  dotRing: 'rgba(255,255,255,0.25)', // only on dark backgrounds, so navy dots stay visible
  badgeGlow: 'inset 2px 2px 5px rgba(0,0,0,0.6), inset -1px -1px 3px rgba(255,255,255,0.10)', // outer glow now comes from the rotating GlowRing
} as const;

/** Join-a-tournament flow tokens (locked brand hues + alphas). */
export const jt = {
  blue: palette.blue600,
  deep: palette.blue800,
  lime: palette.lime500,
  paleLime: palette.paleLime,
  white: palette.white,
  cool: palette.cool50,
  ink: palette.ink900,
  mute: palette.slateBlue500,
  line: palette.line200,
  kicker: palette.kickerGrey,
  danger: palette.fastRed,
  dangerBar: palette.fastRedBar,
  dangerTint: palette.fastRedTint,
  dash: palette.dash300,
  dashBlue: palette.dash400,
  white10: 'rgba(255,255,255,0.10)',
  white12: 'rgba(255,255,255,0.12)',
  white14: 'rgba(255,255,255,0.14)',
  white16: 'rgba(255,255,255,0.16)',
  white18: 'rgba(255,255,255,0.18)',
  white24: 'rgba(255,255,255,0.24)',
  white60: 'rgba(255,255,255,0.60)',
  white65: 'rgba(255,255,255,0.65)',
  white70: 'rgba(255,255,255,0.70)',
  white75: 'rgba(255,255,255,0.75)',
  white80: 'rgba(255,255,255,0.80)',
  white85: 'rgba(255,255,255,0.85)',
  white90: 'rgba(255,255,255,0.90)',
  ink75: 'rgba(10,26,74,0.75)',
  white0: 'rgba(255,255,255,0)',
  cool0: 'rgba(245,247,252,0)',
  lime12: 'rgba(215,255,0,0.12)',
  lime10: 'rgba(215,255,0,0.10)',
  lime35: 'rgba(215,255,0,0.35)',
  lime40: 'rgba(215,255,0,0.40)',
  blue7: 'rgba(11,22,51,0.07)',
  blue25: 'rgba(11,22,51,0.25)',
  shadow6: 'rgba(10,26,74,0.06)',
  shadow16: 'rgba(10,26,74,0.16)',
  scrim: 'rgba(10,26,74,0.50)',
  mapBg: palette.grey50,
  navyGlow: palette.navyGlow,
  /** Light catching the top edge of a raised card. */
  edgeLight: 'rgba(255,255,255,0.22)',
  edgeSoft: 'rgba(255,255,255,0.06)',
} as const;

/**
 * Onboarding flow tokens (Splash → Done). Only the locked brand hues plus
 * white / ink / lime alphas. Every onboarding screen sits on `blue`.
 */
export const ob = {
  /** Loading + onboarding background: Deep Navy #0B1633. */
  blue: palette.navyLaunch,
  /** Secondary blue-grey for sport icon accents. */
  sportAccent: palette.sportAccent,
  deep: palette.blue800,
  lime: palette.lime500,
  paleLime: palette.paleLime,
  white: palette.white,
  cool: palette.cool50,
  ink: palette.ink900,
  kicker: palette.kickerGrey,
  disabled: palette.disabledGrey,
  black: palette.black,
  white8: 'rgba(255,255,255,0.08)',
  white10: 'rgba(255,255,255,0.10)',
  white14: 'rgba(255,255,255,0.14)',
  white15: 'rgba(255,255,255,0.15)',
  white18: 'rgba(255,255,255,0.18)',
  white20: 'rgba(255,255,255,0.20)',
  white22: 'rgba(255,255,255,0.22)',
  white25: 'rgba(255,255,255,0.25)',
  white30: 'rgba(255,255,255,0.30)',
  white50: 'rgba(255,255,255,0.50)',
  white55: 'rgba(255,255,255,0.55)',
  white60: 'rgba(255,255,255,0.60)',
  white65: 'rgba(255,255,255,0.65)',
  white70: 'rgba(255,255,255,0.70)',
  white72: 'rgba(255,255,255,0.72)',
  white80: 'rgba(255,255,255,0.80)',
  lime14: 'rgba(215,255,0,0.14)',
  lime40: 'rgba(215,255,0,0.40)',
  lime60: 'rgba(215,255,0,0.60)',
  deep55: 'rgba(11,22,51,0.55)',
  scrim: 'rgba(10,26,74,0.50)',
  chipShadow: 'rgba(0,0,0,0.18)',
  /** Wrong OTP, readable on the navy page. */
  error: '#FF9C9C',
  errorTint: 'rgba(255,107,107,0.12)',
  google: { blue: palette.googleBlue, red: palette.googleRed, yellow: palette.googleYellow, green: palette.googleGreen },
} as const;

/**
 * Challenges page (owner spec, Dec 2026): light page, navy cards, lime accents.
 * Text on lime is always `navy`. Contrast: text on page ≥ 7:1, muted 5.0:1,
 * mutedOnNavy 8.6:1 on navy, win 5.0:1 / loss 5.3:1 on white.
 */
export const ch = {
  page: '#F3F5FA',
  header: palette.white,
  card: palette.white,
  navy: palette.navyLaunch, // Deep Navy #0B1633 (was #0A1433)
  navyRaised: '#16224A',
  text: '#0B1C46',
  lime: '#D7FF00',
  muted: '#5B6A94',
  mutedOnNavy: '#A9B3D1',
  white: palette.white,
  win: '#2E7D32',
  loss: '#C8323B',
  dot: '#E5484D',
  border: '#E1E6F0',
  dash: '#B9C3E2',
  limeLine: 'rgba(216,245,58,0.55)',
  white12: 'rgba(255,255,255,0.12)',
  shadow: '0px 6px 16px rgba(10,20,51,0.10)',
  /** Team challenges page + popup (owner spec, Dec 2026). */
  grey: '#ECEFF5',
  scrollbar: '#C5CCDB',
  overlay: 'rgba(10,20,51,0.55)',
  waitingBg: '#FFF4D6',
  waitingFg: '#7A5300',
  wonBg: '#E3F4E4',
  wonFg: '#1E5E22',
  lostBg: '#FDE7E8',
  lostFg: '#9B1C24',
  drawBg: '#ECEFF5',
  drawFg: '#3B4766',
  /** Newly sent challenge row highlight. */
  newRow: '#F7FDD9',
  matchDay: '#FBFEE8', // Match day card background
  // My challenges card (Challenges page): navy rows inside a white card
  cardShadow: '0px 8px 22px rgba(10,20,51,0.10)',
  crestOnNavy: '#2A3A72', // navy crests / avatars on a navy row
  amber: '#F5C451', // received stripe
  xOnNavy: '#FF8A8F', // remove ✕ on a navy row
  rowDivider: '#EEF1F6',
  pressedNavy: '#16224A',
  neon: '#D7FF00',
  /** Lime Accept on a white row: border so it stands out. */
  neonEdge: '#B8DC00',
  /** White challenge rows on the Challenges page. */
  rowShadow: '0px 2px 8px rgba(10,20,51,0.06)',
  /** My challenges status colours (one map: filters, status words, history pills). */
  yellowTint: '#FEF9C3',
  yellowEdge: 'rgba(234,179,8,0.45)',
  yellowText: '#854D0E',
  yellowFill: '#FACC15',
  navyTint: '#EEF1F8',
  navyEdge: 'rgba(11,22,51,0.45)',
  greenEdge: 'rgba(22,163,74,0.45)',
  wordReply: '#EAB308',
  wordWaiting: '#F97316',
  wordAccepted: '#16A34A',
  /** Selected category box (My challenges page). */
  boxShadowOn: '0px 6px 16px rgba(11,22,51,0.25)',
  /** My challenges tabs (segmented control). */
  segTrack: '#E6EAF2',
  segShadow: '0px 4px 10px rgba(11,22,51,0.2)', // brand Neon Lime (My challenges card: counts, Accept, toast)
  // Card status colours (primary / tint / text)
  amberMain: '#F59E0B',
  amberTint: '#FEF3C7',
  amberText: '#92400E',
  blueMain: '#2563EB',
  blueTint: '#DBEAFE',
  blueText: '#1D4ED8',
  greenMain: '#16A34A',
  greenTint: '#DCFCE7',
  greenText: '#15803D',
  amberRing: 'rgba(245,158,11,0.45)',
  blueRing: 'rgba(37,99,235,0.45)',
  greenRing: 'rgba(22,163,74,0.45)',
  amberGlow: '0px 4px 12px rgba(245,158,11,0.30)',
  blueGlow: '0px 4px 12px rgba(37,99,235,0.30)',
  greenGlow: '0px 4px 12px rgba(21,128,61,0.30)',
  // "Results need you" banner
  alertBg: '#FFF1F2',
  alertBorder: '#FBC4C8',
  /** ✕ icon / red text on the red tint (same red as the Lost pill text, 8.4:1 on white). */
  danger: '#9B1C24',
  red: '#C8323B', // "Yes, remove"
  /** Team crest colours (sample teams; white initials, all ≥ 4.5:1). Others: navy + lime. */
  /** Crest circles (team / player badges): soft shadow. */
  crestShadow: '0px 2px 6px rgba(10,20,51,0.06)',
  /** Start a challenge: deep navy neumorphic cards on the page colour (light from the top-left). */
  startTop: '#1A2A57', // gradient 145°: #1A2A57 0% → navy 70%
  startRaised: '6px 6px 14px rgba(11,22,51,0.35), -6px -6px 14px #FFFFFF, inset 1px 1px 2px rgba(255,255,255,0.14), inset -3px -3px 6px rgba(0,0,0,0.35)',
  startPressed: '2px 2px 6px rgba(11,22,51,0.3), -2px -2px 6px #FFFFFF, inset 4px 4px 10px rgba(0,0,0,0.5), inset -3px -3px 8px rgba(255,255,255,0.08)',
  startGlow: '0px 0px 18px rgba(215,255,0,0.60)', // pressed: lime around the card
  /** The chosen one of two neumorphic cards: the same light and shade on lime (Highlights tabs). */
  limeRaised: '6px 6px 14px rgba(11,22,51,0.26), -6px -6px 14px #FFFFFF, inset 2px 2px 4px rgba(255,255,255,0.75), inset -3px -3px 7px rgba(96,116,0,0.38)',
  limePressed: '2px 2px 6px rgba(11,22,51,0.2), -2px -2px 6px #FFFFFF, inset 4px 4px 9px rgba(96,116,0,0.5), inset -3px -3px 7px rgba(255,255,255,0.6)',
  startBadge: 'inset 2px 2px 5px rgba(0,0,0,0.55), inset -2px -2px 5px rgba(255,255,255,0.08)',
  redTint: '#FDE7E8', // ✕ button + bin circle
  booked: '#9AA3BC', // booked / disabled ground rows
  fadedRed: '#D9545C', // ✕ remove icon on a Pending card
} as const;

/** My Account (owner spec, Dec 2026): about 60% white, 30% navy, 10% lime. Lime only as a fill or on navy; red only for
 * log out, delete, rejected and unread dots. */
export const ac = {
  pageTop: palette.white,
  pageBottom: '#EEF2F8',
  navy: palette.navyLaunch, // #0B1633
  lime: palette.lime500, // #D7FF00
  text2: '#5A6688', // secondary text (5.8:1 on white)
  icon: '#5B6B8C',
  tint: '#E8EDFB',
  border: '#E3E8F5',
  white: palette.white,
  red: '#C62828',
  redTint: '#FDECEC',
  unread: '#E24B4A',
  meterTrack: '#263253',
  meterLost: '#5B6B8C',
  court: '#D3DBEC',
  scrim: 'rgba(11,22,51,0.55)',
  onNavyMuted: '#C4CCDE',
  radioOff: '#A9B1C5',
  segOff: '#DCE1EC',
  /** Raised stat card and its pressed (lime, pushed-in) look. */
  statRaised: '-5px -5px 10px #FFFFFF, 6px 6px 13px rgba(38,56,104,0.38), inset 1.5px 1.5px 3px rgba(150,172,232,0.34), inset -2px -2px 5px rgba(0,0,0,0.5)',
  statRaisedOuter: '-5px -5px 10px #FFFFFF, 6px 6px 13px rgba(38,56,104,0.38)',
  statPressed: '-3px -3px 7px #FFFFFF, 3px 3px 7px rgba(38,56,104,0.25), inset 3px 3px 6px rgba(96,116,0,0.5), inset -2px -2px 5px rgba(255,255,255,0.6)',
  statPressedOuter: '-3px -3px 7px #FFFFFF, 3px 3px 7px rgba(38,56,104,0.25)',
  card: '0px 2px 10px rgba(11,22,51,0.05)',
  expandInset: 'inset 0px 2px 4px rgba(4,9,26,0.55), inset 0px -1px 1px rgba(120,146,220,0.28)',
  expandDrop: '0px 4px 10px rgba(11,22,51,0.2)',
  label: '0px 2px 8px rgba(11,22,51,0.14)',
} as const;

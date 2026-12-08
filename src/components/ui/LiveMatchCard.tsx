import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, Ellipse, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { data, groundById, tournamentById, type HomePromo, type Match, type Team } from '@/data';
import { useT } from '@/i18n';
import { colors, fontFamily, jt, lv, shadow } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

/** Live card height (346 in the spec + room for the live details row and bar). */
export const LIVE_CARD_H = 396;
const MAXF = 1.2;

/** Small pulsing dot (static under Reduce Motion). */
export function LiveDot({ size = 7, color = colors.lime }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    v.value = withRepeat(withTiming(0.3, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(v);
  }, [reduced, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

type Side = 'home' | 'away';

const oversLabel = (overs: string) => (overs.endsWith('.0') ? overs.slice(0, -2) : overs);

/** Each side's big number: cricket runs/wickets, football goals, racket sports the current game. */
function sideValue(match: Match, side: Side): { text: string; n: number } {
  const sc = match.score;
  if (sc.kind === 'cricket') {
    const inn = sc[side];
    return inn ? { text: `${inn.runs}/${inn.wickets}`, n: inn.runs } : { text: '–', n: -1 };
  }
  if (sc.kind === 'goals') return { text: String(sc[side]), n: sc[side] };
  const g = sc[side].at(-1) ?? 0;
  return { text: String(g), n: g };
}

/** Short live marker for the pill: "G2" (racket sports), "17.3 OV" (cricket), "67'" (football). */
function liveMarker(match: Match): string | undefined {
  const sc = match.score;
  if (sc.kind === 'sets') return `G${Math.max(sc.home.length, sc.away.length)}`;
  if (sc.kind === 'cricket') {
    const inn = sc[match.live?.activeSide ?? (sc.away ? 'away' : 'home')];
    return inn ? `${oversLabel(inn.overs)} OV` : undefined;
  }
  return match.live?.clock;
}

/** Plain-language score for screen readers. */
function scoreSummary(match: Match, home: Team, away: Team): string {
  const sc = match.score;
  if (sc.kind === 'cricket') {
    const inn = (t: Team, s: Side) => (sc[s] ? `${t.name} ${sc[s]!.runs} for ${sc[s]!.wickets} in ${oversLabel(sc[s]!.overs)} overs` : `${t.name} yet to bat`);
    return `${inn(home, 'home')}. ${inn(away, 'away')}`;
  }
  if (sc.kind === 'goals') return `${home.name} ${sc.home}, ${away.name} ${sc.away}${match.live?.clock ? `, ${match.live.clock}` : ''}`;
  return `${home.name} ${sc.home.join(', ')}. ${away.name} ${sc.away.join(', ')}`;
}

/**
 * Night-time stadium drawn with gradients: sky, two floodlight glows ~33% down
 * near the edges, a dark stand, the pitch from the middle down with faint grass
 * stripes and a small goal on the horizon, then the readability overlay
 * (0.7 → clear by 24% → clear to 46% → 0.55 at 62% → 0.94 at the bottom).
 */
/** Night-venue photos per sport (owner-supplied). Sports without one use the drawn stadium. */
const PHOTO_SHARE = 0.68;
const VENUE_PHOTO: Partial<Record<Match['sport'], number>> = {
  cricket: require('../../../assets/images/live/cricket.jpg') as number,
  football: require('../../../assets/images/live/football.jpg') as number,
  badminton: require('../../../assets/images/live/badminton.jpg') as number,
  pickleball: require('../../../assets/images/live/pickleball.jpg') as number,
  basketball: require('../../../assets/images/live/basketball.jpg') as number,
  cycling: require('../../../assets/images/live/cycling.jpg') as number,
  // assets/images/live/tennis.jpg is stored for when tennis becomes a sport.
};

function StadiumBackdrop({ w, h, id, photo }: { w: number; h: number; id: string; photo?: number }) {
  const horizon = h * 0.5;
  const stripes = 12;
  const drawn = (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lv.skyTop} />
          <Stop offset="1" stopColor={lv.skyBottom} />
        </LinearGradient>
        <LinearGradient id={`${id}pitch`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lv.pitchTop} />
          <Stop offset="1" stopColor={lv.pitchBottom} />
        </LinearGradient>
        <RadialGradient id={`${id}glow`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={lv.light} stopOpacity={0.95} />
          <Stop offset="0.18" stopColor={lv.light} stopOpacity={0.55} />
          <Stop offset="1" stopColor={lv.light} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}shade`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lv.overlay} stopOpacity={0.7} />
          <Stop offset="0.24" stopColor={lv.overlay} stopOpacity={0} />
          <Stop offset="0.46" stopColor={lv.overlay} stopOpacity={0} />
          <Stop offset="0.62" stopColor={lv.overlay} stopOpacity={0.55} />
          <Stop offset="1" stopColor={lv.overlay} stopOpacity={0.94} />
        </LinearGradient>
      </Defs>
      {photo ? null : (
        <>
          <Rect width={w} height={h} fill={`url(#${id}sky)`} />
          {/* stand under the lights */}
          <Rect y={h * 0.38} width={w} height={horizon - h * 0.38} fill={lv.stand} />
          {/* floodlight glows near the left and right edges, ~33% down */}
          <Ellipse cx={w * 0.08} cy={h * 0.33} rx={w * 0.26} ry={h * 0.2} fill={`url(#${id}glow)`} />
          <Ellipse cx={w * 0.92} cy={h * 0.33} rx={w * 0.26} ry={h * 0.2} fill={`url(#${id}glow)`} />
          {/* pitch with faint vertical grass stripes */}
          <Rect y={horizon} width={w} height={h - horizon} fill={`url(#${id}pitch)`} />
          {Array.from({ length: stripes }, (_, i) =>
            i % 2 ? <Rect key={i} x={(w / stripes) * i} y={horizon} width={w / stripes} height={h - horizon} fill={lv.light} opacity={0.035} /> : null,
          )}
          <Line x1={0} y1={horizon} x2={w} y2={horizon} stroke={lv.light} strokeOpacity={0.25} strokeWidth={1} />
          {/* small goal outline in the centre of the horizon */}
          <Path d={`M${w / 2 - 26} ${horizon} V${horizon - 16} H${w / 2 + 26} V${horizon}`} stroke={lv.light} strokeOpacity={0.6} strokeWidth={1.5} fill="none" />
        </>
      )}
      <Rect width={w} height={h} fill={`url(#${id}shade)`} />
    </Svg>
  );
  if (!photo) return drawn;
  // Photo covers the top ~2/3 (wide 16:10 scene stays whole: lights, net/goal), then fades into navy.
  const ph = Math.round(h * PHOTO_SHARE);
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: lv.bg }]} />
      <Image
        source={photo}
        style={{ position: 'absolute', top: 0, left: 0, width: w, height: ph }}
        contentFit="cover"
        contentPosition="top"
        transition={0}
        accessibilityElementsHidden
      />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={`${id}fade`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lv.overlay} stopOpacity={0} />
            <Stop offset="1" stopColor={lv.overlay} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect y={ph * 0.6} width={w} height={ph * 0.4 + 1} fill={`url(#${id}fade)`} />
      </Svg>
      {drawn}
    </>
  );
}

/** One ball of "this over": 4 white, 6 lime, W red, others subtle. */
function Ball({ b }: { b: string }) {
  const w = b.toUpperCase() === 'W';
  const bg = b === '6' ? lv.lime : b === '4' ? lv.text : w ? colors.live : lv.chip;
  const fg = b === '6' || b === '4' ? lv.bg : lv.text;
  return (
    <View style={[styles.ball, { backgroundColor: bg }]}>
      <Text variant="v2SmallBold" style={[styles.ballText, { color: fg }]} maxFontSizeMultiplier={1}>
        {b}
      </Text>
    </View>
  );
}

/** Thin lime / white split bar with labels (win probability, possession). */
function SplitBar({ left, right, pct, label }: { left: Team; right: Team; pct: number; label: string }) {
  return (
    <View style={styles.split} accessibilityLabel={`${label}: ${left.shortName} ${pct}%, ${right.shortName} ${100 - pct}%`}>
      <View style={styles.splitHead}>
        <Text variant="v2SmallBold" style={styles.splitPct} maxFontSizeMultiplier={1}>
          {left.shortName} {pct}%
        </Text>
        <Text variant="v2Small" style={styles.splitLabel} maxFontSizeMultiplier={1}>
          {label}
        </Text>
        <Text variant="v2SmallBold" style={styles.splitPct} maxFontSizeMultiplier={1}>
          {100 - pct}% {right.shortName}
        </Text>
      </View>
      <View style={styles.splitBar}>
        <View style={[styles.splitL, { flex: pct }]} />
        <View style={styles.splitGap} />
        <View style={[styles.splitR, { flex: 100 - pct }]} />
      </View>
    </View>
  );
}

/** Sport-specific detail line under the top row. */
function LiveDetails({ match, home, away }: { match: Match; home: Team; away: Team }) {
  const sc = match.score;
  if (sc.kind === 'cricket') {
    const active = match.live?.activeSide ?? (sc.away ? 'away' : 'home');
    const bat = sc[active];
    const balls = bat
      ? (() => {
          const [o, x] = bat.overs.split('.').map(Number);
          return (o ?? 0) * 6 + (x ?? 0);
        })()
      : 0;
    const crr = bat && balls ? (bat.runs / (balls / 6)).toFixed(2) : undefined;
    const rates = [crr && `CRR ${crr}`, match.live?.secondaryStatus].filter(Boolean).join('  ·  ');
    return (
      <View style={styles.details}>
        <Text variant="v2SmallBold" style={styles.detailText} numberOfLines={1} maxFontSizeMultiplier={1}>
          {rates}
        </Text>
        {!!match.live?.thisOver?.length && (
          <View style={styles.balls} accessibilityLabel={`This over: ${match.live.thisOver.join(', ')}`}>
            {match.live.thisOver.slice(-6).map((b, i) => (
              <Ball key={i} b={b} />
            ))}
          </View>
        )}
      </View>
    );
  }
  if (sc.kind === 'goals') {
    const goal = match.events.filter((e) => e.type === 'goal').sort((x, y) => (parseInt(y.minute, 10) || 0) - (parseInt(x.minute, 10) || 0))[0];
    if (!goal) return null;
    return (
      <View style={styles.details}>
        <Text variant="v2SmallBold" style={styles.detailText} numberOfLines={1} maxFontSizeMultiplier={1}>
          ⚽ {goal.minute} {goal.player ?? goal.text}
          {goal.side ? ` · ${goal.side === 'home' ? home.shortName : away.shortName}` : ''}
        </Text>
      </View>
    );
  }
  // Racket sports: earlier games, e.g. "G1 21–18".
  const done = sc.home.slice(0, -1).map((h, i) => `G${i + 1} ${h}–${sc.away[i] ?? 0}`);
  if (!done.length) return null;
  return (
    <View style={styles.details}>
      {done.map((g) => (
        <View key={g} style={styles.gameChip}>
          <Text variant="v2SmallBold" style={styles.detailText} maxFontSizeMultiplier={1}>
            {g}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Live match card on a night stadium: "LIVE · G2" pill + competition on top,
 * then the live detail line (run rates + this over / last goal / earlier
 * games); at the bottom the stage + key status, the two sides with big scores
 * in a lime-edged panel (leader glows lime), the win-probability / possession
 * bar and the venue. The whole card opens Match Centre; public for guests.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const competition = tr?.shortName ?? tr?.name ?? '';
  const venue = groundById(match.groundId)?.name;
  const marker = liveMarker(match);
  const pill = [t('common.live').toUpperCase(), marker].filter(Boolean).join(' · ');
  const h = sideValue(match, 'home');
  const a = sideValue(match, 'away');
  const lead: Side | undefined = h.n === a.n ? undefined : h.n > a.n ? 'home' : 'away';
  const active = match.live?.activeSide;
  const keyStatus = match.score.kind === 'sets' ? (match.live?.secondaryStatus ?? match.live?.keyStatus) : match.live?.keyStatus;
  const bar = match.live?.statPercentHome;
  const barLabel = match.score.kind === 'cricket' ? 'Win probability' : match.score.kind === 'goals' ? 'Possession' : undefined;
  const longest = Math.max(h.text.length, a.text.length);
  const narrow = width < 340;
  // 64 pt for short scores ("14"); smaller for long cricket scores so they fit.
  const scoreSize = longest <= 2 ? 64 : longest <= 3 ? 54 : narrow ? 34 : 36;
  // Long cricket scores ("168/6") leave less room, so names step down a little.
  const nameStyle = longest >= 4 ? (narrow ? styles.lvNameSm : styles.lvNameMd) : undefined;
  const rawId = useId();
  const id = `st${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const scoreText = (side: Side, v: string) => (
    <Text style={[styles.lvScore, { fontSize: scoreSize, color: lead === side ? lv.lime : lv.text }, lead === side && styles.lvScoreGlow]} maxFontSizeMultiplier={1}>
      {v}
    </Text>
  );
  return (
    <PressableScale
      onPress={() => onPress(match.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${pill}. ${competition}. ${match.stage ?? ''}. ${scoreSummary(match, home, away)}. ${keyStatus ?? ''}. ${venue ?? ''}`}
      accessibilityHint={t('home.matchCentre')}
      style={[styles.lvCard, { width }]}
    >
      <StadiumBackdrop w={width} h={LIVE_CARD_H} id={id} photo={VENUE_PHOTO[match.sport]} />
      <View style={styles.lvContent}>
        <View>
          <View style={styles.lvTop}>
            <View style={styles.lvPill}>
              <View style={styles.lvDot} />
              <Text variant="v2BodyBold" style={styles.lvPillText} numberOfLines={1} maxFontSizeMultiplier={1}>
                {pill}
              </Text>
            </View>
            <Text variant="v2BodyBold" style={styles.lvComp} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {competition}
            </Text>
          </View>
          <LiveDetails match={match} home={home} away={away} />
        </View>

        <View>
          <View style={styles.lvStageRow}>
            {!!match.stage && (
              <Text variant="v2BodyBold" style={styles.lvStage} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {match.stage.toUpperCase()}
              </Text>
            )}
            {!!keyStatus && (
              <Text variant="v2BodyBold" style={styles.lvKey} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {keyStatus}
              </Text>
            )}
          </View>
          <View style={styles.lvRow}>
            <View style={styles.lvNames}>
              {(['home', 'away'] as const).map((side) => (
                <View key={side} style={styles.lvNameRow}>
                  <Text variant="v2BodyBold" style={[styles.lvName, nameStyle]} numberOfLines={1} maxFontSizeMultiplier={1.05}>
                    {(side === 'home' ? home : away).name}
                  </Text>
                  {active === side && (
                    <View style={styles.lvActive} accessibilityLabel={match.score.kind === 'cricket' ? 'batting' : match.score.kind === 'sets' ? 'serving' : 'attacking'} />
                  )}
                </View>
              ))}
            </View>
            {/* Score panel: dark glass with a thin lime edge so the numbers stand out. */}
            <View style={styles.lvScores}>
              {scoreText('home', h.text)}
              {scoreText('away', a.text)}
            </View>
          </View>
          {bar !== undefined && barLabel && <SplitBar left={home} right={away} pct={bar} label={barLabel} />}
          {!!venue && (
            <View style={styles.lvVenueRow}>
              <Text variant="v2Body" style={styles.lvVenue} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {venue}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={lv.lime} />
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
});

const PROMO_PHOTO: Record<HomePromo['photo'], number> = {
  trophy: require('../../../assets/images/cards/trophy.png') as number,
  football: require('../../../assets/photos/live-football.jpg') as number,
  badminton: require('../../../assets/photos/live-badminton.jpg') as number,
  pickleball: require('../../../assets/photos/live-pickleball.jpg') as number,
  cricket: require('../../../assets/photos/live-cricket.jpg') as number,
};

/**
 * Promo / ad creative in the Home carousel (same frame as a live card). Real-ad
 * layout in the advertiser's own colours: brand wordmark + "Ad" label, photo on
 * the right behind a slanted edge, and per kind a date block (event), price
 * with the old price struck through + badge (product), or a promo code (offer).
 */
export const PromoCard = memo(function PromoCard({ promo, width, onPress }: { promo: HomePromo; width: number; onPress: (p: HomePromo) => void }) {
  const c = promo.colors;
  const photoW = Math.round(width * 0.5);
  const cut = 34; // slant of the photo edge
  const a11y = [
    promo.sponsored ? 'Ad' : undefined,
    promo.brand,
    promo.title,
    promo.subtitle,
    promo.date && `${promo.date.day} ${promo.date.month}`,
    promo.fact,
    promo.price && `${promo.price}${promo.unit ?? ''}${promo.was ? `, was ${promo.was}` : ''}`,
    promo.badge,
    promo.code && `code ${promo.code}`,
    promo.cta,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <PressableScale onPress={() => onPress(promo)} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={a11y} style={[styles.card, { width, backgroundColor: c.bg }]}>
      {/* Photo on the right, slanted left edge in the creative's background colour. */}
      <View style={[styles.adPhoto, { width: photoW }]} pointerEvents="none">
        <Image source={PROMO_PHOTO[promo.photo]} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
      </View>
      <Svg width={width} height={LIVE_CARD_H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Polygon points={`0,0 ${width - photoW + cut},0 ${width - photoW},${LIVE_CARD_H} 0,${LIVE_CARD_H}`} fill={c.bg} />
      </Svg>

      {promo.badge && (
        <View style={[styles.badge, { backgroundColor: c.badgeBg ?? c.accent }]} pointerEvents="none">
          <Text variant="v2SmallBold" style={[styles.badgeText, { color: c.badgeFg ?? c.accentFg }]} numberOfLines={2} maxFontSizeMultiplier={1}>
            {promo.badge.replace(' ', '\n')}
          </Text>
        </View>
      )}

      {promo.kind === 'event' && promo.date && (
        <View style={[styles.dateBlock, styles.dateStamp, { backgroundColor: c.accent }]} pointerEvents="none">
          <Text variant="v2BodyBold" style={[styles.dateDay, { color: c.accentFg }]} maxFontSizeMultiplier={1}>
            {promo.date.day}
          </Text>
          <Text variant="v2SmallBold" style={[styles.dateMonth, { color: c.accentFg }]} maxFontSizeMultiplier={1}>
            {promo.date.month}
          </Text>
        </View>
      )}

      <View style={[styles.adBody, { width: width - photoW + 8 }]}>
        <View style={styles.adHead}>
          <Text variant="v2SmallBold" numberOfLines={1} style={[styles.brand, { color: c.fg }]} maxFontSizeMultiplier={1}>
            {promo.brand}
          </Text>
          {promo.sponsored && (
            <View style={[styles.adChip, { borderColor: c.fg }]}>
              <Text variant="v2SmallBold" style={[styles.adChipText, { color: c.fg }]} maxFontSizeMultiplier={1}>
                Ad
              </Text>
            </View>
          )}
        </View>

        <Text variant="v2BodyBold" numberOfLines={2} style={[styles.adTitle, width < 345 && styles.adTitleNarrow, { color: c.fg }]} maxFontSizeMultiplier={MAXF}>
          {promo.title}
        </Text>
        <Text variant="v2Body" numberOfLines={1} style={[styles.adSub, { color: c.fg }]} maxFontSizeMultiplier={MAXF}>
          {promo.subtitle}
        </Text>

        <View style={styles.flex} />
        {promo.kind === 'product' && promo.price && (
          <View style={styles.priceRow}>
            <Text variant="v2BodyBold" style={[styles.price, { color: c.fg }]} maxFontSizeMultiplier={1}>
              {promo.price}
              {!!promo.unit && (
                <Text variant="v2BodyBold" style={[styles.unit, { color: c.fg }]}>
                  {promo.unit}
                </Text>
              )}
            </Text>
            {promo.was && (
              <Text variant="v2Small" style={[styles.was, { color: c.fg }]} maxFontSizeMultiplier={1}>
                {promo.was}
              </Text>
            )}
          </View>
        )}
        {promo.kind === 'offer' && promo.code && (
          <View style={[styles.code, { borderColor: c.accent }]}>
            <Text variant="v2SmallBold" style={[styles.codeText, { color: c.accent }]} numberOfLines={1} maxFontSizeMultiplier={1}>
              CODE {promo.code}
            </Text>
          </View>
        )}
        {promo.kind === 'event' && promo.fact && (
          <Text variant="v2BodyBold" numberOfLines={1} style={[styles.fact, { color: c.accent }]} maxFontSizeMultiplier={MAXF}>
            {promo.fact}
          </Text>
        )}
        <View style={[styles.adCta, { backgroundColor: c.accent }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text variant="v2BodyBold" style={[styles.adCtaText, { color: c.accentFg }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {promo.cta} →
          </Text>
        </View>
      </View>
    </PressableScale>
  );
});

/** Loading placeholder: same size and shape as the scoreboard card. */
export function LiveCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.lvCard, styles.lvSkel, { width }]}>
      <View style={styles.lvContent}>
        <View style={styles.lvTop}>
          <Skeleton tone="navy" width={110} height={36} r={18} />
          <Skeleton tone="navy" width={100} height={14} />
        </View>
        <View>
          <Skeleton tone="navy" width={90} height={12} />
          <Skeleton tone="navy" width="70%" height={64} r={10} style={styles.lvSkelGap} />
          <Skeleton tone="navy" width={140} height={14} style={styles.lvSkelGap} />
        </View>
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  lvCard: {
    height: LIVE_CARD_H,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: lv.bg,
    borderWidth: 1,
    borderColor: lv.border,
    boxShadow: `0px 18px 40px ${lv.shadow}`,
  },
  lvSkel: { backgroundColor: lv.skyBottom },
  lvSkelGap: { marginTop: 10 },
  lvContent: { flex: 1, padding: 20, justifyContent: 'space-between' },
  lvTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  lvPill: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, borderRadius: 18, backgroundColor: lv.lime16, paddingHorizontal: 14, flexShrink: 0 },
  lvDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: lv.lime, boxShadow: `0px 0px 8px ${lv.limeGlow}` },
  lvPillText: { color: lv.lime, fontSize: 15, lineHeight: 18 },
  lvComp: { color: lv.comp, fontSize: 15, lineHeight: 18, fontFamily: fontFamily.bodySemiBold, flexShrink: 1, textAlign: 'right' },
  lvStage: { color: lv.meta, fontSize: 14, lineHeight: 18, letterSpacing: 0.56, fontFamily: fontFamily.bodySemiBold, flexShrink: 0, textShadowColor: lv.overlay, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  lvStageRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2 },
  lvKey: { color: lv.lime, fontSize: 14, lineHeight: 18, marginLeft: 'auto', flexShrink: 1, textShadowColor: lv.overlay, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  lvNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lvActive: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime },
  lvScoreGlow: { textShadowColor: lv.limeGlow, textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  details: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  detailText: { color: lv.comp, fontSize: 12.5, lineHeight: 16, flexShrink: 1, textShadowColor: lv.overlay, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  balls: { flexDirection: 'row', gap: 4, marginLeft: 'auto' },
  ball: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  ballText: { fontSize: 10, lineHeight: 12 },
  gameChip: { height: 24, borderRadius: 12, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: lv.chip },
  split: { marginTop: 10 },
  splitHead: { flexDirection: 'row', alignItems: 'center' },
  splitPct: { color: lv.text, fontSize: 11, lineHeight: 14 },
  splitLabel: { color: lv.meta, flex: 1, textAlign: 'center', fontSize: 10.5, lineHeight: 14 },
  splitBar: { flexDirection: 'row', height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 4 },
  splitGap: { width: 2 },
  splitL: { backgroundColor: lv.lime },
  splitR: { backgroundColor: lv.text },
  lvRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  lvNames: { flex: 1, minWidth: 0 },
  lvName: { color: lv.text, fontSize: 25, lineHeight: 32 },
  lvNameMd: { fontSize: 21, lineHeight: 28 },
  lvNameSm: { fontSize: 18, lineHeight: 26 },
  lvScores: { alignItems: 'flex-end', backgroundColor: lv.panel, borderWidth: 1, borderColor: lv.panelBorder, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 4 },
  lvScore: { fontFamily: fontFamily.bodyBlack, lineHeight: 60, letterSpacing: -1.5, textAlign: 'right' },
  lvVenueRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 },
  lvVenue: { color: lv.meta, fontSize: 15, lineHeight: 20, flexShrink: 1 },
  flex: { flex: 1 },
  card: {
    height: LIVE_CARD_H,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.blueDeep,
    borderWidth: 1,
    borderColor: jt.edgeSoft,
    borderTopColor: jt.edgeLight, // light on the top edge = raised card
    boxShadow: shadow.projected,
  },
  skel: { backgroundColor: colors.blueDeep },
  content: { flex: 1, padding: 16 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.overlayBlue,
    borderRadius: 99,
    paddingHorizontal: 12,
    height: 28,
    maxWidth: '100%',
  },
  tagText: { letterSpacing: 1, flexShrink: 1 },
  adPhoto: { position: 'absolute', right: 0, top: 0, bottom: 0 },
  adBody: { flex: 1, padding: 16 },
  adHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brand: { fontSize: 11, lineHeight: 14, letterSpacing: 1.4, flexShrink: 1 },
  adChip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, height: 16, justifyContent: 'center', opacity: 0.85 },
  adChipText: { fontSize: 9.5, lineHeight: 12 },
  dateBlock: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center' },
  dateStamp: { position: 'absolute', top: 12, right: 12, boxShadow: `0px 4px 10px ${colors.shadowBlue}` },
  dateDay: { fontSize: 18, lineHeight: 20, fontFamily: fontFamily.bodyBlack },
  dateMonth: { fontSize: 10, lineHeight: 12, letterSpacing: 1.2 },
  adTitle: { fontSize: 19, lineHeight: 22, marginTop: 8, fontFamily: fontFamily.bodyHeavy },
  adTitleNarrow: { fontSize: 16.5, lineHeight: 20 },
  adSub: { fontSize: 12.5, lineHeight: 16, marginTop: 3, opacity: 0.9 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  price: { fontSize: 22, lineHeight: 26, fontFamily: fontFamily.bodyBlack },
  unit: { fontSize: 13, opacity: 0.85 },
  was: { fontSize: 13, textDecorationLine: 'line-through', opacity: 0.75 },
  code: { alignSelf: 'flex-start', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 8, paddingHorizontal: 8, height: 26, justifyContent: 'center', marginBottom: 8 },
  codeText: { fontSize: 11.5, letterSpacing: 1 },
  fact: { fontSize: 14, marginBottom: 8 },
  adCta: { alignSelf: 'flex-start', height: 38, borderRadius: 19, paddingHorizontal: 18, justifyContent: 'center' },
  adCtaText: { fontSize: 14 },
  badge: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
    boxShadow: `0px 4px 10px ${colors.shadowBlue}`,
  },
  badgeText: { fontSize: 12, lineHeight: 13, textAlign: 'center', fontFamily: fontFamily.bodyBlack },
  line: { marginTop: 4 },
  liveCard: { backgroundColor: colors.blue },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  event2: { flex: 1, minWidth: 0 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.live, borderRadius: 6, paddingHorizontal: 7, height: 22 },
  liveBadgeText: { fontSize: 10.5, letterSpacing: 1 },
  board: { flex: 1, marginTop: 10, gap: 6 },
  dim: { opacity: 0.72 },
  cRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 30 },
  cName: { flex: 1, minWidth: 0 },
  batDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  cScore: { fontSize: 22, lineHeight: 26 },
  cOvers: { fontSize: 11, minWidth: 34 },
  overRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  rates: { flex: 1, fontSize: 11 },
  ball6: { backgroundColor: colors.lime },
  ball4: { backgroundColor: colors.surface },
  ballW: { backgroundColor: colors.live },
  ballDot: { backgroundColor: colors.onBlueFaint },
  fRow: { flexDirection: 'row', alignItems: 'center' },
  fSide: { flex: 1, alignItems: 'center', gap: 4 },
  fName: { fontSize: 12.5, lineHeight: 15 },
  fMid: { alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  fScore: { fontSize: 30, lineHeight: 34 },
  clock: { backgroundColor: colors.onBlueFaint, borderRadius: 6, paddingHorizontal: 6, height: 18, justifyContent: 'center' },
  clockText: { fontSize: 11 },
  event: { fontSize: 11 },
  prevGame: { width: 22, textAlign: 'center', fontSize: 13 },
  curGame: { minWidth: 30, height: 26, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.onBlueFaint, paddingHorizontal: 4 },
  curGameLead: { backgroundColor: colors.lime },
  curGameText: { fontSize: 18, lineHeight: 22 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.onBlueFaint, paddingTop: 8, marginTop: 6 },
  mc: { fontSize: 12.5 },
  footWhite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    marginHorizontal: -16,
    marginBottom: -16,
    marginTop: 8,
    paddingHorizontal: 16,
    height: 46,
  },
  mcPill: { height: 30, borderRadius: 15, backgroundColor: colors.lime, paddingHorizontal: 12, justifyContent: 'center' },
  bottom: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { height: 44, borderRadius: 22, backgroundColor: colors.lime, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 15 },
  status: { flex: 1, minWidth: 0 },
});

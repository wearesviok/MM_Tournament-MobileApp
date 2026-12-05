import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Polygon } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { data, tournamentById, type HomePromo, type Match, type Team } from '@/data';
import { useT } from '@/i18n';
import { colors, fontFamily, jt, shadow } from '@/theme';
import { PhotoBackdrop, SPORT_PHOTO } from './PhotoBackdrop';
import { SportIcon } from './SportIcon';
import { TeamCrest } from './TeamCrest';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export const LIVE_CARD_H = 236;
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

const ballsOf = (overs: string) => {
  const [o, b] = overs.split('.').map(Number);
  return (o ?? 0) * 6 + (b ?? 0);
};
const oversLabel = (overs: string) => (overs.endsWith('.0') ? overs.slice(0, -2) : overs);

/** Live "LIVE" badge: red pill, pulsing white dot (like a broadcast score bug). */
function LiveBadge({ label }: { label: string }) {
  return (
    <View style={styles.liveBadge}>
      <LiveDot size={6} color={colors.surface} />
      <Text variant="v2SmallBold" color="onBlue" style={styles.liveBadgeText} maxFontSizeMultiplier={1}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

/** Two-colour split bar (win probability / possession). */
function SplitBar({ left, right, pct, label }: { left: Team; right: Team; pct: number; label: string }) {
  return (
    <View accessibilityLabel={`${label}: ${left.shortName} ${pct}%, ${right.shortName} ${100 - pct}%`}>
      <View style={styles.splitHead}>
        <Text variant="v2SmallBold" color="onBlue" style={styles.splitPct} maxFontSizeMultiplier={1}>
          {left.shortName} {pct}%
        </Text>
        <Text variant="v2Small" color="onBlueSoft" style={styles.splitLabel} maxFontSizeMultiplier={1}>
          {label}
        </Text>
        <Text variant="v2SmallBold" color="onBlue" style={styles.splitPct} maxFontSizeMultiplier={1}>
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

/** One ball of "this over": 4 white, 6 lime, W red, others subtle. */
function Ball({ b }: { b: string }) {
  const tone = b === '6' ? styles.ball6 : b === '4' ? styles.ball4 : b.toUpperCase() === 'W' ? styles.ballW : styles.ballDot;
  const fg = b === '6' || b === '4' ? 'ink' : 'onBlue';
  return (
    <View style={[styles.ball, tone]}>
      <Text variant="v2SmallBold" color={fg} style={styles.ballText} maxFontSizeMultiplier={1}>
        {b}
      </Text>
    </View>
  );
}

function CricketBoard({ match, home, away }: { match: Match; home: Team; away: Team }) {
  const sc = match.score.kind === 'cricket' ? match.score : undefined;
  if (!sc) return null;
  const active = match.live?.activeSide ?? (sc.away ? 'away' : 'home');
  const row = (team: Team, side: Side) => {
    const inn = sc[side];
    const on = side === active;
    return (
      <View style={[styles.cRow, !on && styles.dim]}>
        <TeamCrest team={team} size={26} />
        <Text variant="v2BodyBold" color="onBlue" numberOfLines={1} style={styles.cName} maxFontSizeMultiplier={MAXF}>
          {team.name}
        </Text>
        {on && <View style={styles.batDot} accessibilityLabel="batting" />}
        <Text variant="v2Digit" color={on ? 'lime' : 'onBlue'} style={styles.cScore} maxFontSizeMultiplier={1}>
          {inn ? `${inn.runs}/${inn.wickets}` : 'Yet to bat'}
        </Text>
        {inn && (
          <Text variant="v2Small" color="onBlueSoft" style={styles.cOvers} maxFontSizeMultiplier={1}>
            ({oversLabel(inn.overs)})
          </Text>
        )}
      </View>
    );
  };
  const bat = sc[active];
  const crr = bat && ballsOf(bat.overs) ? (bat.runs / (ballsOf(bat.overs) / 6)).toFixed(2) : undefined;
  const rates = [crr && `CRR ${crr}`, match.live?.secondaryStatus].filter(Boolean).join('  ·  ');
  return (
    <>
      {row(home, 'home')}
      {row(away, 'away')}
      <View style={styles.overRow}>
        <Text variant="v2Small" color="onBlueSoft" numberOfLines={1} style={styles.rates} maxFontSizeMultiplier={1}>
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
      {match.live?.statPercentHome !== undefined && <SplitBar left={home} right={away} pct={match.live.statPercentHome} label="Win probability" />}
    </>
  );
}

function FootballBoard({ match, home, away }: { match: Match; home: Team; away: Team }) {
  const sc = match.score.kind === 'goals' ? match.score : undefined;
  if (!sc) return null;
  // Latest goal by match minute (events may be stored in either order).
  const goal = match.events.filter((e) => e.type === 'goal').sort((x, y) => (parseInt(y.minute, 10) || 0) - (parseInt(x.minute, 10) || 0))[0];
  const side = (team: Team) => (
    <View style={styles.fSide}>
      <TeamCrest team={team} size={34} />
      <Text variant="v2BodyBold" color="onBlue" numberOfLines={1} align="center" style={styles.fName} maxFontSizeMultiplier={MAXF}>
        {team.name}
      </Text>
    </View>
  );
  return (
    <>
      <View style={styles.fRow}>
        {side(home)}
        <View style={styles.fMid}>
          <Text variant="v2Digit" color="onBlue" style={styles.fScore} maxFontSizeMultiplier={1}>
            {sc.home} – {sc.away}
          </Text>
          {!!match.live?.clock && (
            <View style={styles.clock}>
              <Text variant="v2SmallBold" color="lime" style={styles.clockText} maxFontSizeMultiplier={1}>
                {match.live.clock}
              </Text>
            </View>
          )}
        </View>
        {side(away)}
      </View>
      {goal && (
        <Text variant="v2Small" color="onBlueSoft" numberOfLines={1} style={styles.event} maxFontSizeMultiplier={1}>
          ⚽ {goal.minute} {goal.player ?? goal.text}
          {goal.side ? ` · ${goal.side === 'home' ? home.shortName : away.shortName}` : ''}
        </Text>
      )}
      {match.live?.statPercentHome !== undefined && <SplitBar left={home} right={away} pct={match.live.statPercentHome} label="Possession" />}
    </>
  );
}

function SetsBoard({ match, home, away }: { match: Match; home: Team; away: Team }) {
  const sc = match.score.kind === 'sets' ? match.score : undefined;
  if (!sc) return null;
  const n = Math.max(sc.home.length, sc.away.length);
  const row = (team: Team, side: Side) => {
    const games = sc[side];
    const other = sc[side === 'home' ? 'away' : 'home'];
    const cur = games.at(-1) ?? 0;
    const serving = match.live?.activeSide === side;
    return (
      <View style={styles.cRow}>
        <TeamCrest team={team} size={26} />
        <Text variant="v2BodyBold" color="onBlue" numberOfLines={1} style={styles.cName} maxFontSizeMultiplier={MAXF}>
          {team.name}
        </Text>
        {serving && <View style={styles.batDot} accessibilityLabel="serving" />}
        {games.slice(0, -1).map((g, i) => (
          <Text key={i} variant="v2BodyBold" color={g > (other[i] ?? 0) ? 'onBlue' : 'onBlueSoft'} style={styles.prevGame} maxFontSizeMultiplier={1}>
            {g}
          </Text>
        ))}
        <View style={[styles.curGame, cur >= (other.at(-1) ?? 0) && styles.curGameLead]}>
          <Text variant="v2Digit" color={cur >= (other.at(-1) ?? 0) ? 'ink' : 'onBlue'} style={styles.curGameText} maxFontSizeMultiplier={1}>
            {cur}
          </Text>
        </View>
      </View>
    );
  };
  return (
    <>
      {row(home, 'home')}
      {row(away, 'away')}
      <Text variant="v2Small" color="onBlueSoft" numberOfLines={1} style={styles.event} maxFontSizeMultiplier={1}>
        Game {n}
        {match.live?.secondaryStatus ? `  ·  ${match.live.secondaryStatus}` : ''}
      </Text>
    </>
  );
}

/**
 * Live scoreboard card, styled like a broadcast score bug: red LIVE badge,
 * stage + tournament, sport-specific board (cricket innings + run rates +
 * this over + win probability; football centre score + clock + last goal +
 * possession; racket sports previous games + current game), and the key status
 * with "Match centre". The whole card opens Match Centre; public for guests.
 */
export const LiveMatchCard = memo(function LiveMatchCard({ match, width, onPress }: { match: Match; width: number; onPress: (id: string) => void }) {
  const { t } = useT();
  const home = data.getTeam(match.homeTeamId);
  const away = data.getTeam(match.awayTeamId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const event = [match.stage, tr?.shortName ?? tr?.name].filter(Boolean).join(' · ');
  const status = match.live?.keyStatus ?? match.statusText;
  const summary = scoreSummary(match, home, away);
  return (
    <PressableScale
      onPress={() => onPress(match.id)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${t('common.live')}. ${event}. ${summary}. ${status}`}
      accessibilityHint={t('home.matchCentre')}
      style={[styles.card, styles.liveCard, { width }]}
    >
      <PhotoBackdrop photo={SPORT_PHOTO[match.sport]} stops={[0.88, 0.92, 0.97]} leftShade={0.2} tint={colors.blue} />
      <View style={styles.content}>
        <View style={styles.head}>
          <LiveBadge label={t('common.live')} />
          <Text variant="v2SmallBold" color="onBlueSoft" numberOfLines={1} style={styles.event2} maxFontSizeMultiplier={1.1}>
            {event}
          </Text>
          <SportIcon sport={match.sport} size={16} color="lime" />
        </View>

        <View style={styles.board}>
          {match.score.kind === 'cricket' ? (
            <CricketBoard match={match} home={home} away={away} />
          ) : match.score.kind === 'goals' ? (
            <FootballBoard match={match} home={home} away={away} />
          ) : (
            <SetsBoard match={match} home={home} away={away} />
          )}
        </View>

        {/* White footer strip: key status in navy + lime Match centre pill. */}
        <View style={styles.footWhite}>
          <Text variant="v2BodyBold" color="blue" numberOfLines={1} style={styles.status} maxFontSizeMultiplier={MAXF}>
            {status}
          </Text>
          <View style={styles.mcPill}>
            <Text variant="v2SmallBold" color="onLime" style={styles.mc} maxFontSizeMultiplier={1.1}>
              {t('home.matchCentre')} ›
            </Text>
          </View>
        </View>
      </View>
    </PressableScale>
  );
});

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
  const a11y = [promo.sponsored ? 'Ad' : undefined, promo.brand, promo.title, promo.subtitle, promo.date && `${promo.date.day} ${promo.date.month}`, promo.fact, promo.price && `${promo.price}${promo.unit ?? ''}${promo.was ? `, was ${promo.was}` : ''}`, promo.badge, promo.code && `code ${promo.code}`, promo.cta]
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
    <SkeletonGroup style={[styles.card, styles.skel, { width }]}>
      <View style={styles.content}>
        <Skeleton tone="navy" width={170} height={22} r={6} />
        <View style={styles.board}>
          <Skeleton tone="navy" width="100%" height={30} r={8} />
          <Skeleton tone="navy" width="100%" height={30} r={8} />
          <Skeleton tone="navy" width="70%" height={14} />
          <Skeleton tone="navy" width="100%" height={20} r={4} />
        </View>
        <View style={styles.foot}>
          <Skeleton tone="navy" width="55%" height={14} />
        </View>
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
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
  badge: { position: 'absolute', right: 12, top: 12, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }], boxShadow: `0px 4px 10px ${colors.shadowBlue}` },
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
  balls: { flexDirection: 'row', gap: 3 },
  ball: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  ball6: { backgroundColor: colors.lime },
  ball4: { backgroundColor: colors.surface },
  ballW: { backgroundColor: colors.live },
  ballDot: { backgroundColor: colors.onBlueFaint },
  ballText: { fontSize: 9.5, lineHeight: 11 },
  splitHead: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  splitPct: { fontSize: 10.5 },
  splitLabel: { flex: 1, textAlign: 'center', fontSize: 10 },
  splitBar: { flexDirection: 'row', height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 3 },
  splitGap: { width: 2 },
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
  footWhite: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, marginHorizontal: -16, marginBottom: -16, marginTop: 8, paddingHorizontal: 16, height: 46 },
  mcPill: { height: 30, borderRadius: 15, backgroundColor: colors.lime, paddingHorizontal: 12, justifyContent: 'center' },
  splitL: { backgroundColor: colors.lime },
  splitR: { backgroundColor: colors.surface },
  bottom: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { height: 44, borderRadius: 22, backgroundColor: colors.lime, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 15 },
  status: { flex: 1, minWidth: 0 },
});

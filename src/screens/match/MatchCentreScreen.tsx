import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Crest, PHOTO_POSITION, venuePhoto } from '@/components/live/LiveMatchCard';
import { toLiveCardModel, type LiveCardModel } from '@/components/live/liveCardModel';
import { boardSides, initialsOf, momentsOf, roleOf, shareText, situationOf, updatedAgo, type BoardSide, type Moment } from '@/components/live/matchCentreModel';
import { useShareText } from '@/components/live/useShareText';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { data, groundById, tournamentById, useAsync, type Match } from '@/data';
import { useT } from '@/i18n';
import { PressScale, T } from '@/screens/onboarding/kit';
import { useLoginGate, useOpenTournament } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { ch, fontFamily, lv } from '@/theme';

type Tab = 'live' | 'teams' | 'info';
type IconName = ComponentProps<typeof Ionicons>['name'];

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

/** Photo, the dark layer that keeps the score readable, and whatever sits on top. */
function Hero({ sport, children }: { sport?: Match['sport']; children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const id = `mc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[styles.hero, { paddingTop: top + 12 }]}>
      {sport && (
        <>
          <Image source={venuePhoto(sport)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} accessible={false} />
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={lv.overlay} stopOpacity={0.82} />
                  <Stop offset="0.35" stopColor={lv.overlay} stopOpacity={0.45} />
                  <Stop offset="0.68" stopColor={lv.overlay} stopOpacity={0.93} />
                  <Stop offset="1" stopColor={lv.overlay} stopOpacity={0.97} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${id})`} />
            </Svg>
          </View>
        </>
      )}
      {children}
    </View>
  );
}

function TopBar({ title, sub, onShare }: { title: string; sub?: string; onShare?: () => void }) {
  const { t } = useT();
  return (
    <View style={styles.topBar}>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.roundBtn}>
        <Ionicons name="chevron-back" size={22} color={lv.text} />
      </Pressable>
      <View style={styles.titleCol}>
        <T size={16} w={800} color={lv.text} align="center" numberOfLines={1} accessibilityRole="header">
          {title}
        </T>
        {!!sub && (
          <T size={12} color={lv.text75} align="center" numberOfLines={1} style={styles.mt2}>
            {sub}
          </T>
        )}
      </View>
      {onShare ? (
        <Pressable onPress={onShare} accessibilityRole="button" accessibilityLabel={t('match.share')} style={styles.roundBtn}>
          <Ionicons name="share-social-outline" size={20} color={lv.text} />
        </Pressable>
      ) : (
        <View style={styles.roundSpace} />
      )}
    </View>
  );
}

function TeamRow({ s, big, dim, wrap }: { s: BoardSide; big: boolean; dim: boolean; wrap?: boolean }) {
  return (
    <View style={[styles.teamRow, dim && styles.dim]}>
      <Crest t={s} size={36} />
      <View style={styles.flex}>
        <T size={17} w={800} color={lv.text} numberOfLines={wrap ? 2 : 1}>
          {s.name}
        </T>
        {!!(s.sub || s.status) && (
          <T size={12} color={lv.text75} style={styles.mt2} numberOfLines={wrap ? 2 : 1}>
            {s.sub}
            {!!s.sub && !!s.status && ' · '}
            {!!s.status && (
              <T size={12} w={700} color={lv.lime}>
                {s.status}
              </T>
            )}
          </T>
        )}
      </View>
      {s.games !== undefined && (
        <T size={16} w={800} color={lv.text75} maxFontSizeMultiplier={1.1}>
          {s.games} ·
        </T>
      )}
      {!!s.score && (
        <T size={big ? 34 : 22} color={s.active ? lv.lime : lv.text} maxFontSizeMultiplier={1.1} style={styles.score}>
          {s.score}
        </T>
      )}
    </View>
  );
}

/** Both teams with their scores and the situation strip, on navy or over a video. `compact` leaves out the chase bar. */
export function ScoreLines({ match, card, sides, compact }: { match: Match; card: LiveCardModel; sides: [BoardSide, BoardSide]; compact?: boolean }) {
  const strip = situationOf(match, card);
  const [a, b] = sides;
  // Cricket's other innings is smaller; every other sport compares two equal numbers.
  const small = match.sport === 'cricket';
  return (
    <View accessible accessibilityLabel={card.a11y}>
      <TeamRow s={a} big dim={false} wrap={compact} />
      {!compact && card.chase && (
        <View style={styles.chase}>
          <View style={styles.between}>
            <T size={12} w={700} color={lv.lime}>
              {card.chase.runs}
            </T>
            <T size={12} w={700} color={lv.text85}>
              Target {card.chase.target}
            </T>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(100, (card.chase.runs / card.chase.target) * 100)}%` }]} />
          </View>
        </View>
      )}
      <TeamRow s={b} big={!small} dim={a.active && !b.active} wrap={compact} />
      {strip && (
        <View style={styles.strip}>
          <T size={12} w={700} color={lv.text75} upper style={styles.stripLabel}>
            {strip.label}
          </T>
          <T size={14} w={700} color={lv.lime} align="right" style={styles.flex}>
            {strip.text}
          </T>
        </View>
      )}
    </View>
  );
}

function Scoreboard({ match, card, sides, onShare }: { match: Match; card: LiveCardModel; sides: [BoardSide, BoardSide]; onShare: () => void }) {
  const { t } = useT();
  const live = card.status === 'live';
  const badge = live ? [t('common.live'), card.clock].filter(Boolean).join(' · ') : card.status === 'finished' ? t('match.finished') : t('match.upcoming');
  return (
    <Hero sport={match.sport}>
      <TopBar title={card.tournamentName || match.stage || t('match.title')} sub={card.tournamentName ? match.stage : undefined} onShare={onShare} />
      <View style={styles.badgeRow}>
        <View style={[styles.badge, !live && styles.badgeOff]}>
          {live && <View style={styles.badgeDot} />}
          <T size={13} w={700} color={live ? lv.lime : lv.text}>
            {badge}
          </T>
        </View>
        {!!card.rates && (
          <T size={12} w={700} color={lv.text85} align="right" numberOfLines={1} style={styles.flex}>
            {card.rates}
          </T>
        )}
      </View>
      <ScoreLines match={match} card={card} sides={sides} />
    </Hero>
  );
}

function Ball({ v }: { v: string }) {
  const k = v.toUpperCase();
  const bg = k === '6' ? lv.lime : k === '4' ? ch.navy : k === 'W' ? ch.red : ch.navyTint;
  return (
    <View style={[styles.ball, { backgroundColor: bg }]}>
      <T size={15} w={800} color={k === '4' || k === 'W' ? ch.white : ch.navy} maxFontSizeMultiplier={1.1}>
        {v}
      </T>
    </View>
  );
}

function MomentIcon({ icon }: { icon: Moment['icon'] }) {
  const text = (v: string, bg: string, fg: string) => (
    <View style={[styles.momentIcon, { backgroundColor: bg }]}>
      <T size={13} w={900} color={fg} maxFontSizeMultiplier={1.1}>
        {v}
      </T>
    </View>
  );
  if (icon === 'four') return text('4', ch.navy, ch.white);
  if (icon === 'six') return text('6', lv.lime, ch.navy);
  if (icon === 'wicket') return text('W', ch.redTint, ch.danger);
  if (icon === 'yellow' || icon === 'red')
    return (
      <View style={[styles.momentIcon, { backgroundColor: ch.navyTint }]}>
        <View style={[styles.cardShape, { backgroundColor: icon === 'red' ? ch.red : lv.yellow }]} />
      </View>
    );
  const name: IconName = icon === 'goal' ? 'football' : icon === 'sub' ? 'swap-horizontal' : icon === 'point' ? 'flash-outline' : 'flag-outline';
  return (
    <View style={[styles.momentIcon, { backgroundColor: icon === 'goal' ? lv.lime : ch.navyTint }]}>
      <Ionicons name={name} size={17} color={ch.navy} />
    </View>
  );
}

/** Recent balls and key moments. Also shown under the half-screen live video. */
export function LiveTab({ match, card }: { match: Match; card: LiveCardModel }) {
  const { t } = useT();
  const [now, setNow] = useState(() => Date.now());
  const live = card.status === 'live';
  useEffect(() => {
    if (!live) return;
    const h = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(h);
  }, [live]);
  const balls = card.recentEvents.flatMap((e) => (e.kind === 'ball' ? [e.value] : []));
  const moments = momentsOf(match);
  const names = { home: data.getTeam(match.homeTeamId).name, away: data.getTeam(match.awayTeamId).name };
  const updated = live ? (
    <T size={13} color={ch.muted}>
      {updatedAgo(match.lastUpdated, now)}
    </T>
  ) : null;
  return (
    <>
      {balls.length > 0 && (
        <View style={styles.card}>
          <View style={[styles.between, styles.cardHead]}>
            <T size={17} w={800} color={ch.navy} accessibilityRole="header">
              {t('match.recentBalls')}
            </T>
            {updated}
          </View>
          <View style={styles.balls} accessible accessibilityLabel={`${t('match.recentBalls')}: ${balls.map((b) => (b.toUpperCase() === 'W' ? 'wicket' : b)).join(', ')}`}>
            {balls.map((b, i) => (
              <Ball key={i} v={b} />
            ))}
          </View>
        </View>
      )}
      {moments.length === 0 ? (
        <EmptyState icon="time-outline" title={t('match.noMoments')} body={t('match.noMomentsBody')} />
      ) : (
        <View style={styles.card}>
          <View style={[styles.between, styles.cardHead]}>
            <T size={17} w={800} color={ch.navy} accessibilityRole="header">
              {t('match.keyMoments')}
            </T>
            {balls.length === 0 && updated}
          </View>
          {moments.map((m) => {
            // The team line helps where the text names only a player.
            const under = m.side && match.score.kind === 'goals' ? [names[m.side], m.scoreAfter].filter(Boolean).join(' · ') : '';
            return (
              <View key={m.id} style={[styles.row, styles.line]} accessible accessibilityLabel={[m.time, m.lead, m.rest, under].filter(Boolean).join(' ')}>
                <T size={13} w={800} color={ch.muted} style={styles.time}>
                  {m.time}
                </T>
                <MomentIcon icon={m.icon} />
                <View style={styles.flex}>
                  <T size={14} lh={19} color={ch.navy}>
                    {!!m.lead && (
                      <T size={14} w={800} color={ch.navy}>
                        {m.lead}{' '}
                      </T>
                    )}
                    {m.rest}
                  </T>
                  {!!under && (
                    <T size={13} color={ch.muted} style={styles.mt2}>
                      {under}
                    </T>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}

function TeamsTab({ match, sides }: { match: Match; sides: [BoardSide, BoardSide] }) {
  const { t } = useT();
  const l = match.lineups;
  if (!l || (!l.home.length && !l.away.length)) return <EmptyState icon="people-outline" title={t('match.noTeams')} body={t('match.noTeamsBody')} />;
  return (
    <View style={styles.teams}>
      {sides.map((s) => (
        <View key={s.side} style={[styles.card, styles.teamCard]}>
          <View style={styles.teamHead}>
            <Crest t={s} size={32} />
            <T size={14} lh={17} w={800} color={ch.navy} numberOfLines={2} style={styles.flex} accessibilityRole="header">
              {s.name}
            </T>
          </View>
          {l[s.side].map((p) => (
            <View key={p.name} style={[styles.player, styles.line]} accessible accessibilityLabel={[p.name, roleOf(p)].filter(Boolean).join(', ')}>
              {/* Initials only: many players are minors, so no photos here. */}
              <View style={[styles.avatar, { backgroundColor: s.color }]}>
                <T size={11} w={700} color={ch.white} maxFontSizeMultiplier={1.1}>
                  {initialsOf(p.name)}
                </T>
              </View>
              <View style={styles.flex}>
                <T size={14} w={700} color={ch.navy} numberOfLines={1}>
                  {p.name}
                </T>
                {!!roleOf(p) && (
                  <T size={12} color={ch.muted} numberOfLines={1}>
                    {roleOf(p)}
                  </T>
                )}
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function InfoRow({ icon, title, sub, first, trailing, onPress, a11y }: { icon: IconName; title: string; sub: string; first?: boolean; trailing?: ReactNode; onPress?: () => void; a11y?: string }) {
  const body = (
    <>
      <View style={[styles.momentIcon, { backgroundColor: ch.navyTint }]}>
        <Ionicons name={icon} size={17} color={ch.navy} />
      </View>
      <View style={styles.flex}>
        <T size={14} lh={19} w={800} color={ch.navy}>
          {title}
        </T>
        {!!sub && (
          <T size={13} color={ch.muted} style={styles.mt2}>
            {sub}
          </T>
        )}
      </View>
      {trailing}
    </>
  );
  const style = [styles.row, styles.infoRow, !first && styles.line];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? title} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

function InfoTab({ match, card, onShare }: { match: Match; card: LiveCardModel; onShare: () => void }) {
  const { t } = useT();
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  const ground = groundById(match.groundId);
  const tr = match.tournamentId ? tournamentById(match.tournamentId) : undefined;
  const openTournament = useOpenTournament();
  const open = tr ? () => openTournament(tr.id) : undefined;
  const overs = match.score.kind === 'cricket' && match.score.maxOvers ? t('match.oversASide', { n: match.score.maxOvers }) : '';
  const start = new Date(match.startTime);
  const when = `${start.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · ${start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const map = () => {
    if (!ground) return;
    const q = encodeURIComponent(`${ground.name}, ${ground.landmark}, Kochi`);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`).catch(() => toast.show(t('match.mapFailed')));
  };
  const label = `${data.getTeam(match.homeTeamId).name} vs ${data.getTeam(match.awayTeamId).name}`;
  const report = () =>
    requireAuth('account', () =>
      router.push({ pathname: '/support/new', params: { topic: 'tournament', aboutType: 'match', aboutId: match.id, aboutLabel: label, text: t('match.reportText') } }),
    );
  return (
    <>
      <View style={[styles.card, styles.infoCard]}>
        <InfoRow
          first
          icon="trophy-outline"
          title={tr?.name ?? match.stage ?? t('match.title')}
          sub={[tr && match.stage, overs].filter(Boolean).join(' · ')}
          onPress={open}
          trailing={open && <Ionicons name="chevron-forward" size={18} color={ch.muted} />}
        />
        <InfoRow icon="calendar-outline" title={when} sub={t('match.startTime')} />
        {ground && (
          <InfoRow
            icon="location-outline"
            title={ground.name}
            sub={ground.landmark}
            onPress={map}
            a11y={t('match.openMap', { name: ground.name })}
            trailing={
              <T size={13} w={800} color={ch.blueText}>
                {t('match.map')}
              </T>
            }
          />
        )}
      </View>
      {card.status === 'finished' && (
        <PressScale scale={0.97} onPress={onShare} accessibilityRole="button" style={styles.shareBtn}>
          <Ionicons name="share-social-outline" size={19} color={ch.navy} />
          <T size={15} w={800} color={ch.navy}>
            {t('match.shareResult')}
          </T>
        </PressScale>
      )}
      {card.status !== 'upcoming' && (
        <Pressable onPress={report} accessibilityRole="button" accessibilityLabel={`${t('match.wrongScore')} ${t('match.reportIt')}`} style={({ pressed }) => [styles.report, pressed && styles.pressed]}>
          <T size={13} color={ch.muted}>
            {t('match.wrongScore')}{' '}
            <T size={13} w={800} color={ch.navy}>
              {t('match.reportIt')}
            </T>
          </T>
        </Pressable>
      )}
    </>
  );
}

function MatchBody({ match }: { match: Match }) {
  const { t } = useT();
  const shareMessage = useShareText();
  const card = toLiveCardModel(match);
  const sides = boardSides(match, card, data.getTeam(match.homeTeamId).name);
  const upcoming = card.status === 'upcoming';
  // Nothing has happened before the start, so that tab appears only once play begins.
  const tabs: { id: Tab; label: string }[] = [
    ...(upcoming ? [] : [{ id: 'live' as const, label: card.status === 'live' ? t('match.live') : t('match.summary') }]),
    { id: 'teams', label: t('match.teams') },
    { id: 'info', label: t('match.info') },
  ];
  const [tab, setTab] = useState<Tab>(upcoming ? 'info' : 'live');

  const share = () => shareMessage(shareText(match, card, sides));

  return (
    <>
      <Scoreboard match={match} card={card} sides={sides} onShare={share} />
      <View style={styles.body}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((x) => {
            const on = x.id === tab;
            return (
              <Pressable key={x.id} onPress={() => setTab(x.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tab, on && styles.tabOn]}>
                <T size={14} w={700} color={on ? ch.white : ch.navy}>
                  {x.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        {tab === 'live' ? <LiveTab match={match} card={card} /> : tab === 'teams' ? <TeamsTab match={match} sides={sides} /> : <InfoTab match={match} card={card} onShare={share} />}
      </View>
    </>
  );
}

/** Match centre: score on top, then Live (Summary once finished), Teams and Info. Open to guests. */
export function MatchCentreScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const space = useTabBarSpace();
  const q = useAsync(() => data.getMatch(id), [id]);
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: space + 12 }} showsVerticalScrollIndicator={false}>
        {q.status === 'success' && q.data ? (
          <MatchBody key={q.data.id} match={q.data} />
        ) : (
          <>
            <Hero>
              <TopBar title={t('match.title')} />
              {q.status === 'loading' && (
                <SkeletonGroup style={styles.skeleton}>
                  <Skeleton tone="navy" width={120} height={30} r={15} />
                  <Skeleton tone="navy" height={40} r={10} />
                  <Skeleton tone="navy" height={40} r={10} />
                  <Skeleton tone="navy" height={44} r={12} />
                </SkeletonGroup>
              )}
            </Hero>
            {q.status === 'error' && (
              <EmptyState
                size="screen"
                kind={q.offline ? 'offline' : 'error'}
                title={t(q.offline ? 'match.offline' : 'match.error')}
                body={t(q.offline ? 'match.offlineBody' : 'match.errorBody')}
                actionLabel={t('common.retry')}
                onAction={q.reload}
              />
            )}
            {q.status === 'success' && <EmptyState size="screen" title={t('match.notFound')} body={t('match.notFoundBody')} actionLabel={t('match.goBack')} onAction={goBack} />}
          </>
        )}
      </ScrollView>
      <AppDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageBottom },
  flex: { flex: 1, minWidth: 0 },
  mt2: { marginTop: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pressed: { opacity: 0.6 },
  hero: { backgroundColor: ch.navy, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', paddingHorizontal: 18, paddingBottom: 18 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleCol: { flex: 1, minWidth: 0 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: lv.chip, alignItems: 'center', justifyContent: 'center' },
  roundSpace: { width: 44, height: 44 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, marginBottom: 32 },
  badge: { minHeight: 30, borderRadius: 15, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: lv.lime16 },
  badgeOff: { backgroundColor: lv.chip },
  badgeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  dim: { opacity: 0.85 },
  score: { fontFamily: fontFamily.bodyHeavyItalic },
  chase: { marginTop: 4, marginBottom: 12 },
  track: { height: 5, borderRadius: 3, backgroundColor: lv.track, marginTop: 5, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3, backgroundColor: lv.lime },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: lv.lime18,
    backgroundColor: lv.lime08,
  },
  stripLabel: { flexShrink: 0, maxWidth: '45%' },
  body: { padding: 16, paddingBottom: 0 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tab: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  card: { backgroundColor: ch.white, borderRadius: 20, borderWidth: 1, borderColor: ch.border, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 12, boxShadow: ch.rowShadow },
  cardHead: { marginBottom: 10 },
  balls: { flexDirection: 'row', justifyContent: 'space-between' },
  ball: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  line: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  time: { minWidth: 34 },
  momentIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  cardShape: { width: 11, height: 15, borderRadius: 2 },
  teams: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  teamCard: { flex: 1, minWidth: 0, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 },
  teamHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, marginBottom: 10 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  infoCard: { paddingVertical: 4 },
  infoRow: { minHeight: 60 },
  shareBtn: { minHeight: 50, borderRadius: 25, backgroundColor: lv.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  report: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  skeleton: { gap: 14, marginTop: 20 },
});

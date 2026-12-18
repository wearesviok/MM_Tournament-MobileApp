import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Crest } from '@/components/live/LiveMatchCard';
import { toLiveCardModel } from '@/components/live/liveCardModel';
import { boardSides } from '@/components/live/matchCentreModel';
import { useShareText } from '@/components/live/useShareText';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { CORE_SPORTS, data, groundById, useAsync, type Match, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { HeaderMenu } from '@/screens/support/parts';
import { getMyTeams } from '@/services/tournaments';
import { withAccount } from '@/state/accountGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ch, fontFamily, jt, lv } from '@/theme';
import { buildHub, shortStage, tableColumns, type DayGroup, type Hub, type Standings } from './hubModel';

type Tab = 'fixtures' | 'results' | 'table' | 'info';
type IconName = ComponentProps<typeof Ionicons>['name'];

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/tournaments'));
const openMatch = (id: string) => withAccount('follow', () => router.push({ pathname: '/match/[id]', params: { id } }));

/** Names of the teams the signed-in player belongs to (guests: none). */
export function useMyTeamNames(sport?: string): Set<string> {
  const { isGuest } = useSession();
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    if (!sport || isGuest) return;
    let alive = true;
    getMyTeams(sport).then(
      (l) => alive && setNames(l.map((x) => x.name)),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [sport, isGuest]);
  return useMemo(() => new Set(isGuest ? [] : names), [isGuest, names]);
}

/** My team names over every sport, for lists that mix them. */
export function useAllMyTeamNames(): Set<string> {
  const { isGuest } = useSession();
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    if (isGuest) return;
    let alive = true;
    Promise.all(CORE_SPORTS.map((x) => getMyTeams(x))).then(
      (l) => alive && setNames(l.flat().map((x) => x.name)),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [isGuest]);
  return useMemo(() => new Set(isGuest ? [] : names), [isGuest, names]);
}

export function Hero({ title, by, share, shareLabel, menu, back = goBack, children }: { title?: string; by?: ReactNode; share?: () => void; shareLabel?: string; menu?: ReactNode; back?: () => void; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View style={[styles.hero, { paddingTop: top + 12 }]}>
      <View style={styles.ring} pointerEvents="none" />
      <View style={styles.between}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={styles.roundBtn}>
          <Ionicons name="chevron-back" size={22} color={ch.white} />
        </Pressable>
        <View style={styles.heroBtns}>
          {menu}
          {share && (
            <Pressable onPress={share} accessibilityRole="button" accessibilityLabel={shareLabel ?? t('hub.share')} style={styles.roundBtn}>
              <Ionicons name="share-social-outline" size={20} color={ch.white} />
            </Pressable>
          )}
        </View>
      </View>
      {!!title && (
        <T size={26} lh={30} w={900} color={ch.white} style={styles.mt14} accessibilityRole="header">
          {title}
        </T>
      )}
      {by}
      {children}
    </View>
  );
}

/** One team on a line: crest, name, "your team", score. */
export function TeamLine({ id, label, score, mine, muted, onNavy, accent }: { id: string; label?: string; score?: string; mine?: boolean; muted?: boolean; onNavy?: boolean; accent?: boolean }) {
  const { t } = useT();
  const team = id ? data.getTeam(id) : null;
  const color = onNavy ? ch.white : muted || !team ? ch.muted : ch.navy;
  return (
    <View style={styles.teamLine}>
      {team ? (
        <Crest size={26} t={{ name: team.name, short: team.shortName.slice(0, 3).toUpperCase(), color: team.color, score: '', active: false }} />
      ) : (
        <View style={styles.unknown}>
          <T size={12} w={800} color={ch.muted} maxFontSizeMultiplier={1}>
            ?
          </T>
        </View>
      )}
      <T size={14.5} w={700} color={color} numberOfLines={1} style={styles.flex}>
        {team?.name ?? label ?? t('hub.toBeDecided')}
      </T>
      {mine && (
        <View style={styles.mine}>
          <T size={10} w={800} color={ch.navy} maxFontSizeMultiplier={1.1}>
            {t('hub.yourTeam')}
          </T>
        </View>
      )}
      {!!score && (
        <T size={accent ? 22 : 17} color={accent ? lv.lime : color} style={styles.score} maxFontSizeMultiplier={1.1}>
          {score}
        </T>
      )}
    </View>
  );
}

export const sidesOf = (m: Match) => {
  const card = toLiveCardModel(m);
  return { card, sides: boardSides(m, card, data.getTeam(m.homeTeamId).name) };
};
export const scoreOf = (s: { games?: number; score: string }) => (s.games !== undefined ? `${s.games} · ${s.score}` : s.score);
export const teamIdOf = (m: Match, side: 'home' | 'away') => (side === 'home' ? m.homeTeamId : m.awayTeamId);
export const isMine = (mine: Set<string>, id: string) => !!id && mine.has(data.getTeam(id).name);
/** "16 TEAMS", "32 PLAYERS" or "16 PAIRS". */
export const countLabel = (t: ReturnType<typeof useT>['t'], tr: Tournament) => t(tr.feeUnit === 'team' ? 'hub.teams' : tr.feeUnit === 'pair' ? 'hub.pairs' : 'hub.players', { n: tr.slotsFilled });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function LiveCard({ m, mine }: { m: Match; mine: Set<string> }) {
  const { t } = useT();
  const { card, sides } = sidesOf(m);
  return (
    <Pressable onPress={() => openMatch(m.id)} accessibilityRole="button" accessibilityLabel={card.a11y} accessibilityHint={t('hub.matchCentre')} style={({ pressed }) => [styles.live, pressed && styles.pressed]}>
      <View style={[styles.between, styles.mb8]}>
        <View style={styles.liveBadge}>
          <View style={styles.dot} />
          <T size={13} w={700} color={lv.lime}>
            {[t('hub.live'), card.clock].filter(Boolean).join(' · ')}
          </T>
        </View>
        <T size={12} w={700} color={lv.text85}>
          {m.stage}
        </T>
      </View>
      {sides.map((s) => (
        <TeamLine key={s.side} onNavy id={teamIdOf(m, s.side)} score={scoreOf(s)} accent={s.active} mine={isMine(mine, teamIdOf(m, s.side))} />
      ))}
      <View style={[styles.between, styles.liveFoot]}>
        <T size={13.5} w={700} color={lv.lime} style={styles.flex} numberOfLines={1}>
          {card.situation}
        </T>
        <T size={13} w={700} color={ch.white}>
          {t('hub.matchCentre')}
        </T>
        <Ionicons name="chevron-forward" size={16} color={lv.lime} />
      </View>
    </Pressable>
  );
}

/** A card that opens the match; a game whose teams aren't known yet has nothing to open. */
function MatchCard({ m, label, style, children }: { m: Match; label: string; style?: ComponentProps<typeof View>['style']; children: ReactNode }) {
  const { t } = useT();
  if (!m.homeTeamId || !m.awayTeamId)
    return (
      <View accessible accessibilityLabel={label} style={[styles.card, style]}>
        {children}
      </View>
    );
  return (
    <Pressable onPress={() => openMatch(m.id)} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={t('hub.matchCentre')} style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}
const nameOf = (m: Match, side: 'home' | 'away') => (teamIdOf(m, side) ? data.getTeam(teamIdOf(m, side)).name : (m.placeholder?.[side] ?? 'to be decided'));

/** `note`: an extra line, e.g. the tournament, where games of several are listed together. */
export function FixtureRow({ m, mine, note }: { m: Match; mine: Set<string>; note?: string }) {
  const [clock, ampm] = timeOf(m.startTime).split(/\s/);
  const known = !!m.homeTeamId && !!m.awayTeamId;
  return (
    <MatchCard m={m} style={styles.fixture} label={`${timeOf(m.startTime)}, ${m.stage ?? ''}, ${nameOf(m, 'home')} versus ${nameOf(m, 'away')}`}>
      <View style={styles.when}>
        <T size={15} w={800} color={ch.navy} maxFontSizeMultiplier={1.15}>
          {clock}
          <T size={12} w={700} color={ch.navy}>
            {' '}
            {ampm}
          </T>
        </T>
        <T size={12} color={ch.muted} style={styles.mt2} numberOfLines={2} maxFontSizeMultiplier={1.15}>
          {shortStage(m.stage)}
        </T>
      </View>
      <View style={styles.flex}>
        {(['home', 'away'] as const).map((s) => (
          <TeamLine key={s} id={teamIdOf(m, s)} label={m.placeholder?.[s]} mine={isMine(mine, teamIdOf(m, s))} />
        ))}
        {!!note && (
          <T size={12} w={600} color={ch.muted} numberOfLines={1} style={styles.mt2}>
            {note}
          </T>
        )}
      </View>
      {known && <Ionicons name="chevron-forward" size={18} color={ch.muted} />}
    </MatchCard>
  );
}

export function ResultRow({ m, mine, note }: { m: Match; mine: Set<string>; note?: string }) {
  const { card, sides } = sidesOf(m);
  return (
    <MatchCard m={m} label={`${m.stage ?? ''}. ${card.a11y}`}>
      <View style={styles.between}>
        <T size={12} w={700} color={ch.muted} numberOfLines={1} style={styles.flex}>
          {[note, m.stage].filter(Boolean).join(' · ')}
        </T>
        <Ionicons name="chevron-forward" size={18} color={ch.muted} />
      </View>
      {sides.map((s, i) => (
        <TeamLine key={s.side} id={teamIdOf(m, s.side)} score={scoreOf(s)} muted={i === 1 && sides[0].active} mine={isMine(mine, teamIdOf(m, s.side))} />
      ))}
      <T size={13} w={700} color={ch.navy} style={styles.resultText}>
        {m.result}
      </T>
    </MatchCard>
  );
}

export function Days({ days, children }: { days: DayGroup[]; children: (m: Match) => ReactNode }) {
  return days.map((d) => (
    <View key={d.day} style={styles.day}>
      <T size={15} w={800} color={ch.navy} style={styles.mb8} accessibilityRole="header">
        {d.day}
      </T>
      {d.matches.map(children)}
    </View>
  ));
}

function Table({ group, sport, mine, marks }: { group: Standings; sport: string; mine: Set<string>; marks: boolean }) {
  const { t } = useT();
  const c = tableColumns(sport, group.rows);
  // Goal and point differences are short; a run rate needs more room.
  const tie = c.tieLabel === 'NRR' ? styles.tie : styles.tieShort;
  const num = (v: string | number, style: object, w: 600 | 700 | 900 = 600, head?: boolean) => (
    <T size={head ? 12 : w === 900 ? 16 : 13.5} w={head ? 700 : w} color={head ? ch.muted : ch.navy} align="right" style={style} maxFontSizeMultiplier={1.1}>
      {v}
    </T>
  );
  return (
    <View style={[styles.card, styles.table]}>
      {!!group.title && (
        <T size={17} w={800} color={ch.navy} accessibilityRole="header">
          {group.title}
        </T>
      )}
      <View style={styles.tableHead} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.pos} />
        <T size={12} w={700} color={ch.muted} style={styles.flex}>
          {t('hub.team')}
        </T>
        {num('P', styles.num, 700, true)}
        {num('W', styles.num, 700, true)}
        {c.draws && num('D', styles.num, 700, true)}
        {num('L', styles.num, 700, true)}
        {num(c.tieLabel, tie, 700, true)}
        {num('Pts', styles.pts, 700, true)}
      </View>
      {group.rows.map((r, i) => {
        const own = mine.has(r.name);
        return (
          <View
            key={r.entryId}
            accessible
            accessibilityLabel={`${i + 1}. ${r.name}${own ? ', your team' : ''}. Played ${r.played}, won ${r.won}, ${c.draws ? `drawn ${r.drawn}, ` : ''}lost ${r.lost}, ${r.points} points`}
            style={[styles.tableRow, own && styles.ownRow]}
          >
            <View style={[styles.pos, styles.posFill, marks && r.through && styles.posOn]}>
              <T size={11} w={800} color={marks && r.through ? lv.lime : ch.muted} maxFontSizeMultiplier={1}>
                {i + 1}
              </T>
            </View>
            <T size={13.5} lh={17} w={700} color={ch.navy} numberOfLines={2} style={styles.flex} maxFontSizeMultiplier={1.15}>
              {r.name}
            </T>
            {num(r.played, styles.num)}
            {num(r.won, styles.num)}
            {c.draws && num(r.drawn, styles.num)}
            {num(r.lost, styles.num)}
            {num(c.tie(r), tie)}
            {num(r.points, styles.pts, 900)}
          </View>
        );
      })}
    </View>
  );
}

function Knockout({ rounds, mine }: { rounds: Hub['knockout']; mine: Set<string> }) {
  const { t } = useT();
  return rounds.map((k) => (
    <View key={k.round} style={styles.day}>
      <T size={15} w={800} color={ch.navy} style={styles.mb8} accessibilityRole="header">
        {k.matches.length > 1 ? `${k.round}s` : k.round}
      </T>
      {k.matches.map((m) => {
        // Home and away stay in place here, so the path to the next round is easy to follow.
        const sides = m.status === 'scheduled' ? null : sidesOf(m).sides;
        const won = m.status === 'completed' ? sides?.find((s) => s.active)?.side : undefined;
        const when = `${dayShort(m)} ${timeOf(m.startTime)}`;
        const state = m.status === 'live' ? t('hub.live') : m.status === 'completed' ? t('hub.ended') : when;
        return (
          <MatchCard key={m.id} m={m} style={styles.knock} label={`${shortStage(m.stage)}, ${nameOf(m, 'home')} versus ${nameOf(m, 'away')}, ${m.result ?? state}`}>
            <View style={styles.between}>
              <T size={12} w={700} color={ch.muted}>
                {shortStage(m.stage)}
              </T>
              {m.status === 'live' ? (
                <View style={styles.liveChip}>
                  <T size={11} w={800} color={lv.lime}>
                    {state}
                  </T>
                </View>
              ) : (
                <T size={12} w={700} color={ch.muted}>
                  {state}
                </T>
              )}
            </View>
            {(['home', 'away'] as const).map((s) => {
              const row = sides?.find((x) => x.side === s);
              return <TeamLine key={s} id={teamIdOf(m, s)} label={m.placeholder?.[s]} score={row && scoreOf(row)} muted={!!won && won !== s} mine={isMine(mine, teamIdOf(m, s))} />;
            })}
          </MatchCard>
        );
      })}
    </View>
  ));
}
const dayShort = (m: Match) => {
  const d = new Date(m.startTime);
  return d.toDateString() === new Date().toDateString() ? 'Today' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const FORMAT: Record<Tournament['format'], string> = { knockout: 'Knockout', league: 'League', 'league-knockout': 'Groups, then knockout', 'round-robin': 'Round robin' };

function Info({ t: tr }: { t: Tournament }) {
  const { t } = useT();
  const toast = useToast();
  const ground = groundById(tr.groundId);
  const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const map = () => {
    const q = encodeURIComponent(`${ground!.name}, ${ground!.landmark}, Kochi`);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`).catch(() => toast.show(t('match.mapFailed')));
  };
  const row = (icon: IconName, label: string, value: string, first?: boolean) => (
    <View style={[styles.infoRow, !first && styles.line]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={17} color={ch.navy} />
      </View>
      <View style={styles.flex}>
        <T size={12} color={ch.muted}>
          {label}
        </T>
        <T size={14} lh={19} w={800} color={ch.navy}>
          {value}
        </T>
      </View>
    </View>
  );
  const list = (title: string, items: string[]) =>
    items.length > 0 && (
      <View style={styles.card}>
        <T size={17} w={800} color={ch.navy} style={styles.mb8} accessibilityRole="header">
          {title}
        </T>
        {items.map((x) => (
          <View key={x} style={styles.bulletRow}>
            <View style={styles.bullet} />
            <T size={14} lh={20} color={ch.navy} style={styles.flex}>
              {x}
            </T>
          </View>
        ))}
      </View>
    );
  return (
    <>
      <View style={[styles.card, styles.infoCard]}>
        {row('calendar-outline', t('hub.dates'), `${day(tr.startDate)} – ${day(tr.endDate)}`, true)}
        {row('git-network-outline', t('hub.format'), FORMAT[tr.format])}
        {row('people-outline', t('hub.age'), tr.ageGroup)}
        {ground && (
          <Pressable onPress={map} accessibilityRole="button" accessibilityLabel={t('match.openMap', { name: ground.name })} style={({ pressed }) => [styles.mapRow, pressed && styles.pressed]}>
            <View style={styles.flex}>{row('location-outline', t('hub.venue'), ground.name)}</View>
            <T size={13} w={800} color={ch.blueText}>
              {t('match.map')}
            </T>
          </Pressable>
        )}
      </View>
      {list(t('hub.prizes'), tr.prizes)}
      {list(t('hub.rules'), tr.rules)}
    </>
  );
}

function Segments<K extends string>({ items, value, onChange }: { items: { id: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={styles.seg} accessibilityRole="tablist">
      {items.map((x) => (
        <Pressable key={x.id} onPress={() => onChange(x.id)} accessibilityRole="tab" accessibilityState={{ selected: x.id === value }} style={[styles.segItem, x.id === value && styles.segOn]}>
          <T size={13.5} w={700} color={ch.navy}>
            {x.label}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

function HubBody({ tr, matches }: { tr: Tournament; matches: Match[] }) {
  const { t } = useT();
  const share = useShareText();
  const mine = useMyTeamNames(tr.sport);
  const hub = useMemo(() => buildHub(tr, matches, data.getTeam), [tr, matches]);
  const hasFixtures = hub.live.length + hub.fixtures.length > 0;
  const tables = hub.standings.length > 0;
  const knock = hub.knockout.length > 0;
  const tabs: { id: Tab; label: string }[] = [
    ...(hasFixtures ? [{ id: 'fixtures' as const, label: t('hub.fixtures') }] : []),
    ...(hub.results.length ? [{ id: 'results' as const, label: t('hub.results') }] : []),
    ...(tables || knock ? [{ id: 'table' as const, label: tables ? t('hub.table') : t('hub.knockout') }] : []),
    { id: 'info', label: t('hub.info') },
  ];
  const [tab, setTab] = useState<Tab>(tabs[0]!.id);
  const [part, setPart] = useState<'groups' | 'knockout'>('groups');
  const showKnock = knock && (!tables || part === 'knockout');
  const ground = groundById(tr.groundId);
  const state = hub.live.length ? t('hub.liveNow') : tr.status === 'completed' ? t('hub.finished') : t('hub.ongoing');
  const count = countLabel(t, tr);
  const onShare = () => {
    const now = hub.live.map((m) => sidesOf(m).sides.map((s) => `${s.name} ${scoreOf(s)}`).join(' v '));
    return share([tr.name, [ground?.name, 'Kochi'].filter(Boolean).join(', '), ...now, 'Mera Maidaan'].join('\n'));
  };
  return (
    <>
      <Hero
        title={tr.name}
        share={onShare}
        menu={<HeaderMenu light about={{ type: 'tournament', id: tr.id, label: tr.name }} />}
        by={
          <T size={13} color={lv.text85} style={styles.mt6}>
            by{' '}
            <T size={13} w={800} color={ch.white}>
              {tr.organiser}
            </T>
            {` · ${tr.area}, Kochi`}
          </T>
        }
      >
        <View style={styles.tags}>
          <View style={[styles.tag, hub.live.length > 0 && styles.tagLive]}>
            {hub.live.length > 0 && <View style={styles.dot} />}
            <T size={11} w={800} color={hub.live.length ? lv.lime : ch.white}>
              {state}
            </T>
          </View>
          {[t(`sports.${tr.sport}`).toUpperCase(), count].map((x) => (
            <View key={x} style={styles.tag}>
              <T size={11} w={800} color={ch.white}>
                {x}
              </T>
            </View>
          ))}
        </View>
      </Hero>
      <View style={styles.body}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((x) => (
            <Pressable key={x.id} onPress={() => setTab(x.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === x.id }} style={[styles.tab, tab === x.id && styles.tabOn]}>
              <T size={13.5} w={700} color={tab === x.id ? ch.white : ch.navy} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {x.label}
              </T>
            </Pressable>
          ))}
        </View>
        {tab === 'fixtures' && (
          <>
            {hub.live.map((m) => (
              <LiveCard key={m.id} m={m} mine={mine} />
            ))}
            <Days days={hub.fixtures}>{(m) => <FixtureRow key={m.id} m={m} mine={mine} />}</Days>
          </>
        )}
        {tab === 'results' && <Days days={hub.results}>{(m) => <ResultRow key={m.id} m={m} mine={mine} />}</Days>}
        {tab === 'table' && (
          <>
            {tables && knock && (
              <Segments
                items={[
                  { id: 'groups', label: t('hub.groups') },
                  { id: 'knockout', label: t('hub.knockout') },
                ]}
                value={part}
                onChange={setPart}
              />
            )}
            {showKnock ? (
              <Knockout rounds={hub.knockout} mine={mine} />
            ) : (
              <>
                {!!hub.throughNote && (
                  <View style={styles.legend}>
                    <View style={styles.legendDot} />
                    <T size={12} w={700} color={ch.muted}>
                      {hub.throughNote}
                    </T>
                  </View>
                )}
                {hub.standings.map((g) => (
                  <Table key={g.title} group={g} sport={tr.sport} mine={mine} marks={!!hub.throughNote} />
                ))}
              </>
            )}
          </>
        )}
        {tab === 'info' && (
          <>
            {!matches.length && <EmptyState icon="calendar-outline" title={t('hub.noMatches')} body={t('hub.noMatchesBody')} />}
            <Info t={tr} />
          </>
        )}
      </View>
    </>
  );
}

/** A tournament being played or finished: fixtures, results, points table and knockout. Open to guests. */
export function TournamentHubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const space = useTabBarSpace();
  const q = useAsync(async () => {
    const [tr, matches] = await Promise.all([data.getTournament(id), data.listMatches({ tournamentId: id })]);
    return tr ? { tr, matches } : null;
  }, [id]);
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: space + 12 }} showsVerticalScrollIndicator={false}>
        {q.status === 'success' && q.data ? (
          <HubBody key={id} tr={q.data.tr} matches={q.data.matches} />
        ) : (
          <>
            <Hero />
            {q.status === 'loading' && (
              <SkeletonGroup style={styles.skeleton}>
                <Skeleton height={44} r={22} />
                <Skeleton height={150} r={20} />
                <Skeleton height={90} r={20} />
                <Skeleton height={90} r={20} />
              </SkeletonGroup>
            )}
            {q.status === 'error' && (
              <EmptyState
                size="screen"
                kind={q.offline ? 'offline' : 'error'}
                title={t(q.offline ? 'match.offline' : 'hub.error')}
                body={t(q.offline ? 'match.offlineBody' : 'match.errorBody')}
                actionLabel={t('common.retry')}
                onAction={q.reload}
              />
            )}
            {q.status === 'success' && <EmptyState size="screen" icon="trophy-outline" title={t('hub.notFound')} body={t('hub.notFoundBody')} actionLabel={t('match.goBack')} onAction={goBack} />}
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
  mt6: { marginTop: 6 },
  mt14: { marginTop: 14 },
  mb8: { marginBottom: 8 },
  pressed: { opacity: 0.7 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hero: { backgroundColor: ch.navy, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', paddingHorizontal: 18, paddingBottom: 18 },
  ring: { position: 'absolute', right: -70, top: -70, width: 230, height: 230, borderRadius: 115, borderWidth: 26, borderColor: jt.lime10 },
  heroBtns: { flexDirection: 'row', gap: 8 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: lv.chip, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  tag: { minHeight: 26, borderRadius: 13, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: lv.chip },
  tagLive: { backgroundColor: lv.lime16 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime },
  body: { padding: 16, paddingBottom: 0 },
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  tab: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  live: { backgroundColor: ch.navy, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 14 },
  liveBadge: { minHeight: 30, borderRadius: 15, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: lv.lime16 },
  liveFoot: { marginTop: 9, paddingTop: 11, borderTopWidth: 1, borderTopColor: lv.chip },
  liveChip: { backgroundColor: ch.navy, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 3 },
  day: { marginBottom: 8 },
  card: { backgroundColor: ch.white, borderRadius: 20, borderWidth: 1, borderColor: ch.border, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 10, boxShadow: ch.rowShadow },
  fixture: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  knock: { paddingVertical: 9 },
  when: { width: 66, alignSelf: 'stretch', justifyContent: 'center', borderRightWidth: 1, borderRightColor: ch.rowDivider },
  teamLine: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 32 },
  unknown: { width: 26, height: 26, borderRadius: 13, backgroundColor: ch.navyTint, alignItems: 'center', justifyContent: 'center' },
  mine: { backgroundColor: lv.lime, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  score: { fontFamily: fontFamily.bodyHeavyItalic },
  resultText: { marginTop: 8, paddingTop: 9, borderTopWidth: 1, borderTopColor: ch.rowDivider },
  seg: { flexDirection: 'row', backgroundColor: ch.segTrack, borderRadius: 25, padding: 3, marginBottom: 14 },
  segItem: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: ch.white, boxShadow: ch.rowShadow },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 11, marginHorizontal: 2 },
  legendDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: ch.navy },
  table: { paddingHorizontal: 16, paddingBottom: 2, overflow: 'hidden' },
  tableHead: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 30 },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 46, paddingVertical: 4, borderTopWidth: 1, borderTopColor: ch.rowDivider },
  ownRow: { backgroundColor: ch.newRow, marginHorizontal: -16, paddingHorizontal: 16 },
  pos: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  posFill: { backgroundColor: ch.navyTint },
  posOn: { backgroundColor: ch.navy },
  num: { width: 17 },
  tie: { width: 42 },
  tieShort: { width: 30 },
  pts: { width: 26 },
  infoCard: { paddingVertical: 4 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  mapRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: ch.navyTint, alignItems: 'center', justifyContent: 'center' },
  line: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  bulletRow: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: ch.navy, marginTop: 7 },
  skeleton: { padding: 16, gap: 12 },
});

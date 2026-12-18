import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { LiveCarousel } from '@/components/live/LiveCarousel';
import { LiveMatchCard } from '@/components/live/LiveMatchCard';
import { byClosestFinish } from '@/components/live/liveCardModel';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Match } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { useMini, useMiniTucked } from '@/state/miniPlayer';
import { ch } from '@/theme';
import { byDay } from '../tournament/hubModel';
import { Days, FixtureRow } from '../tournament/TournamentHubScreen';
import { Picture } from './LiveReel';
import { filterMatches, filterVideos, matchStats, nextMatches, type Catalog, type Filters } from './model';
import { Box, Clips, MAX_W, openLive, openMatch, Section, SIDE, useMore } from './parts';
import { useFocused } from './reelParts';

const MAX_CARD = 400;

/** The numbers of one live game, both sides against each other. */
function Stats({ m, c }: { m: Match; c: Catalog }) {
  const { t } = useT();
  const list = matchStats(m);
  const names = [c.teamName(m.homeTeamId), c.teamName(m.awayTeamId)];
  if (!list.length) return null;
  return (
    <Section title={t('highlights.stats')}>
      <Box>
        <View style={styles.names}>
          <T size={14} w={800} color={ch.navy} numberOfLines={1} style={styles.flex}>
            {names[0]}
          </T>
          <T size={14} w={800} color={ch.muted} align="right" numberOfLines={1} style={styles.flex}>
            {names[1]}
          </T>
        </View>
        {list.map((s) => {
          const label = t(`highlights.st_${s.key}`);
          const unit = s.percent ? '%' : '';
          const none = s.home + s.away === 0;
          return (
            <View key={s.key} style={styles.stat} accessible accessibilityLabel={`${label}: ${names[0]} ${s.home}${s.percent ? ' percent' : ''}, ${names[1]} ${s.away}${s.percent ? ' percent' : ''}`}>
              <View style={styles.values}>
                <T size={14.5} w={800} color={ch.navy} style={styles.flex}>
                  {s.home}
                  {unit}
                </T>
                <T size={12.5} w={700} color={ch.muted}>
                  {label}
                </T>
                <T size={14.5} w={800} color={ch.muted} align="right" style={styles.flex}>
                  {s.away}
                  {unit}
                </T>
              </View>
              <View style={styles.split}>
                <View style={[none ? styles.away : styles.home, { flex: none ? 1 : s.home }]} />
                <View style={[styles.away, { flex: none ? 1 : s.away }]} />
              </View>
            </View>
          );
        })}
      </Box>
    </Section>
  );
}

/** Live games in the Home page's carousel with the statistics of the card in front. `video`: the card's live video plays behind its score. */
function LiveNow({ list, c, title, video, onScreen = true }: { list: Match[]; c: Catalog; title: string; video?: boolean; onScreen?: boolean }) {
  const { t } = useT();
  const frame = Math.min(useWindowDimensions().width, MAX_W);
  const [at, setAt] = useState(0);
  const reduced = useReducedMotion();
  const focused = useFocused();
  // One moving picture at a time: the small corner video goes first.
  const mini = useMini();
  const tucked = useMiniTucked();
  const runs = focused && onScreen && (!mini || tucked);
  const front = list[Math.min(at, list.length - 1)]!;
  return (
    <>
      <Section title={title} count={list.length}>
        <View style={styles.bleed}>
          <LiveCarousel
            slides={list.map((m) => ({ k: 'live', m }))}
            frame={frame}
            maxCard={MAX_CARD}
            // A video is not swept away while someone is watching it.
            auto={!video}
            onPage={setAt}
            onOpenMatch={openMatch}
            renderLive={video ? (m, width, isFront) => <LiveMatchCard match={m} width={width} onPress={openLive} hint={t('highlights.watchLive')} video={isFront && runs ? <Picture m={m} front play={!reduced} muted /> : undefined} /> : undefined}
          />
        </View>
      </Section>
      <Stats m={front} c={c} />
    </>
  );
}

function Upcoming({ list, c, mine, size }: { list: Match[]; c: Catalog; mine: Set<string>; size: number }) {
  const { t } = useT();
  const { shown, more } = useMore(list, size);
  return list.length ? (
    <Section title={t('highlights.upcoming')} count={list.length}>
      <Days days={byDay(shown)}>{(m) => <FixtureRow key={m.id} m={m} mine={mine} note={m.tournamentId ? c.tournaments.get(m.tournamentId)?.name : undefined} />}</Days>
      {more}
    </Section>
  ) : null;
}

type TabProps = { c: Catalog; f: Filters; mine: Set<string> };
const useGames = (c: Catalog, f: Filters) =>
  useMemo(() => {
    const all = filterMatches(c, f);
    return { live: all.filter((m) => m.status === 'live').sort(byClosestFinish), next: nextMatches(all) };
  }, [c, f]);

/** LIVE SCORE: games on right now with their statistics, then the games of the next two days. */
export function ScoreTab({ c, f, mine }: TabProps) {
  const { t } = useT();
  const { live, next } = useGames(c, f);
  const filtered = Object.values(f).some(Boolean);
  return (
    <>
      {live.length > 0 ? (
        <LiveNow list={live} c={c} title={t('highlights.liveNow')} />
      ) : (
        <EmptyState icon="stats-chart-outline" title={t('highlights.noLive')} body={t(filtered ? 'highlights.nothingBody' : 'highlights.noLiveBody')} style={styles.empty} />
      )}
      <Upcoming list={next} c={c} mine={mine} size={8} />
    </>
  );
}

/** LIVE VIDEO: the same with live video in the cards, then every highlight, newest first. `onScreen`: false once the cards are scrolled away. */
export function VideoTab({ c, f, mine, onScreen }: TabProps & { onScreen: boolean }) {
  const { t } = useT();
  const wide = useWindowDimensions().width >= 700;
  const games = useGames(c, f);
  const videos = useMemo(() => filterVideos(c, f), [c, f]);
  // Category and date are only about the videos below, so those come straight to the top.
  const onlyVideos = !!f.category || !!f.date;
  const live = onlyVideos ? [] : games.live.filter((m) => m.liveStreamUrl);
  const next = onlyVideos ? [] : games.next;
  if (!live.length && !next.length && !videos.length) return <EmptyState icon="videocam-outline" title={t('highlights.nothing')} body={t('highlights.nothingBody')} style={styles.empty} />;
  return (
    <>
      {live.length > 0 && <LiveNow video list={live} c={c} title={t('highlights.liveVideos')} onScreen={onScreen} />}
      <Upcoming list={next} c={c} mine={mine} size={3} />
      {videos.length > 0 && (
        <Section title={t('highlights.latest')} count={videos.length}>
          <Clips list={videos} size={wide ? 12 : 8} />
        </Section>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  // The carousel has its own side space and room for its shadow.
  bleed: { marginHorizontal: -SIDE, marginTop: -14 },
  names: { flexDirection: 'row', gap: 12, paddingTop: 14, paddingBottom: 4 },
  stat: { paddingVertical: 9 },
  values: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  split: { flexDirection: 'row', gap: 3, height: 8, marginTop: 6, marginBottom: 4 },
  home: { borderRadius: 4, backgroundColor: ch.navy },
  away: { borderRadius: 4, backgroundColor: ch.dash },
  empty: { marginTop: 22 },
});

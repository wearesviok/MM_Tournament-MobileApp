import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useShareText } from '@/components/live/useShareText';
import { EmptyState } from '@/components/ui/EmptyState';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { useAsync, type Match, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { HeaderMenu } from '@/screens/support/parts';
import { ch, lv } from '@/theme';
import { compactNumber } from '@/utils/format';
import { byDay } from '../tournament/hubModel';
import { Days, FixtureRow, Hero, ResultRow, useAllMyTeamNames } from '../tournament/TournamentHubScreen';
import { bestPlayers, loadCatalog, matchName, ordinal, otherMembers, statsOf, type Catalog, type PlayerCard, type TeamCard } from './model';
import { useOpenTournament } from '@/state/loginGate';
import { Box, Btn, FollowButton, goBack, LinkRow, LoadError, LoadingBlock, openMatch, openPlayer, openTeam, openVideo, Page, PlayerAvatar, recordOf, RowIcon, Section, StatTiles, TeamCrest, useMore, VideoGrid } from './parts';

/** Loads once, then draws the page for one player or team. */
function Profile<X>({ find, missing, children }: { find: (c: Catalog, id: string) => X | undefined; missing: string; children: (x: X, c: Catalog) => ReactNode }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const space = useTabBarSpace();
  const q = useAsync(loadCatalog, []);
  const x = q.status === 'success' ? find(q.data, id) : undefined;
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: space + 12 }} showsVerticalScrollIndicator={false}>
        {q.status === 'success' && x ? (
          children(x, q.data)
        ) : (
          <>
            <Hero back={goBack} />
            <Page>
              {q.status === 'loading' && <LoadingBlock />}
              {q.status === 'error' && <LoadError offline={q.offline} onRetry={q.reload} />}
              {q.status === 'success' && <EmptyState size="screen" icon="search-outline" title={missing} body={t('highlights.missingBody')} actionLabel={t('match.goBack')} onAction={goBack} />}
            </Page>
          </>
        )}
      </ScrollView>
      <AppDock />
    </View>
  );
}

function TournamentsBox({ list }: { list: Tournament[] }) {
  const openTournament = useOpenTournament();
  const { t } = useT();
  return list.length ? (
    <Section title={t('highlights.tournamentsTitle')}>
      <Box>
        {list.map((x, i) => (
          <LinkRow key={x.id} first={i === 0} left={<RowIcon name="trophy-outline" />} title={x.name} sub={`${x.area}, Kochi`} onPress={() => openTournament(x.id)} />
        ))}
      </Box>
    </Section>
  ) : null;
}
/** Played and live games, newest first. */
function History({ list, c, title }: { list: Match[]; c: Catalog; title: string }) {
  const mine = useAllMyTeamNames();
  const { shown, more } = useMore(
    list.filter((m) => m.status !== 'scheduled'),
    4,
  );
  const note = (m: Match) => (m.tournamentId ? c.tournaments.get(m.tournamentId)?.name : undefined);
  return shown.length ? (
    <Section title={title}>
      <Days days={byDay(shown)}>{(m) => (m.status === 'completed' ? <ResultRow key={m.id} m={m} mine={mine} note={note(m)} /> : <FixtureRow key={m.id} m={m} mine={mine} note={note(m)} />)}</Days>
      {more}
    </Section>
  ) : null;
}
function Videos({ x, c }: { x: PlayerCard | TeamCard; c: Catalog }) {
  const { t } = useT();
  return (
    <Section title={t('highlights.title')} right={x.videos.length ? t('highlights.views', { n: compactNumber(x.views) }) : undefined}>
      {x.videos.length ? <VideoGrid list={x.videos} c={c} size={3} /> : <EmptyState icon="videocam-outline" title={t('highlights.noVideos')} body={t('highlights.noVideosBody')} />}
    </Section>
  );
}

function PlayerBody({ x, c }: { x: PlayerCard; c: Catalog }) {
  const { t } = useT();
  const share = useShareText();
  const stats = statsOf(x);
  const line = [t(`sports.${x.sport}`), x.position].filter(Boolean).join(' · ');
  const tagged = x.videos.filter((v) => v.tag);
  const doShare = () => share([x.p.displayName, [line, x.team?.name].filter(Boolean).join(' · '), ...stats.map((s) => `${s.label}: ${s.value}`), `https://meramaidaan.app/highlights/player/${x.p.id}`].join('\n'));
  // In individual sports the player's own entry holds the matches.
  const matches = [...c.matches.values()].filter((m) => x.p.teamId && (m.homeTeamId === x.p.teamId || m.awayTeamId === x.p.teamId));
  return (
    <>
      <Hero back={goBack} share={doShare} shareLabel={t('highlights.shareProfile')} menu={x.team ? <HeaderMenu light about={{ type: 'team', id: x.team.id, label: `Player: ${x.p.displayName}` }} /> : undefined}>
        <View style={styles.who}>
          <View style={styles.ring}>
            <PlayerAvatar x={x} size={84} />
          </View>
          <View style={styles.flex}>
            <T size={25} lh={29} w={900} color={ch.white} accessibilityRole="header">
              {x.p.displayName}
            </T>
            <T size={13.5} color={lv.text85} style={styles.mt4}>
              {line}
            </T>
            <T size={13} color={lv.text75} style={styles.mt4}>
              {x.p.area}, Kochi
            </T>
          </View>
        </View>
        <StatTiles dark items={[{ label: t('highlights.played'), value: String(x.p.stats.matches) }, ...stats]} />
        <View style={styles.actions}>
          <FollowButton dark kind="players" id={x.p.id} name={x.p.displayName} />
          {x.videos[0] && <Btn kind="dark" icon="play" label={t('highlights.watch')} onPress={() => openVideo(x.videos[0]!.id)} style={styles.flex} />}
        </View>
      </Hero>
      <Page>
        {x.team && (
          <Section title={t('highlights.team')}>
            <Box>
              <LinkRow first left={<TeamCrest team={x.team} size={38} />} title={x.team.name} onPress={() => openTeam(x.team!.id)} />
            </Box>
          </Section>
        )}
        <Videos x={x} c={c} />
        {x.awards.length + tagged.length > 0 && (
          <Section title={t('highlights.awards')}>
            <Box>
              {x.awards.map((m, i) => (
                <LinkRow key={m.id} first={i === 0} left={<RowIcon name="ribbon-outline" />} title={t('highlights.potm')} sub={matchName(m, c.teamName)} onPress={() => openMatch(m.id)} />
              ))}
              {tagged.map((v, i) => (
                <LinkRow key={v.id} first={!x.awards.length && i === 0} left={<RowIcon name="star-outline" />} title={t(v.tag === 'goal-of-the-week' ? 'highlights.goalOfWeek' : 'highlights.bestPerformance')} sub={v.title} onPress={() => openVideo(v.id)} />
              ))}
            </Box>
          </Section>
        )}
        <TournamentsBox list={x.tournaments} />
        <History list={matches} c={c} title={x.team ? t('highlights.teamHistory', { team: x.team.name }) : t('highlights.history')} />
      </Page>
    </>
  );
}

function TeamBody({ x, c }: { x: TeamCard; c: Catalog }) {
  const { t } = useT();
  const share = useShareText();
  const others = otherMembers(x);
  const best = bestPlayers(x.players).filter((p) => p.videos.length || p.awards.length);
  const place = x.rank && t('highlights.placeIn', { place: ordinal(x.rank.place), group: x.rank.group });
  const doShare = () => share([x.team.name, t(`sports.${x.sport}`), recordOf(x, t).map((s) => `${s.label} ${s.value}`).join(' · '), place, `https://meramaidaan.app/highlights/team/${x.team.id}`].filter(Boolean).join('\n'));
  const wins = [...x.titles.map((tr) => ({ id: tr.id, text: t('highlights.champion', { name: tr.name }) })), ...(x.rank?.place === 1 ? [{ id: 'rank', text: place! }] : [])];
  return (
    <>
      <Hero back={goBack} share={doShare} shareLabel={t('highlights.shareTeam')} menu={<HeaderMenu light about={{ type: 'team', id: x.team.id, label: x.team.name }} />}>
        <View style={styles.who}>
          <TeamCrest team={x.team} size={76} />
          <View style={styles.flex}>
            <T size={25} lh={29} w={900} color={ch.white} accessibilityRole="header">
              {x.team.name}
            </T>
            <T size={13.5} color={lv.text85} style={styles.mt4}>
              {t(`sports.${x.sport}`)}
            </T>
            {!!place && (
              <T size={13.5} w={700} color={lv.lime} style={styles.mt4}>
                {place}
              </T>
            )}
          </View>
        </View>
        <StatTiles dark items={recordOf(x, t)} />
        <View style={styles.actions}>
          <FollowButton dark kind="teams" id={x.team.id} name={x.team.name} />
          {x.videos[0] && <Btn kind="dark" icon="play" label={t('highlights.watch')} onPress={() => openVideo(x.videos[0]!.id)} style={styles.flex} />}
        </View>
      </Hero>
      <Page>
        <Videos x={x} c={c} />
        {best.length > 0 && (
          <Section title={t('highlights.best')}>
            <Box>
              {best.map((p, i) => (
                <LinkRow key={p.p.id} first={i === 0} left={<PlayerAvatar x={p} size={42} />} title={p.p.displayName} sub={statsOf(p).map((s) => `${s.label} ${s.value}`).join(' · ')} onPress={() => openPlayer(p.p.id)} />
              ))}
            </Box>
          </Section>
        )}
        {x.players.length + others.length > 0 && (
          <Section title={t('highlights.members')} count={x.players.length + others.length}>
            <Box>
              {x.players.map((p, i) => (
                <LinkRow key={p.p.id} first={i === 0} left={<PlayerAvatar x={p} size={42} />} title={p.p.displayName} sub={p.position} onPress={() => openPlayer(p.p.id)} />
              ))}
              {others.map((name, i) => (
                <LinkRow key={name} first={!x.players.length && i === 0} left={<RowIcon name="person-outline" />} title={name} />
              ))}
            </Box>
          </Section>
        )}
        {wins.length > 0 && (
          <Section title={t('highlights.awards')}>
            <Box>
              {wins.map((w, i) => (
                <LinkRow key={w.id} first={i === 0} left={<RowIcon name="ribbon-outline" />} title={w.text} />
              ))}
            </Box>
          </Section>
        )}
        <TournamentsBox list={x.tournaments} />
        <History list={x.matches} c={c} title={t('highlights.history')} />
      </Page>
    </>
  );
}

export function PlayerHighlightsScreen() {
  const { t } = useT();
  return (
    <Profile find={(c, id) => c.players.get(id)} missing={t('highlights.playerMissing')}>
      {(x, c) => <PlayerBody x={x} c={c} />}
    </Profile>
  );
}
export function TeamHighlightsScreen() {
  const { t } = useT();
  return (
    <Profile find={(c, id) => c.teams.get(id)} missing={t('highlights.teamMissing')}>
      {(x, c) => <TeamBody x={x} c={c} />}
    </Profile>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageBottom },
  flex: { flex: 1, minWidth: 0 },
  mt4: { marginTop: 4 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 15, marginTop: 16 },
  ring: { borderRadius: 46, borderWidth: 2, borderColor: ch.lime, padding: 2 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
});

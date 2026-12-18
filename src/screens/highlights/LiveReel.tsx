import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { venuePhoto } from '@/components/live/LiveMatchCard';
import { byClosestFinish } from '@/components/live/liveCardModel';
import { shareText } from '@/components/live/matchCentreModel';
import { useShareText } from '@/components/live/useShareText';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAsync, type Match } from '@/data';
import { useT } from '@/i18n';
import { LiveTab as MatchLive, ScoreLines } from '@/screens/match/MatchCentreScreen';
import { T } from '@/screens/onboarding/kit';
import { closeMini } from '@/state/miniPlayer';
import { ch, lv } from '@/theme';
import { sidesOf } from '../tournament/TournamentHubScreen';
import { loadCatalog, matchName, type Catalog } from './model';
import { Btn, goBack, LivePill, LoadError, LoadingBlock, openMatch, Section, SIDE, VideoGrid } from './parts';
import { Feed, Photo, RailButton, ReelPage, Round, Stream, TapToPause, TopBar, useFocused, type FeedPage } from './reelParts';

/** Only the match in front has a running video; the others show their photo, which saves data and battery. */
export function Picture({ m, front, play, muted }: { m: Match; front: boolean; play: boolean; muted: boolean }) {
  const { t } = useT();
  const cover = venuePhoto(m.sport);
  return front && m.liveStreamUrl ? <Stream source={m.liveStreamUrl} cover={cover} play={play} muted={muted} failed={t('highlights.streamEnded')} /> : <Photo cover={cover} />;
}

/* ── full and half screen ── */
type Shared = { muted: boolean; paused: boolean; focused: boolean; onMute: () => void; onToggle: () => void };

function FullPage({ item: m, height, front, onNext, muted, paused, focused, onToggle, onHalf }: FeedPage<Match> & Shared & { onHalf: () => void }) {
  const { t } = useT();
  const share = useShareText();
  const { card, sides } = sidesOf(m);
  return (
    <ReelPage
      height={height}
      picture={<Picture m={m} front={front && focused} play={!paused} muted={muted} />}
      paused={front && paused}
      onToggle={onToggle}
      nextLabel={t('highlights.nextMatch')}
      onNext={onNext}
      rail={
        <>
          <RailButton icon="contract" text={t('highlights.half')} label={t('highlights.halfLabel')} onPress={onHalf} />
          <RailButton icon="stats-chart" text={t('highlights.score')} label={t('highlights.scorecard')} onPress={() => openMatch(m.id)} />
          <RailButton icon="share-social-outline" text={t('highlights.share')} onPress={() => share(shareText(m, card, sides))} />
        </>
      }
    >
      <View pointerEvents="none">
        <T size={13.5} w={700} color={ch.white} numberOfLines={1}>
          {card.tournamentName || m.stage}
        </T>
        <ScoreLines compact match={m} card={card} sides={sides} />
      </View>
    </ReelPage>
  );
}

/** Video above, scorecard below. Also where a match without a live video lands. */
function HalfPage({ m, c, muted, paused, focused, onMute, onToggle, onFull }: { m: Match; c: Catalog; onFull: () => void } & Shared) {
  const { t } = useT();
  const { bottom } = useSafeAreaInsets();
  const share = useShareText();
  const { card, sides } = sidesOf(m);
  const on = m.status === 'live' && !!m.liveStreamUrl;
  const clips = c.videos.filter((v) => v.matchId === m.id);
  return (
    <View style={styles.flex}>
      <View style={styles.halfVideo}>
        <Picture m={m} front={focused && on} play={!paused} muted={muted} />
        {on ? (
          <TapToPause paused={paused} onPress={onToggle} />
        ) : (
          <View style={styles.ended}>
            <T size={15} w={700} color={ch.white} align="center">
              {t('highlights.streamEnded')}
            </T>
          </View>
        )}
        <TopBar center={m.status === 'live' && <LivePill clock={card.clock} />} muted={muted} onMute={on ? onMute : undefined} />
        {on && (
          <View style={styles.expand}>
            <Round icon="expand" label={t('highlights.fullScreen')} onPress={onFull} />
          </View>
        )}
      </View>
      <ScrollView style={styles.sheet} contentContainerStyle={{ paddingBottom: bottom + 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.panel}>
          <T size={13} w={700} color={lv.text85} numberOfLines={1} accessibilityRole="header" accessibilityLabel={matchName(m, c.teamName)}>
            {card.tournamentName || m.stage}
          </T>
          <ScoreLines compact match={m} card={card} sides={sides} />
        </View>
        <View style={styles.body}>
          <MatchLive match={m} card={card} />
          <View style={styles.btns}>
            <Btn kind="lime" label={t('highlights.scorecard')} onPress={() => openMatch(m.id)} style={styles.grow} />
            <Btn kind="navy" icon="share-social-outline" label={t('highlights.share')} onPress={() => share(shareText(m, card, sides))} style={styles.grow} />
          </View>
          {clips.length > 0 && (
            <Section title={t('highlights.fromMatch')}>
              <VideoGrid list={clips} c={c} size={2} />
            </Section>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Live({ c, id }: { c: Catalog; id: string }) {
  const reduced = useReducedMotion();
  const focused = useFocused();
  const list = useMemo(() => [...c.matches.values()].filter((m) => m.status === 'live' && m.liveStreamUrl).sort(byClosestFinish), [c]);
  const [cur, setCur] = useState(id);
  const [half, setHalf] = useState(!list.some((m) => m.id === id));
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(reduced);
  useEffect(closeMini, []);
  const m = c.matches.get(cur)!;
  const shared: Shared = { muted, paused, focused, onMute: () => setMuted(!muted), onToggle: () => setPaused(!paused) };
  return half ? (
    <HalfPage m={m} c={c} {...shared} onFull={() => setHalf(false)} />
  ) : (
    <View style={styles.flex}>
      <Feed
        list={list}
        first={cur}
        onFront={(x) => {
          setCur(x);
          setPaused(reduced);
        }}
        page={(p) => <FullPage {...p} {...shared} onHalf={() => setHalf(true)} />}
      />
      <TopBar center={<LivePill clock={sidesOf(m).card.clock} />} muted={muted} onMute={shared.onMute} />
    </View>
  );
}

/** Loads the catalogue on a navy page; loading, error and "not there" each keep a close button. */
export function ReelShell({ children }: { children: (c: Catalog) => ReactNode | null }) {
  const { t } = useT();
  const { top } = useSafeAreaInsets();
  const q = useAsync(loadCatalog, []);
  const ready = q.status === 'success' ? children(q.data) : null;
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {ready ?? (
        <View style={[styles.wait, { paddingTop: top + 70 }]}>
          {q.status === 'loading' ? (
            <LoadingBlock />
          ) : (
            <View style={styles.message}>
              {q.status === 'error' ? (
                <LoadError offline={q.offline} onRetry={q.reload} />
              ) : (
                <EmptyState size="screen" icon="videocam-off-outline" title={t('highlights.videoMissing')} body={t('highlights.missingBody')} actionLabel={t('match.goBack')} onAction={goBack} />
              )}
            </View>
          )}
          <TopBar />
        </View>
      )}
    </View>
  );
}

/** Live video of a match: full screen like a reel, or half screen with the scorecard. */
export function LiveVideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReelShell>{(c) => (c.matches.has(id) ? <Live key={id} c={c} id={id} /> : null)}</ReelShell>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.navy },
  flex: { flex: 1, minWidth: 0 },
  grow: { flexGrow: 1 },
  ended: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(8,14,32,0.6)' },
  halfVideo: { height: '46%', overflow: 'hidden', backgroundColor: ch.navy },
  expand: { position: 'absolute', right: 16, bottom: 32 },
  sheet: { flex: 1, marginTop: -20, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: lv.pageBottom },
  panel: { backgroundColor: ch.navy, borderRadius: 26, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 16 },
  body: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: SIDE, paddingTop: 14 },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  wait: { flex: 1, paddingHorizontal: 18 },
  message: { borderRadius: 24, backgroundColor: ch.white, minHeight: 360 },
});

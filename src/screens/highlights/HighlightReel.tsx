import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Highlight, Match } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { useSocial } from '@/services/social';
import { useLoginGate } from '@/state/loginGate';
import { closeMini, miniPosition, showMini } from '@/state/miniPlayer';
import { useSession } from '@/state/session';
import { ch, lv } from '@/theme';
import { compactNumber } from '@/utils/format';
import { dayOf } from '../tournament/hubModel';
import { scoreOf, sidesOf } from '../tournament/TournamentHubScreen';
import { matchName, type Catalog } from './model';
import { coverOf, openLive, openMatch, openPlayer, openTeam, TagPill, useShareVideo } from './parts';
import { ReelShell } from './LiveReel';
import { Feed, Photo, RailButton, ReelPage, Stream, TopBar, useFocused, type FeedPage } from './reelParts';

/** "● LIVE · 67'   VYF 2 – 1 ALJ   Live video ›" while the game of this video is still on. */
function LiveStrip({ m }: { m: Match }) {
  const { t } = useT();
  const { card, sides } = sidesOf(m);
  // Home and away as listed, whoever bats or leads.
  const [a, b] = sides;
  return (
    <Pressable onPress={() => (m.liveStreamUrl ? openLive(m.id) : openMatch(m.id))} accessibilityRole="button" accessibilityLabel={`${t(m.liveStreamUrl ? 'highlights.watchLive' : 'highlights.scorecard')}. ${card.a11y}`} style={({ pressed }) => [styles.strip, pressed && styles.pressed]}>
      <View style={styles.dot} />
      <T size={13} w={800} color={lv.lime} maxFontSizeMultiplier={1.1}>
        {card.clock ?? t('highlights.live')}
      </T>
      <T size={13} w={700} color={ch.white} align="center" numberOfLines={1} style={styles.flex} maxFontSizeMultiplier={1.1}>
        {a.short} {scoreOf(a)} – {scoreOf(b)} {b.short}
      </T>
      <T size={13} w={700} color={lv.lime} maxFontSizeMultiplier={1.1}>
        {t(m.liveStreamUrl ? 'highlights.liveVideo' : 'highlights.score')}
      </T>
      <Ionicons name="chevron-forward" size={15} color={lv.lime} />
    </Pressable>
  );
}

/** Who is in it; a name with its own page opens that page. */
function Names({ v, c }: { v: Highlight; c: Catalog }) {
  const m = v.matchId ? c.matches.get(v.matchId) : undefined;
  const players = v.playerIds.map((id) => c.players.get(id)).filter((x) => !!x);
  const teams = v.teamIds.map((id) => c.teams.get(id)).filter((x) => !!x);
  const links = [...players.map((x) => ({ id: x.p.id, name: x.p.displayName, open: () => openPlayer(x.p.id) })), ...teams.map((x) => ({ id: x.team.id, name: x.team.name, open: () => openTeam(x.team.id) }))];
  if (!links.length)
    return (
      <T size={13.5} w={600} color={lv.text85} numberOfLines={2} style={styles.mt4}>
        {m ? matchName(m, c.teamName) : v.tournamentId && c.tournaments.get(v.tournamentId)?.name}
      </T>
    );
  return (
    <View style={styles.names}>
      {links.map((l) => (
        <Pressable key={l.id} onPress={l.open} accessibilityRole="link" accessibilityLabel={l.name} hitSlop={{ top: 6, bottom: 6 }} style={({ pressed }) => [styles.name, pressed && styles.pressed]}>
          <T size={12.5} w={700} color={ch.white} numberOfLines={1}>
            {l.name}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

type Shared = { c: Catalog; muted: boolean; paused: boolean; focused: boolean; onToggle: () => void; onTime: (sec: number) => void; startAt: (id: string) => number };
function ClipPage({ item: v, height, front, onNext, c, muted, paused, focused, onToggle, onTime, startAt }: FeedPage<Highlight> & Shared) {
  const { t } = useT();
  const share = useShareVideo();
  const like = useSocial('likes', v.id);
  const m = v.matchId ? c.matches.get(v.matchId) : undefined;
  const likes = compactNumber(v.likes + (like.on ? 1 : 0));
  return (
    <ReelPage
      height={height}
      picture={front ? <Stream source={v.videoUrl!} cover={coverOf(v)} play={focused && !paused} muted={muted} failed={t('highlights.unavailable')} at={startAt(v.id)} onTime={onTime} /> : <Photo cover={coverOf(v)} />}
      paused={front && paused}
      onToggle={onToggle}
      nextLabel={t('highlights.nextVideo')}
      onNext={onNext}
      rail={
        <>
          <RailButton icon={like.on ? 'heart' : 'heart-outline'} text={likes} label={`${t(like.on ? 'highlights.liked' : 'highlights.like')}, ${likes}`} selected={like.on} onPress={like.toggle} />
          {m && <RailButton icon="stats-chart" text={t('highlights.score')} label={t('highlights.scorecard')} onPress={() => openMatch(m.id)} />}
          <RailButton icon="share-social-outline" text={t('highlights.share')} onPress={() => share(v)} />
        </>
      }
    >
      <View pointerEvents="box-none">
        <TagPill text={dayOf(v.publishedAt)} />
        <T size={22} lh={27} w={900} color={ch.white} numberOfLines={2} accessibilityRole="header" style={styles.title}>
          {v.title}
        </T>
        <Names v={v} c={c} />
        {m?.status === 'live' && <LiveStrip m={m} />}
      </View>
    </ReelPage>
  );
}

function Clips({ c, list, id }: { c: Catalog; list: Highlight[]; id: string }) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const focused = useFocused();
  const { isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const [cur, setCur] = useState(id);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(reduced);
  // Carries on where the small video was.
  const [from] = useState(() => ({ id, sec: miniPosition(id) }));
  const time = useRef(from.sec);
  useEffect(closeMini, []);
  // Closing this page (button, Back or swipe) keeps the video playing small. Not when it was paused, or when another page was in front.
  const keep = useRef<(() => void) | null>(null);
  useEffect(() => {
    const v = list.find((x) => x.id === cur);
    keep.current = v && focused && !paused ? () => showMini({ id: v.id, title: v.title, source: v.videoUrl!, cover: coverOf(v), at: time.current }) : null;
  }, [list, cur, focused, paused]);
  useEffect(() => () => keep.current?.(), []);
  return (
    <View style={styles.flex}>
      <Feed
        list={list}
        first={id}
        // Guests watch one video; going on to the next asks them to sign in.
        onLocked={isGuest ? (next) => requireAuth('highlights', next) : undefined}
        onFront={(x) => {
          time.current = 0;
          setCur(x);
          setPaused(reduced);
        }}
        page={(p) => (
          <ClipPage
            {...p}
            c={c}
            muted={muted}
            paused={paused}
            focused={focused}
            onToggle={() => setPaused(!paused)}
            onTime={(sec) => {
              time.current = sec;
            }}
            startAt={(x) => (x === from.id ? from.sec : 0)}
          />
        )}
      />
      <TopBar
        center={
          <T size={17} w={800} color={ch.white}>
            {t('highlights.title')}
          </T>
        }
        muted={muted}
        onMute={() => setMuted(!muted)}
      />
    </View>
  );
}

function Ready({ c, id }: { c: Catalog; id?: string }) {
  // Newest first: today, yesterday, then older.
  const list = useMemo(() => c.videos.filter((v) => v.videoUrl), [c]);
  const first = list.find((v) => v.id === id) ?? list[0]!;
  return <Clips key={first.id} c={c} list={list} id={first.id} />;
}

/** Highlights, full screen: the first thing the Highlights button opens. */
export function HighlightReelScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ReelShell>{(c) => (c.videos.some((v) => v.videoUrl) ? <Ready c={c} id={id} /> : null)}</ReelShell>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  mt4: { marginTop: 4 },
  title: { marginTop: 9 },
  names: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
  name: { maxWidth: '100%', minHeight: 32, borderRadius: 16, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  strip: { minHeight: 46, marginTop: 12, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(215,255,0,0.3)', backgroundColor: 'rgba(8,14,32,0.65)', paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime },
});

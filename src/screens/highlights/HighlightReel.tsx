import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, View, type TextInput } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Highlight, Match } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { getHelpAbout } from '@/screens/support/parts';
import { addComment, removeComment, useComments } from '@/services/comments';
import { useSocial } from '@/services/social';
import { withAccount } from '@/state/accountGate';
import { useLoginGate } from '@/state/loginGate';
import { closeMini, miniPosition, showMini } from '@/state/miniPlayer';
import { useSession } from '@/state/session';
import { ch, lv } from '@/theme';
import { compactNumber } from '@/utils/format';
import { dayOf } from '../tournament/hubModel';
import { sidesOf } from '../tournament/TournamentHubScreen';
import { matchName, type Catalog } from './model';
import { BAR_SPACE, CommentBar, CommentSheet, LatestComments } from './Comments';
import { coverOf, goBack, openLive, openMatch, openPlayer, openTeam, PlayerAvatar, TagPill, TeamCrest, useShareVideo } from './parts';
import { ReelShell } from './LiveReel';
import { Feed, Mute, Photo, RailButton, ReelPage, Round, Stream, useFocused, type FeedPage } from './reelParts';

/** Red "Live" while the match of this video is still on: opens its live video, or the score when there is none. */
function LiveButton({ m }: { m: Match }) {
  const { t } = useT();
  const { card } = sidesOf(m);
  return (
    <Pressable onPress={() => (m.liveStreamUrl ? openLive(m.id) : openMatch(m.id))} accessibilityRole="button" accessibilityLabel={`${t(m.liveStreamUrl ? 'highlights.watchLive' : 'highlights.scorecard')}. ${card.a11y}`} style={({ pressed }) => [styles.pill, styles.live, pressed && styles.pressed]}>
      <Ionicons name="videocam-outline" size={18} color={ch.white} />
      <T size={14} w={700} color={ch.white} maxFontSizeMultiplier={1.1}>
        {t('highlights.liveShort')}
      </T>
    </Pressable>
  );
}

/** Live and times played on the left; sound and close on the right. */
function ClipTop({ v, m, muted, onMute }: { v: Highlight; m?: Match; muted: boolean; onMute: () => void }) {
  const { t } = useT();
  const { top } = useSafeAreaInsets();
  const views = compactNumber(v.views);
  return (
    <View style={[styles.top, { top: top + 12 }]} pointerEvents="box-none">
      {m?.status === 'live' && <LiveButton m={m} />}
      <View style={styles.pill} accessible accessibilityLabel={t('highlights.views', { n: views })}>
        <Ionicons name="play-circle-outline" size={20} color={ch.white} />
        <T size={14} w={700} color={ch.white} maxFontSizeMultiplier={1.1}>
          {views}
        </T>
      </View>
      <View style={styles.flex} pointerEvents="none" />
      <Mute muted={muted} onPress={onMute} />
      <Round icon="close" label={t('common.close')} onPress={goBack} />
    </View>
  );
}

/** The player (else the team) of the video, with a + to follow. */
function Who({ v, c }: { v: Highlight; c: Catalog }) {
  const player = v.playerIds.map((id) => c.players.get(id)).find((x) => !!x);
  const team = v.teamIds.map((id) => c.teams.get(id)).find((x) => !!x);
  if (player) return <WhoButton kind="players" id={player.p.id} name={player.p.displayName} onPress={() => openPlayer(player.p.id)} picture={<PlayerAvatar x={player} size={48} />} />;
  if (team) return <WhoButton kind="teams" id={team.team.id} name={team.team.name} onPress={() => openTeam(team.team.id)} picture={<TeamCrest team={team.team} size={48} />} />;
  return null;
}
function WhoButton({ kind, id, name, picture, onPress }: { kind: 'players' | 'teams'; id: string; name: string; picture: ReactNode; onPress: () => void }) {
  const { t } = useT();
  const follow = useSocial(kind, id);
  return (
    <View style={styles.who}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={name} style={({ pressed }) => [styles.whoRing, pressed && styles.pressed]}>
        {picture}
      </Pressable>
      <Pressable onPress={follow.toggle} hitSlop={{ top: 4, left: 10, right: 12, bottom: 8 }} accessibilityRole="button" accessibilityState={{ selected: follow.on }} accessibilityLabel={`${t(follow.on ? 'highlights.following' : 'highlights.follow')}, ${name}`} style={styles.plus}>
        <Ionicons name={follow.on ? 'checkmark' : 'add'} size={16} color={ch.navy} />
      </Pressable>
    </View>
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

type Shared = { c: Catalog; muted: boolean; paused: boolean; focused: boolean; onToggle: () => void; onComments: () => void; onTime: (sec: number) => void; startAt: (id: string) => number };
function ClipPage({ item: v, height, front, c, muted, paused, focused, onToggle, onComments, onTime, startAt }: FeedPage<Highlight> & Shared) {
  const { t } = useT();
  const share = useShareVideo();
  const like = useSocial('likes', v.id);
  const { list: comments, me } = useComments(v.id);
  const m = v.matchId ? c.matches.get(v.matchId) : undefined;
  const likes = compactNumber(v.likes + (like.on ? 1 : 0));
  return (
    <ReelPage
      height={height}
      picture={front ? <Stream source={v.videoUrl!} cover={coverOf(v)} play={focused && !paused} muted={muted} failed={t('highlights.unavailable')} at={startAt(v.id)} onTime={onTime} /> : <Photo cover={coverOf(v)} />}
      paused={front && paused}
      onToggle={onToggle}
      barSpace={BAR_SPACE}
      rail={
        <>
          <Who v={v} c={c} />
          <RailButton icon={like.on ? 'heart' : 'heart-outline'} text={likes} label={`${t(like.on ? 'highlights.liked' : 'highlights.like')}, ${likes}`} selected={like.on} onPress={like.toggle} />
          <RailButton icon="chatbubble-ellipses-outline" text={compactNumber(comments.length)} label={t('highlights.allComments', { n: comments.length })} onPress={onComments} />
          <RailButton icon="share-social-outline" text={t('highlights.share')} onPress={() => share(v)} />
          {m && <RailButton icon="stats-chart" text={t('highlights.score')} label={t('highlights.scorecard')} onPress={() => openMatch(m.id)} />}
        </>
      }
    >
      <View pointerEvents="box-none">
        <LatestComments list={comments} me={me} onPress={onComments} />
        <TagPill text={dayOf(v.publishedAt)} />
        <T size={20} lh={25} w={900} color={ch.white} numberOfLines={2} accessibilityRole="header" style={styles.title}>
          {v.title}
        </T>
        <Names v={v} c={c} />
      </View>
    </ReelPage>
  );
}

function Clips({ c, list, id }: { c: Catalog; list: Highlight[]; id: string }) {
  const reduced = useReducedMotion();
  const focused = useFocused();
  const { isGuest, user } = useSession();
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
  const v = list.find((x) => x.id === cur)!;
  const { list: comments, me } = useComments(cur);
  const [sheet, setSheet] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const write = () => requireAuth('comment', () => input.current?.focus());
  // The sheet has to be gone first: two modals at once can freeze iOS.
  const afterSheet = (run: () => void) => {
    setSheet(false);
    setTimeout(run, 450);
  };
  return (
    <View style={styles.flex}>
      <Feed
        list={list}
        first={id}
        // Guests watch one video; going on to the next asks them to sign in.
        onLocked={isGuest ? (next) => requireAuth('highlights', next) : undefined}
        onFront={(x) => {
          time.current = 0;
          Keyboard.dismiss();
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
            onComments={() => setSheet(true)}
            onTime={(sec) => {
              time.current = sec;
            }}
            startAt={(x) => (x === from.id ? from.sec : 0)}
          />
        )}
      />
      <ClipTop v={v} m={v.matchId ? c.matches.get(v.matchId) : undefined} muted={muted} onMute={() => setMuted(!muted)} />
      <CommentBar key={cur} ref={input} onSend={(text) => user && void addComment(cur, user, text)} onLocked={isGuest ? write : undefined} />
      <CommentSheet
        visible={sheet}
        list={comments}
        me={me}
        onClose={() => setSheet(false)}
        onWrite={() => afterSheet(write)}
        onDelete={(x) => me && void removeComment(x.id, me)}
        onReport={(x) => afterSheet(() => withAccount('account', () => getHelpAbout({ type: v.matchId ? 'match' : 'tournament', id: v.matchId ?? v.tournamentId ?? v.id, label: `Comment by ${x.name} on "${v.title}": ${x.text}` })))}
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
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { height: 44, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(8,14,32,0.6)' },
  live: { backgroundColor: lv.red },
  who: { alignItems: 'center', marginBottom: 8 },
  whoRing: { borderRadius: 26, borderWidth: 2, borderColor: ch.white },
  plus: { position: 'absolute', bottom: -8, right: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
});

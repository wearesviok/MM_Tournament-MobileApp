import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Crest, PHOTO_POSITION, venuePhoto } from '@/components/live/LiveMatchCard';
import { useShareText } from '@/components/live/useShareText';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import type { Highlight, Team } from '@/data';
import { useT, type TKey } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { useSocial, type SocialKind } from '@/services/social';
import { openReel } from '@/state/miniPlayer';
import { useToast } from '@/state/toast';
import { ch, fontFamily, lv } from '@/theme';
import { compactNumber, formatDuration } from '@/utils/format';
import { dayOf } from '../tournament/hubModel';
import { withAccount } from '@/state/accountGate';
import { matchName, type Catalog, type PlayerCard, type TeamCard } from './model';

type IconName = ComponentProps<typeof Ionicons>['name'];

const LINK = 'https://meramaidaan.app/highlights';
export const videoLink = (id: string) => `${LINK}/${id}`;
/** Guests see the lists; opening one of these asks them to sign in. */
export const openVideo = (id: string) => withAccount('follow', () => router.push({ pathname: '/highlights/[id]', params: { id } }));
export const openPlayer = (id: string) => withAccount('follow', () => router.push({ pathname: '/highlights/player/[id]', params: { id } }));
export const openTeam = (id: string) => withAccount('follow', () => router.push({ pathname: '/highlights/team/[id]', params: { id } }));
export const openMatch = (id: string) => withAccount('follow', () => router.push({ pathname: '/match/[id]', params: { id } }));
export const openLive = (id: string) => withAccount('follow', () => router.push({ pathname: '/highlights/live/[id]', params: { id } }));
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/highlights'));

/** Page side space and the widest the content gets on a tablet or computer. */
export const SIDE = 20;
export const MAX_W = 1120;
const GAP = 14;
/** Phone 1 column, tablet 2, desktop 3. */
export function useGrid() {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_W) - SIDE * 2;
  const cols = width >= 1024 ? 3 : width >= 700 ? 2 : 1;
  return { inner, cols, cardW: Math.floor((inner - GAP * (cols - 1)) / cols) };
}
export function Page({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.page, style]}>{children}</View>;
}
export function Grid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/** `count` sits right after the title; `right` at the far end. */
export function Section({ title, count, right, dark, children }: { title: string; count?: number; right?: string; dark?: boolean; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <T size={18} w={900} color={dark ? ch.white : ch.navy} accessibilityRole="header" accessibilityLabel={count === undefined ? title : `${title}, ${count}`} style={count === undefined ? styles.flex : styles.shrink}>
          {title}
        </T>
        {count !== undefined && (
          <View style={styles.count} aria-hidden>
            <T size={11} lh={14} w={800} color={lv.lime} maxFontSizeMultiplier={1.1}>
              {count}
            </T>
          </View>
        )}
        {!!right && (
          <T size={12.5} w={700} color={dark ? lv.text75 : ch.muted}>
            {right}
          </T>
        )}
      </View>
      {children}
    </View>
  );
}

/** A long list a page at a time. */
export function useMore<X>(list: X[], size: number) {
  const { t } = useT();
  const [n, setN] = useState(size);
  const more =
    list.length > n ? (
      <Pressable onPress={() => setN(n + size)} accessibilityRole="button" style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
        <T size={14} w={800} color={ch.navy}>
          {t('highlights.showMore')}
        </T>
        <Ionicons name="chevron-down" size={17} color={ch.navy} />
      </Pressable>
    ) : null;
  return { shown: list.slice(0, n), more };
}

type BtnKind = 'lime' | 'navy' | 'light' | 'dark';
const BTN: Record<BtnKind, { bg: string; fg: string }> = { lime: { bg: ch.lime, fg: ch.navy }, navy: { bg: ch.navy, fg: ch.white }, light: { bg: ch.grey, fg: ch.navy }, dark: { bg: lv.chip, fg: ch.white } };
export function Btn({ label, icon, kind = 'light', onPress, a11y, selected, style }: { label: string; icon?: IconName; kind?: BtnKind; onPress: () => void; a11y?: string; selected?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = BTN[kind];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={selected === undefined ? undefined : { selected }} style={({ pressed }) => [styles.btn, { backgroundColor: c.bg }, style, pressed && styles.pressed]}>
      {icon && <Ionicons name={icon} size={18} color={c.fg} />}
      <T size={13.5} w={800} color={c.fg} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {label}
      </T>
    </Pressable>
  );
}
export function FollowButton({ kind, id, name, dark }: { kind: Exclude<SocialKind, 'likes'>; id: string; name: string; dark?: boolean }) {
  const { t } = useT();
  const s = useSocial(kind, id);
  const label = t(s.on ? 'highlights.following' : 'highlights.follow');
  return <Btn kind={s.on ? (dark ? 'dark' : 'light') : 'lime'} icon={s.on ? 'checkmark' : 'add'} label={label} a11y={`${label}, ${name}`} selected={s.on} onPress={s.toggle} style={styles.flex} />;
}

export function useCopyLink() {
  const { t } = useT();
  const toast = useToast();
  return (link: string) =>
    Clipboard.setStringAsync(link).then(
      () => toast.show(t('highlights.linkCopied')),
      () => toast.show(t('match.shareFailed')),
    );
}

/* ── videos ── */
const TAG: Record<NonNullable<Highlight['tag']>, TKey> = { 'goal-of-the-week': 'highlights.goalOfWeek', 'best-performance': 'highlights.bestPerformance' };
export function TagPill({ tag, text }: { tag?: Highlight['tag']; text?: string }) {
  const { t } = useT();
  const label = text ?? (tag ? t(TAG[tag]) : '');
  return label ? (
    <View style={styles.tag}>
      <T size={11} w={800} color={ch.navy} upper maxFontSizeMultiplier={1.1}>
        {label}
      </T>
    </View>
  ) : null;
}
/** Cover picture: the video's own, else the sport's venue. */
export const coverOf = (v: Pick<Highlight, 'thumbnailUrl' | 'sport'>) => (v.thumbnailUrl ? { uri: v.thumbnailUrl } : venuePhoto(v.sport));

/** "● LIVE · 17.3 OV" over a picture or video. */
export function LivePill({ clock }: { clock?: string }) {
  const { t } = useT();
  return (
    <View style={styles.livePill} pointerEvents="none">
      <View style={styles.liveDot} />
      <T size={12} w={800} color={lv.lime} maxFontSizeMultiplier={1.1}>
        {[t('highlights.live'), clock].filter(Boolean).join(' · ')}
      </T>
    </View>
  );
}

function Cover({ v, big }: { v: Highlight; big?: boolean }) {
  return (
    <View style={styles.cover}>
      <Image source={coverOf(v)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} />
      <View style={styles.coverShade} />
      <View style={[styles.play, big && styles.playBig]}>
        <Ionicons name="play" size={big ? 28 : 22} color={ch.navy} style={styles.playIcon} />
      </View>
      <View style={styles.coverTag}>
        <TagPill tag={v.tag} />
      </View>
      <View style={styles.length}>
        <T size={12} w={700} color={ch.white} maxFontSizeMultiplier={1}>
          {formatDuration(v.durationSec)}
        </T>
      </View>
    </View>
  );
}
/** "Aaron J. · Vyttila Youth FC v Aluva Juniors" */
function aboutVideo(v: Highlight, c: Catalog) {
  const m = v.matchId ? c.matches.get(v.matchId) : undefined;
  const who = v.playerIds.map((id) => c.players.get(id)?.p.displayName).filter(Boolean);
  return { who: who.join(', '), match: m ? matchName(m, c.teamName) : v.teamIds.map(c.teamName).join(' v '), day: dayOf(m?.startTime ?? v.publishedAt), tournament: v.tournamentId ? c.tournaments.get(v.tournamentId)?.name : undefined };
}
export function useShareVideo() {
  const share = useShareText();
  return (v: Highlight) => share(`${v.title}\n${videoLink(v.id)}\nMera Maidaan`);
}

/** Video card: opens the video; Share is its own button beside the text. */
export function VideoCard({ v, c, width, big }: { v: Highlight; c: Catalog; width: number; big?: boolean }) {
  const { t } = useT();
  const share = useShareVideo();
  const a = aboutVideo(v, c);
  const views = t('highlights.views', { n: compactNumber(v.views) });
  const line = [t(`sports.${v.sport}`), a.tournament].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, { width }]}>
      <Pressable onPress={() => openVideo(v.id)} accessibilityRole="button" accessibilityLabel={[v.title, a.who, line, a.match, a.day, formatDuration(v.durationSec), views].filter(Boolean).join(', ')} style={({ pressed }) => [styles.flexGrow, pressed && styles.pressed]}>
        <Cover v={v} big={big} />
        <View style={styles.cardText}>
          <T size={big ? 19 : 16} lh={big ? 24 : 21} w={800} color={ch.navy} numberOfLines={2}>
            {v.title}
          </T>
          <T size={13} w={600} color={ch.navy} numberOfLines={1} style={styles.mt4}>
            {a.match || a.tournament}
          </T>
          <T size={12.5} color={ch.muted} numberOfLines={1} style={styles.mt2}>
            {line}
          </T>
        </View>
      </Pressable>
      <View style={styles.cardFoot}>
        <T size={12.5} w={600} color={ch.muted} style={styles.flex} numberOfLines={1}>
          {a.day} · {views}
        </T>
        <Pressable onPress={() => share(v)} accessibilityRole="button" accessibilityLabel={`${t('highlights.share')}, ${v.title}`} style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}>
          <Ionicons name="share-social-outline" size={19} color={ch.navy} />
        </Pressable>
      </View>
    </View>
  );
}
export function VideoGrid({ list, c, size = 9 }: { list: Highlight[]; c: Catalog; size?: number }) {
  const { cardW } = useGrid();
  const { shown, more } = useMore(list, size);
  return (
    <>
      <Grid>
        {shown.map((v) => (
          <VideoCard key={v.id} v={v} c={c} width={cardW} />
        ))}
      </Grid>
      {more}
    </>
  );
}
/** Small video cards, two across on a phone, newest first. A tap plays full screen from that video on. */
export function Clips({ list, size }: { list: Highlight[]; size: number }) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const { inner } = useGrid();
  const cols = width >= 1024 ? 4 : width >= 700 ? 3 : 2;
  const w = Math.floor((inner - GAP * (cols - 1)) / cols);
  const { shown, more } = useMore(list, size);
  return (
    <>
      <Grid>
        {shown.map((v) => {
          const line = `${t(`sports.${v.sport}`)} · ${dayOf(v.publishedAt)}`;
          return (
            <Pressable key={v.id} onPress={() => (v.videoUrl ? withAccount('follow', () => openReel(v.id)) : openVideo(v.id))} accessibilityRole="button" accessibilityLabel={`${v.title}, ${line}, ${formatDuration(v.durationSec)}`} style={({ pressed }) => [{ width: w }, pressed && styles.pressed]}>
              <View style={styles.clip}>
                <Image source={coverOf(v)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} />
                <View style={styles.clipPlay}>
                  <Ionicons name="play" size={19} color={ch.navy} style={styles.playIcon} />
                </View>
                <View style={styles.length}>
                  <T size={11} w={700} color={ch.white} maxFontSizeMultiplier={1}>
                    {formatDuration(v.durationSec)}
                  </T>
                </View>
              </View>
              <T size={14.5} lh={18} w={800} color={ch.navy} numberOfLines={2} style={styles.mt8}>
                {v.title}
              </T>
              <T size={12} w={600} color={ch.muted} numberOfLines={1} style={styles.mt2}>
                {line}
              </T>
            </Pressable>
          );
        })}
      </Grid>
      {more}
    </>
  );
}
/** Small row on the navy video page. */
export function VideoRow({ v, c }: { v: Highlight; c: Catalog }) {
  const { t } = useT();
  const a = aboutVideo(v, c);
  return (
    <Pressable onPress={() => withAccount('follow', () => router.replace({ pathname: '/highlights/[id]', params: { id: v.id } }))} accessibilityRole="button" accessibilityLabel={`${v.title}, ${a.who || a.match}`} style={({ pressed }) => [styles.vRow, pressed && styles.pressed]}>
      <View style={styles.vThumb}>
        <Image source={coverOf(v)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} />
        <View style={styles.length}>
          <T size={11} w={700} color={ch.white} maxFontSizeMultiplier={1}>
            {formatDuration(v.durationSec)}
          </T>
        </View>
      </View>
      <View style={styles.flex}>
        <T size={14.5} lh={19} w={800} color={ch.white} numberOfLines={2}>
          {v.title}
        </T>
        <T size={12.5} color={lv.text75} numberOfLines={1} style={styles.mt2}>
          {[a.who || a.match, t('highlights.views', { n: compactNumber(v.views) })].filter(Boolean).join(' · ')}
        </T>
      </View>
    </Pressable>
  );
}

/* ── players and teams ── */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
/** Photo only when the player (or a parent) allows it; else initials. */
export function PlayerAvatar({ x, size }: { x: PlayerCard; size: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  const { p } = x;
  return (
    <View style={[styles.avatar, box]}>
      {p.showPhoto && p.photo ? (
        <Image source={typeof p.photo === 'string' ? { uri: p.photo } : p.photo} style={box} contentFit="cover" />
      ) : (
        <T size={size * 0.34} w={800} color={lv.lime} maxFontSizeMultiplier={1}>
          {initials(p.displayName)}
        </T>
      )}
    </View>
  );
}
export function TeamCrest({ team, size = 22 }: { team: Team; size?: number }) {
  return <Crest size={size} t={{ name: team.name, short: team.shortName.slice(0, 3).toUpperCase(), color: team.color, score: '', active: false }} />;
}
export function StatTiles({ items, dark }: { items: { label: string; value: string }[]; dark?: boolean }) {
  return (
    <View style={styles.tiles}>
      {items.map((s) => (
        <View key={s.label} style={[styles.tile, dark && styles.tileDark]} accessible accessibilityLabel={`${s.label} ${s.value}`}>
          <T size={20} color={dark ? ch.white : ch.navy} style={styles.num} maxFontSizeMultiplier={1.15}>
            {s.value}
          </T>
          <T size={12} w={600} color={dark ? lv.text75 : ch.muted} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {s.label}
          </T>
        </View>
      ))}
    </View>
  );
}
export const recordOf = (x: TeamCard, t: (k: TKey) => string) => [
  { label: t('highlights.played'), value: String(x.played) },
  { label: t('highlights.won'), value: String(x.won) },
  { label: t('highlights.lost'), value: String(x.lost) },
  ...(x.drawn ? [{ label: t('highlights.drawn'), value: String(x.drawn) }] : []),
];
/** A tappable line in a white card: a player, a tournament, an award. */
export function LinkRow({ left, title, sub, onPress, first }: { left?: ReactNode; title: string; sub?: string; onPress?: () => void; first?: boolean }) {
  const body = (
    <>
      {left}
      <View style={styles.flex}>
        <T size={14.5} w={800} color={ch.navy} numberOfLines={2}>
          {title}
        </T>
        {!!sub && (
          <T size={12.5} color={ch.muted} numberOfLines={2} style={styles.mt2}>
            {sub}
          </T>
        )}
      </View>
      {onPress && <Ionicons name="chevron-forward" size={18} color={ch.muted} />}
    </>
  );
  const style = [styles.link, !first && styles.line];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[title, sub].filter(Boolean).join(', ')} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}
export function Box({ children }: { children: ReactNode }) {
  return <View style={[styles.card, styles.box]}>{children}</View>;
}
export function RowIcon({ name }: { name: IconName }) {
  return (
    <View style={styles.rowIcon}>
      <Ionicons name={name} size={18} color={ch.navy} />
    </View>
  );
}

/* ── states ── */
export function LoadingBlock() {
  return (
    <SkeletonGroup style={styles.skeleton}>
      <Skeleton height={220} r={22} />
      <Skeleton height={22} width="45%" r={8} />
      <Skeleton height={170} r={20} />
      <Skeleton height={170} r={20} />
    </SkeletonGroup>
  );
}
export function LoadError({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const { t } = useT();
  return <EmptyState size="screen" kind={offline ? 'offline' : 'error'} title={t(offline ? 'match.offline' : 'highlights.error')} body={t(offline ? 'match.offlineBody' : 'match.errorBody')} actionLabel={t('common.retry')} onAction={onRetry} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flexGrow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.75 },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  clip: { width: '100%', aspectRatio: 1.5, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: ch.navy },
  clipPlay: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  page: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SIDE },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  section: { marginTop: 24 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: ch.navy },
  more: { minHeight: 48, borderRadius: 24, marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: ch.white, borderWidth: 1, borderColor: ch.border },
  btn: { minHeight: 46, borderRadius: 23, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  card: { backgroundColor: ch.white, borderRadius: 22, borderWidth: 1, borderColor: ch.border, overflow: 'hidden', boxShadow: ch.rowShadow },
  box: { paddingHorizontal: 14 },
  cover: { width: '100%', aspectRatio: 16 / 9, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  coverShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,14,32,0.18)' },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  playBig: { width: 60, height: 60, borderRadius: 30 },
  playIcon: { marginLeft: 3 },
  coverTag: { position: 'absolute', left: 12, top: 12 },
  tag: { alignSelf: 'flex-start', minHeight: 26, borderRadius: 13, paddingHorizontal: 11, justifyContent: 'center', backgroundColor: ch.lime },
  length: { position: 'absolute', right: 8, bottom: 8, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: 'rgba(8,14,32,0.82)' },
  livePill: { minHeight: 30, borderRadius: 15, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(8,14,32,0.78)' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: lv.lime },
  cardText: { paddingHorizontal: 14, paddingTop: 12 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6, paddingBottom: 4 },
  shareBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  vRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  vThumb: { width: 128, aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden', backgroundColor: ch.navyRaised },
  avatar: { backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 13 },
  tile: { flexGrow: 1, flexBasis: 70, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 9, backgroundColor: ch.page },
  tileDark: { backgroundColor: lv.soon },
  num: { fontFamily: fontFamily.bodyHeavyItalic },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  rowIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: ch.navyTint, alignItems: 'center', justifyContent: 'center' },
  skeleton: { gap: 14, marginTop: 18 },
});

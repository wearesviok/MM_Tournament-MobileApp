import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { PHOTO_POSITION } from '@/components/live/LiveMatchCard';
import type { VideoSource } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { ch, lv } from '@/theme';
import { control } from './ClipPlayer';
import { startingAt } from './model';
import { goBack } from './parts';

/** False while another page is in front, so no video runs behind it. */
export function useFocused() {
  const [on, setOn] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setOn(true);
      return () => setOn(false);
    }, []),
  );
  return on;
}

export function Photo({ cover }: { cover: ImageSourcePropType }) {
  return <Image source={cover as number} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} accessible={false} />;
}

/** The moving picture only, filling its box and repeating; the photo stands in until it starts or if it can't play. */
export function Stream({ source, cover, play, muted, failed, at = 0, onTime }: { source: VideoSource; cover: ImageSourcePropType; play: boolean; muted: boolean; failed: string; at?: number; onTime?: (sec: number, total: number) => void }) {
  const [started, setStarted] = useState(false);
  const sought = useRef(false);
  const player = useVideoPlayer(source, (p) => {
    p.muted = true;
    p.loop = true;
    p.timeUpdateEventInterval = 0.5;
  });
  useEffect(() => control.mute(player, muted), [player, muted]);
  useEffect(() => {
    if (play) player.play();
    else control.stop(player);
  }, [player, play]);
  useEventListener(player, 'timeUpdate', (e) => {
    // Before the jump to `at` the time is still 0 and must not be reported.
    if (started && (sought.current || !at)) onTime?.(e.currentTime, player.duration);
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const first = () => {
    setStarted(true);
    if (at && !sought.current) control.seek(player, at);
    sought.current = true;
  };
  return (
    <>
      <VideoView player={player} style={styles.video} contentFit="cover" nativeControls={false} playsInline surfaceType="textureView" onFirstFrameRender={first} />
      {(!started || status === 'error') && <Photo cover={cover} />}
      {status === 'error' && (
        <View style={styles.failed}>
          <T size={14} w={700} color={ch.white} align="center">
            {failed}
          </T>
        </View>
      )}
    </>
  );
}

/** Darkens the top a little and the bottom a lot, so text stays readable over any video. */
export function Shade() {
  const id = `lr${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lv.overlay} stopOpacity={0.45} />
            <Stop offset="0.22" stopColor={lv.overlay} stopOpacity={0} />
            <Stop offset="0.45" stopColor={lv.overlay} stopOpacity={0.05} />
            <Stop offset="0.74" stopColor={lv.overlay} stopOpacity={0.9} />
            <Stop offset="1" stopColor={lv.overlay} stopOpacity={0.97} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];
export function Round({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.round, pressed && styles.pressed]}>
      <Ionicons name={icon} size={21} color={ch.white} />
    </Pressable>
  );
}
export function Mute({ muted, onPress }: { muted: boolean; onPress: () => void }) {
  const { t } = useT();
  return <Round icon={muted ? 'volume-mute' : 'volume-high'} label={t(muted ? 'highlights.unmute' : 'highlights.mute')} onPress={onPress} />;
}

/** Close on the left, `center` in the middle and sound on the right, over the video. */
export function TopBar({ center, muted, onMute }: { center?: ReactNode; muted?: boolean; onMute?: () => void }) {
  const { t } = useT();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.topBar, { top: top + 12 }]} pointerEvents="box-none">
      <Round icon="close" label={t('common.close')} onPress={goBack} />
      {center}
      {onMute ? <Mute muted={!!muted} onPress={onMute} /> : <View style={styles.roundSpace} />}
    </View>
  );
}
export function RailButton({ icon, text, label, selected, onPress }: { icon: IconName; text: string; label?: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label ?? text} accessibilityState={selected === undefined ? undefined : { selected }} style={({ pressed }) => [styles.rail1, pressed && styles.pressed]}>
      <View style={styles.round}>
        <Ionicons name={icon} size={21} color={selected ? ch.lime : ch.white} />
      </View>
      <T size={12} w={700} color={ch.white} maxFontSizeMultiplier={1.1}>
        {text}
      </T>
    </Pressable>
  );
}
/** The whole picture pauses and plays; the lime button shows while paused. */
export function TapToPause({ paused, onPress }: { paused: boolean; onPress: () => void }) {
  const { t } = useT();
  return (
    <Pressable onPress={onPress} style={[StyleSheet.absoluteFill, styles.center]} accessibilityRole="button" accessibilityLabel={t(paused ? 'highlights.play' : 'highlights.pause')}>
      {paused && (
        <View style={styles.big}>
          <Ionicons name="play" size={32} color={ch.navy} style={styles.playIcon} />
        </View>
      )}
    </Pressable>
  );
}

/** One full-screen page: picture, buttons on the right, text at the bottom and the way to the next one. */
export function ReelPage({ height, picture, paused, onToggle, rail, children, nextLabel, onNext, barSpace }: { height: number; picture: ReactNode; paused: boolean; onToggle: () => void; rail: ReactNode; children: ReactNode; nextLabel?: string; onNext?: () => void; /** Room for a bar the screen puts at the bottom: the buttons then stand beside the text, and there is no line for the next one. */ barSpace?: number }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.full, { height }]}>
      {picture}
      <Shade />
      <TapToPause paused={paused} onPress={onToggle} />
      {barSpace ? (
        <View style={[styles.fullBottom, styles.beside, { paddingBottom: bottom + barSpace + 12 }]} pointerEvents="box-none">
          <View style={styles.flex} pointerEvents="box-none">
            {children}
          </View>
          <View style={styles.railBeside} pointerEvents="box-none">
            {rail}
          </View>
        </View>
      ) : (
      <View style={[styles.fullBottom, { paddingBottom: bottom + 14 }]} pointerEvents="box-none">
        <View style={styles.rail} pointerEvents="box-none">
          {rail}
        </View>
        {children}
        {onNext ? (
          <Pressable onPress={onNext} accessibilityRole="button" style={styles.next}>
            <Ionicons name="chevron-up" size={17} color={lv.text85} />
            <T size={13} w={600} color={lv.text85}>
              {nextLabel}
            </T>
          </Pressable>
        ) : (
          <View style={styles.next} />
        )}
      </View>
      )}
    </View>
  );
}

export type FeedPage<X> = { item: X; height: number; front: boolean; onNext?: () => void };
/** How far a locked feed moves before it asks: a clear swipe, not a shaky tap. */
const LOCK_AT = 30;
/**
 * One item per screen; swipe up for the next. Starts with `first`.
 * With `onLocked` it stays on the first item: the start of a swipe (or the next button) calls it, with what to run once unlocked.
 */
export function Feed<X extends { id: string }>({ list, first, onFront, onLocked, page }: { list: X[]; first: string; onFront: (id: string) => void; onLocked?: (next: () => void) => void; page: (p: FeedPage<X>) => ReactNode }) {
  // The order is fixed while swiping.
  const [items] = useState(() => startingAt(list, first));
  const [h, setH] = useState(0);
  const [at, setAt] = useState(0);
  const feed = useRef<FlatList<X>>(null);
  const width = useRef(0);
  const measure = (w: number, next: number) => {
    // Android makes the page shorter while the keyboard is open; the videos must keep their size and place.
    if (Platform.OS === 'android' && width.current === w && next < h) return;
    width.current = w;
    setH(next);
  };
  const toPage = (i: number) => feed.current?.scrollToOffset({ offset: h * i, animated: true });
  // Scrolling is off for a moment after a locked swipe, which ends the swipe and lets the page slide back.
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    const id = setTimeout(() => {
      feed.current?.scrollToOffset({ offset: 0, animated: false });
      setHeld(false);
    }, 500);
    return () => clearTimeout(id);
  }, [held]);
  const go = (y: number) => {
    if (onLocked && at === 0) {
      if (held || y < LOCK_AT) return;
      setHeld(true);
      toPage(0);
      onLocked(() => toPage(1));
      return;
    }
    const i = Math.max(0, Math.min(items.length - 1, Math.round(y / h)));
    if (i === at) return;
    setAt(i);
    onFront(items[i]!.id);
  };
  return (
    <View style={styles.flex} onLayout={(e) => measure(e.nativeEvent.layout.width, Math.round(e.nativeEvent.layout.height))}>
      {h > 0 && (
        <FlatList
          ref={feed}
          data={items}
          keyExtractor={(x) => x.id}
          pagingEnabled
          scrollEnabled={!held}
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: h, offset: h * i, index: i })}
          initialNumToRender={2}
          windowSize={3}
          scrollEventThrottle={50}
          onScroll={(e) => go(e.nativeEvent.contentOffset.y)}
          renderItem={({ item, index }) => <>{page({ item, height: h, front: index === at, onNext: index < items.length - 1 ? () => (onLocked ? onLocked(() => toPage(index + 1)) : toPage(index + 1)) : undefined })}</>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  // Size in full: on the web a video ignores left/right and keeps its own size.
  video: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  failed: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: 'rgba(8,14,32,0.6)' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(8,14,32,0.6)', alignItems: 'center', justifyContent: 'center' },
  roundSpace: { width: 44 },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  full: { width: '100%', overflow: 'hidden', backgroundColor: ch.navy },
  fullBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, width: '100%', maxWidth: 600, marginHorizontal: 'auto', paddingHorizontal: 18 },
  rail: { alignSelf: 'flex-end', gap: 12, marginBottom: 18 },
  beside: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  railBeside: { gap: 12, alignItems: 'center' },
  rail1: { alignItems: 'center', gap: 4, minWidth: 44 },
  next: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 },
  big: { width: 68, height: 68, borderRadius: 34, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 4 },
});

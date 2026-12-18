import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { PHOTO_POSITION } from '@/components/live/LiveMatchCard';
import type { VideoSource } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { closeMini } from '@/state/miniPlayer';
import { ch, lv } from '@/theme';
import { formatDuration } from '@/utils/format';

/** The player object is changed in place (its own API), so that is kept out of the component. */
export const control = {
  seek: (p: VideoPlayer, sec: number) => {
    p.currentTime = Math.max(0, Math.min(p.duration || 0, sec));
  },
  mute: (p: VideoPlayer, on: boolean) => {
    p.muted = on;
  },
  /** The player may already be gone when the page closes. */
  stop: (p: VideoPlayer) => {
    try {
      p.pause();
    } catch {}
  },
};

/** Shown in place of a video that is missing or can't be played. */
export function NoVideo({ cover, text }: { cover: ImageSourcePropType; text: string }) {
  return (
    <View style={styles.frame}>
      <Image source={cover as number} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} />
      <View style={styles.dim} />
      <Ionicons name="videocam-off-outline" size={30} color={ch.white} />
      <T size={15} w={700} color={ch.white} align="center" style={styles.mt8}>
        {text}
      </T>
    </View>
  );
}

/**
 * Video with the app's own controls. It starts without sound (never sound nobody asked for), waits for a tap under
 * Reduce Motion, and pauses when another page opens. Full screen uses the phone's own player.
 */
export function ClipPlayer({ source, cover, title, failed }: { source: VideoSource; cover: ImageSourcePropType; title: string; failed: string }) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const view = useRef<VideoView>(null);
  const [ended, setEnded] = useState(false);
  const [started, setStarted] = useState(false);
  const [width, setWidth] = useState(0);
  const player = useVideoPlayer(source, (p) => {
    p.muted = true;
    p.timeUpdateEventInterval = 0.25;
  });
  useEffect(closeMini, []);
  // After the view is on screen: on the web nothing plays before that.
  useEffect(() => {
    if (!reduced) player.play();
  }, [player, reduced]);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { muted } = useEvent(player, 'mutedChange', { muted: player.muted });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const time = useEvent(player, 'timeUpdate', { currentTime: 0, bufferedPosition: 0, currentLiveTimestamp: null, currentOffsetFromLive: null });
  useEventListener(player, 'playToEnd', () => setEnded(true));
  useEventListener(player, 'playingChange', (e) => {
    if (!e.isPlaying) return;
    setStarted(true);
    setEnded(false);
  });
  useFocusEffect(useCallback(() => () => control.stop(player), [player]));

  if (status === 'error') return <NoVideo cover={cover} text={failed} />;
  const total = player.duration || 0;
  const at = ended ? total : Math.min(time?.currentTime ?? 0, total);
  const pct = total ? (at / total) * 100 : 0;
  const toggle = () => {
    if (isPlaying) player.pause();
    else if (ended) player.replay();
    else player.play();
  };
  const seekTo = (x: number) => {
    if (!width || !total) return;
    setEnded(false);
    control.seek(player, (x / width) * total);
  };
  const main = isPlaying ? 'pause' : ended ? 'replay' : 'play';
  const icon = { pause: 'pause', replay: 'refresh', play: 'play' } as const;
  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
        <VideoView ref={view} player={player} style={styles.video} contentFit="contain" nativeControls={false} playsInline accessibilityLabel={title} />
        {!started && <Image source={cover as number} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} />}
        <Pressable onPress={toggle} style={[StyleSheet.absoluteFill, styles.center]} accessibilityRole="button" accessibilityLabel={`${t(`highlights.${main}`)}, ${title}`}>
          {status === 'loading' && !started ? (
            <ActivityIndicator color={ch.lime} size="large" />
          ) : (
            !isPlaying && (
              <View style={styles.big}>
                <Ionicons name={icon[main]} size={32} color={ch.navy} style={main === 'play' && styles.playIcon} />
              </View>
            )
          )}
        </Pressable>
      </View>
      <View style={styles.bar}>
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={t(`highlights.${main}`)} style={styles.btn}>
          <Ionicons name={icon[main]} size={22} color={ch.white} />
        </Pressable>
        <T size={12.5} w={700} color={ch.white} style={styles.time} maxFontSizeMultiplier={1.1}>
          {formatDuration(Math.floor(at))}
        </T>
        <View
          style={styles.track}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => seekTo(e.nativeEvent.locationX)}
          onResponderMove={(e) => seekTo(Math.max(0, Math.min(width, e.nativeEvent.locationX)))}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('highlights.progress')}
          accessibilityValue={{ min: 0, max: Math.round(total), now: Math.round(at), text: `${formatDuration(Math.floor(at))} / ${formatDuration(Math.round(total))}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => player.seekBy(e.nativeEvent.actionName === 'increment' ? 5 : -5)}
        >
          <View style={styles.line} pointerEvents="none">
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
          <View style={[styles.knob, { left: `${pct}%` }]} pointerEvents="none" />
        </View>
        <T size={12.5} w={700} color={lv.text75} style={styles.time} maxFontSizeMultiplier={1.1}>
          {formatDuration(Math.round(total))}
        </T>
        <Pressable onPress={() => control.mute(player, !muted)} accessibilityRole="button" accessibilityLabel={t(muted ? 'highlights.unmute' : 'highlights.mute')} style={styles.btn}>
          <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={21} color={ch.white} />
        </Pressable>
        <Pressable onPress={() => view.current?.enterFullscreen().catch(() => {})} accessibilityRole="button" accessibilityLabel={t('highlights.fullScreen')} style={styles.btn}>
          <Ionicons name="expand" size={20} color={ch.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mt8: { marginTop: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  wrap: { width: '100%' },
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: lv.overlay, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  // Size in full: on the web a video ignores left/right and keeps its own size.
  video: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,14,32,0.65)' },
  big: { width: 68, height: 68, borderRadius: 34, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 4 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 6 },
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  time: { minWidth: 32, textAlign: 'center' },
  track: { flex: 1, height: 44, justifyContent: 'center', marginHorizontal: 8 },
  line: { height: 5, borderRadius: 3, backgroundColor: lv.track, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3, backgroundColor: ch.lime },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7, backgroundColor: ch.lime },
});

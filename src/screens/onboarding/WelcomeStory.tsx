import { useEventListener } from 'expo';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { ob } from '@/theme';
import { T } from './kit';
import { isShortScreen, sceneAt, sceneOf, STORY, tapTarget } from './storyModel';

const TALL = require('../../../assets/video/onboarding/story-tall.mp4');
const SHORT = require('../../../assets/video/onboarding/story-short.mp4');
const TICK = 0.1;
/** Never keep anyone waiting on a video: after this long without a picture, go on to Welcome. */
const GIVE_UP_MS = 4000;

/** The player is changed in place (its own API), so that is kept out of the component. */
const seek = (p: VideoPlayer, sec: number) => {
  p.currentTime = sec;
};

function Bar({ index, time, color }: { index: number; time: SharedValue<number>; color: string }) {
  const { start, end } = sceneOf(index);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, (time.value - start) / (end - start))) * 100}%` }));
  return (
    <View style={styles.bar}>
      <View style={[StyleSheet.absoluteFill, styles.track, { backgroundColor: color }]} />
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
    </View>
  );
}

/**
 * The onboarding story: plays like an Instagram story. Tap right / left for the next / last sport, hold to pause,
 * Skip to leave. It has no sound. `onDone` is called once, with the screen filled lime by the ball.
 */
export function WelcomeStory({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [source] = useState(() => (isShortScreen(width, height) ? SHORT : TALL));
  const [scene, setScene] = useState(0);
  const time = useSharedValue(0);
  const flood = useSharedValue(0);
  const started = useRef(false);
  const leaving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const player = useVideoPlayer(source, (p) => {
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers'; // the user's music keeps playing
    p.timeUpdateEventInterval = TICK;
  });

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    flood.set(withTiming(1, { duration: 140 }));
    timer.current = setTimeout(onDone, 170);
  }, [flood, onDone]);

  useEffect(() => {
    player.play();
    const giveUp = setTimeout(() => {
      if (!started.current) leave();
    }, GIVE_UP_MS);
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active' && !leaving.current) player.play();
    });
    return () => {
      clearTimeout(giveUp);
      if (timer.current) clearTimeout(timer.current);
      app.remove();
    };
  }, [player, leave]);

  useEventListener(player, 'playToEnd', leave);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') leave();
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (currentTime > 0) started.current = true;
    setScene(sceneAt(currentTime));
    time.set(player.playing ? withTiming(currentTime + TICK, { duration: TICK * 1000, easing: Easing.linear }) : currentTime);
  });

  const go = (dir: 1 | -1) => {
    const to = tapTarget(scene, dir);
    if (to === 'end') return leave();
    seek(player, sceneOf(to).jump);
    time.set(sceneOf(to).jump);
    setScene(to);
  };
  const zone = (dir: 1 | -1, label: string) => (
    <Pressable
      style={dir === 1 ? styles.next : styles.prev}
      accessibilityRole="button"
      accessibilityLabel={label}
      delayLongPress={240}
      onLongPress={() => {}} // a hold only pauses: it must not count as a tap
      onPressIn={() => player.pause()}
      onPressOut={() => {
        if (!leaving.current) player.play();
      }}
      onPress={() => go(dir)}
    />
  );

  const floodStyle = useAnimatedStyle(() => ({ opacity: flood.value }));
  const { dark, title } = sceneOf(scene);
  const color = dark ? ob.white : ob.blue;
  return (
    <View style={styles.root}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <VideoView player={player} style={styles.video} contentFit="cover" nativeControls={false} playsInline allowsVideoFrameAnalysis={false} accessible={false} />
      <View style={styles.zones}>
        {zone(-1, 'Previous')}
        {zone(1, `${title}. Next`)}
      </View>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.bars} pointerEvents="none">
          {STORY.map((s, i) => (
            <Bar key={s.key} index={i} time={time} color={color} />
          ))}
        </View>
        <View style={styles.row} pointerEvents="box-none">
          <View pointerEvents="none">
            <Logo width={76} color={color} />
          </View>
          <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Skip" style={styles.skip}>
            <T size={15} w={800} color={color} maxFontSizeMultiplier={1.1}>
              Skip
            </T>
          </Pressable>
        </View>
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.flood, floodStyle]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue, overflow: 'hidden' },
  // Size in full: on the web a video ignores left/right and keeps its own size.
  video: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  zones: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  prev: { flex: 1 },
  next: { flex: 2 },
  top: { paddingHorizontal: 16 },
  bars: { flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  track: { opacity: 0.32 },
  fill: { height: 3, borderRadius: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  skip: { minHeight: 44, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' },
  flood: { backgroundColor: ob.lime },
});

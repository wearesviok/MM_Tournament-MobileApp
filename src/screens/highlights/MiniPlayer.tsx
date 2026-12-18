import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeInDown, FadeInRight, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useKeyboardOpen, useDockTop } from '@/components/ui/TabBar';
import { useScrollUnder } from '@/components/ui/useScrollUnder';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { MINI_HEIGHT, miniAllowed, openReel, trackMini, tuckMini, useMini, useMiniTucked, type MiniClip } from '@/state/miniPlayer';
import { ch, lv } from '@/theme';
import { Mute, Photo, Round, Shade, Stream } from './reelParts';

const WIDTH = 132;
const EDGE = 16;
/** Far enough right that the shadow is gone too. */
const OUT = WIDTH + EDGE + 40;

function Mini({ clip }: { clip: MiniClip }) {
  const { t } = useT();
  const bottom = useDockTop();
  const typing = useKeyboardOpen();
  const path = usePathname();
  const shown = miniAllowed(path) && !typing;
  const tucked = useMiniTucked();
  const under = useScrollUnder();
  const [muted, setMuted] = useState(true);
  const [pct, setPct] = useState(0);

  const x = useSharedValue(0);
  useEffect(() => x.set(withTiming(tucked ? OUT : 0, { duration: 220 })), [tucked, x]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  // On the web a mouse let go after a drag also counts as a press; that must not open full screen.
  const dragging = useSharedValue(0);
  // Measured from where the finger went down: translationX only counts from when the swipe was recognised, which loses most of a quick flick.
  const from = useSharedValue(0);
  const toSide = Gesture.Pan()
    .activeOffsetX(12)
    .failOffsetY([-16, 16])
    .onBegin((e) => from.set(e.absoluteX))
    .onStart(() => dragging.set(1))
    .onUpdate((e) => x.set(Math.max(0, e.absoluteX - from.get())))
    .onFinalize((e, done) => {
      const go = done && (e.absoluteX - from.get() > 40 || e.velocityX > 500);
      x.set(withTiming(go ? OUT : 0, { duration: 180 }));
      // Cleared a moment later, after that press has come and gone.
      dragging.set(withDelay(300, withTiming(0, { duration: 0 })));
      if (go) scheduleOnRN(tuckMini, true);
    });
  const back = Gesture.Pan()
    .activeOffsetX(-10)
    .onStart(() => scheduleOnRN(tuckMini, false));

  return (
    // Hidden and paused, not removed, so it carries on when the person comes back to a page that shows it.
    <View pointerEvents="box-none" style={[styles.layer, !shown && styles.hidden]}>
      <GestureDetector gesture={toSide}>
        <Animated.View style={[styles.spot, { bottom: bottom + 8 }, slide]} pointerEvents={tucked ? 'none' : 'auto'} aria-hidden={tucked} accessibilityElementsHidden={tucked} importantForAccessibility={tucked ? 'no-hide-descendants' : 'auto'}>
          <Animated.View entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)} style={styles.shadow}>
            <View ref={under} style={styles.box}>
              <Stream
                source={clip.source}
                cover={clip.cover}
                play={shown && !tucked}
                muted={muted}
                failed={t('highlights.unavailable')}
                at={clip.at}
                onTime={(sec, total) => {
                  trackMini(sec);
                  setPct(total ? Math.min(100, (sec / total) * 100) : 0);
                }}
              />
              <Shade />
              <Pressable
                onPress={() => {
                  if (!dragging.get()) openReel(clip.id);
                }}
                disabled={tucked}
                style={StyleSheet.absoluteFill}
                accessibilityRole="button"
                accessibilityLabel={`${t('highlights.fullScreen')}, ${clip.title}`}
              />
              <View style={styles.top} pointerEvents="box-none">
                <Mute muted={muted} onPress={() => setMuted(!muted)} />
                <Round icon="close" label={t('highlights.tuckSmall')} onPress={() => tuckMini(true)} />
              </View>
              <View style={styles.title} pointerEvents="none" aria-hidden>
                <T size={12} lh={15} w={700} color={ch.white} numberOfLines={2} maxFontSizeMultiplier={1.1}>
                  {clip.title}
                </T>
              </View>
              <View style={[styles.line, { width: `${pct}%` }]} pointerEvents="none" />
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      {/* The arrow waits on the Highlights page only, wherever the small video was put away. */}
      {tucked && path === '/highlights' && (
        <GestureDetector gesture={back}>
          <Animated.View entering={FadeInRight.duration(200).reduceMotion(ReduceMotion.System)} style={[styles.tab, { bottom }]}>
            <Pressable onPress={() => tuckMini(false)} hitSlop={{ left: 10, top: 6, bottom: 6 }} accessibilityRole="button" accessibilityLabel={`${t('highlights.untuckSmall')}, ${clip.title}`} style={styles.tabIn}>
              <Photo cover={clip.cover} />
              <View style={styles.tabShade} />
              <Ionicons name="chevron-back" size={26} color={lv.lime} />
              <View style={[styles.line, { width: `${pct}%` }]} />
            </Pressable>
          </Animated.View>
        </GestureDetector>
      )}
    </View>
  );
}

/** The closed highlight, small in the bottom right corner above the dock. Tap for full screen; × or a swipe right puts it away as an arrow tab at the side of the Highlights page. */
export function MiniPlayer() {
  const clip = useMini();
  return clip ? <Mini key={clip.id} clip={clip} /> : null;
}

const styles = StyleSheet.create({
  // The whole page, so what slides out to the right is cut off there and doesn't widen the page on the web.
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  spot: { position: 'absolute', right: EDGE },
  hidden: { display: 'none' },
  shadow: { borderRadius: 20, boxShadow: '0px 10px 26px rgba(11,22,51,0.4)' },
  box: { width: WIDTH, height: MINI_HEIGHT, borderRadius: 20, borderWidth: 2, borderColor: ch.white, overflow: 'hidden', backgroundColor: ch.navy },
  top: { position: 'absolute', left: 2, right: 2, top: 2, flexDirection: 'row', justifyContent: 'space-between' },
  title: { position: 'absolute', left: 10, right: 8, bottom: 11 },
  line: { position: 'absolute', left: 0, bottom: 0, height: 3, backgroundColor: lv.lime },
  tab: { position: 'absolute', right: 0, borderTopLeftRadius: 20, borderBottomLeftRadius: 20, boxShadow: '0px 10px 26px rgba(11,22,51,0.4)' },
  tabIn: { width: 40, height: 66, borderTopLeftRadius: 20, borderBottomLeftRadius: 20, borderWidth: 2, borderRightWidth: 0, borderColor: ch.white, overflow: 'hidden', backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  tabShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,14,32,0.62)' },
});

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View, type GestureResponderEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { PageDots } from '@/components/ui/PageDots';
import { PromoCard } from '@/components/ui/PromoCard';
import type { HomePromo, Match } from '@/data';
import { LiveCardSkeleton, LiveMatchCard } from './LiveMatchCard';

export type LiveSlide = { k: 'live'; m: Match } | { k: 'promo'; p: HomePromo };

/** 20 pt screen padding each side; 8 pt gap so ~12 pt of the next card peeks on the right. */
const SIDE = 20;
const GAP = 8;
const AUTO_MS = 6000;
/** The carousel's own scroll events are ignored for this long after it moves itself. */
const AUTO_SETTLE_MS = 800;
/** A loop moves on by itself this long after the user's last swipe. */
const RESUME_MS = 4000;

export const liveCardWidth = (screenW: number) => screenW - SIDE * 2;

/** Loading state: one skeleton card at the carousel position. */
export function LiveCarouselSkeleton() {
  const { width } = useWindowDimensions();
  return (
    <View style={styles.skel}>
      <LiveCardSkeleton width={liveCardWidth(width)} />
    </View>
  );
}

/**
 * "Live Tournaments" snap carousel: live match cards (closest finish first, ordered
 * by the caller) followed by promo slides, with lime pill page dots underneath.
 * Auto-advances every `autoMs` (6 s unless given) while the screen is focused. A swipe inside stops it
 * (the user is reading a card); a tap inside starts it again. No auto-advance
 * under Reduce Motion. With `loop` it never runs back to the start and a swipe only pauses it. Must sit in a full-width (edge-to-edge) container.
 *
 * Highlights also uses it: `frame` is the container's width where that isn't the screen's, `maxCard` caps the card on
 * wide screens, `onPage` tells which card is in front, `renderLive` draws another live card, `auto={false}` never moves by itself.
 */
export function LiveCarousel({
  slides,
  onOpenMatch,
  onOpenPromo,
  frame,
  maxCard = Infinity,
  auto = true,
  autoMs = AUTO_MS,
  loop,
  onPage,
  renderLive,
}: {
  slides: LiveSlide[];
  onOpenMatch: (id: string) => void;
  onOpenPromo?: (p: HomePromo) => void;
  frame?: number;
  maxCard?: number;
  auto?: boolean;
  /** Time on each card. Keep it above AUTO_SETTLE_MS, or a swipe can't be told from the carousel's own move. */
  autoMs?: number;
  /** Always moves forward, the first card following the last, and goes on by itself after a swipe. */
  loop?: boolean;
  onPage?: (i: number) => void;
  renderLive?: (m: Match, width: number, front: boolean) => ReactElement;
}) {
  const screen = useWindowDimensions().width;
  const width = frame ?? screen;
  const cardW = Math.min(liveCardWidth(width), maxCard);
  // Room after the last card, so that it too can reach the front where several fit side by side.
  const tail = Math.max(SIDE, width - cardW - SIDE);
  const step = cardW + GAP;
  const listRef = useRef<FlatList<LiveSlide>>(null);
  const [page, setPage] = useState(0);
  const [userTookOver, setUserTookOver] = useState(false);
  const lastAutoAt = useRef(0);
  const reduced = useReducedMotion();
  const count = slides.length;
  // A loop shows the cards twice in a row: from the second first card it steps back, unseen, to the same card at the start.
  const loops = loop && auto && !reduced && count > 1;
  const data = loops ? [...slides, ...slides] : slides;
  /** Place in `data`; `page` is the card it shows. */
  const pos = useRef(0);

  useFocusEffect(
    useCallback(() => {
      if (!auto || count < 2 || userTookOver || reduced) return;
      let frameId = 0;
      const id = setInterval(() => {
        lastAutoAt.current = Date.now();
        const back = loops && pos.current >= count;
        if (back) {
          pos.current %= count;
          listRef.current?.scrollToOffset({ offset: pos.current * step, animated: false });
        }
        pos.current = loops ? pos.current + 1 : (pos.current + 1) % count;
        setPage(pos.current % count);
        const move = () => listRef.current?.scrollToOffset({ offset: pos.current * step, animated: true });
        // The unseen step has to be drawn before the move starts.
        if (back) frameId = requestAnimationFrame(move);
        else move();
      }, autoMs);
      return () => {
        clearInterval(id);
        cancelAnimationFrame(frameId);
      };
    }, [auto, autoMs, count, loops, step, reduced, userTookOver]),
  );

  // A loop goes on by itself a little after the last swipe; never while a finger holds the card.
  const holding = useRef(false);
  const resume = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumeLater = () => {
    if (!loops) return;
    if (resume.current) clearTimeout(resume.current);
    resume.current = setTimeout(() => {
      if (!holding.current) setUserTookOver(false);
    }, RESUME_MS);
  };
  useEffect(
    () => () => {
      if (resume.current) clearTimeout(resume.current);
    },
    [],
  );

  // A finger moving > 10 pt sideways is a swipe (stop); a touch without a swipe is a tap (resume).
  const dragged = useRef(false);
  const touchX = useRef(0);
  const onDrag = () => {
    dragged.current = true;
    lastAutoAt.current = 0;
    if (!userTookOver) setUserTookOver(true);
    resumeLater();
  };
  const onTouchStart = (e: GestureResponderEvent) => {
    dragged.current = false;
    touchX.current = e.nativeEvent.pageX;
  };
  const onTouchMove = (e: GestureResponderEvent) => {
    if (!dragged.current && Math.abs(e.nativeEvent.pageX - touchX.current) > 10) onDrag();
  };
  const onTouchEnd = () => {
    if (!dragged.current && userTookOver) setUserTookOver(false);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // The carousel's own move: its card is already set.
    if (Date.now() - lastAutoAt.current <= AUTO_SETTLE_MS) return;
    pos.current = Math.max(0, Math.min(data.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    const p = pos.current % count;
    if (p !== page) setPage(p);
    // Any other scroll is the user swiping.
    onDrag();
  };

  useEffect(() => onPage?.(page), [page, onPage]);

  if (!count) return null;
  return (
    <View>
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(x, i) => `${x.k === 'live' ? x.m.id : x.p.id}${i < count ? '' : ':again'}`}
        // Every card stays drawn, so the unseen step never shows an empty place.
        initialNumToRender={loops ? data.length : undefined}
        extraData={page}
        renderItem={({ item, index }) =>
          item.k === 'promo' ? <PromoCard promo={item.p} width={cardW} onPress={(x) => onOpenPromo?.(x)} /> : renderLive ? renderLive(item.m, cardW, index % count === page) : <LiveMatchCard match={item.m} width={cardW} onPress={onOpenMatch} />
        }
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          holding.current = true;
          onDrag();
        }}
        onScrollEndDrag={() => {
          holding.current = false;
          resumeLater();
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        scrollEventThrottle={32}
        ItemSeparatorComponent={Gap}
        contentContainerStyle={[styles.content, { paddingRight: tail }]}
        accessibilityLabel="Live tournaments"
      />
      <View style={styles.dots}>
        <PageDots
          count={count}
          active={page}
          max={8}
          onSelect={(i) => {
            // Choosing a slide is the user taking over, like a swipe: auto-advance stops.
            setUserTookOver(true);
            resumeLater();
            pos.current = i;
            setPage(i);
            listRef.current?.scrollToOffset({ offset: i * step, animated: !reduced });
          }}
        />
      </View>
    </View>
  );
}

function Gap() {
  return <View style={{ width: GAP }} />;
}

const styles = StyleSheet.create({
  // Vertical room under the cards for their shadow (28 pt ≈ its 8 pt offset + 20 pt blur).
  content: { paddingHorizontal: SIDE, paddingTop: 14, paddingBottom: 28 },
  skel: { paddingHorizontal: SIDE, paddingTop: 14, paddingBottom: 28 },
  // Normal flow right after the list (no negative margin / absolute), so the dots can never ride up onto a card.
  dots: { alignItems: 'center', paddingBottom: 4 },
});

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
 * under Reduce Motion. Must sit in a full-width (edge-to-edge) container.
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

  useFocusEffect(
    useCallback(() => {
      if (!auto || count < 2 || userTookOver || reduced) return;
      const id = setInterval(() => {
        setPage((cur) => {
          const next = (cur + 1) % count;
          lastAutoAt.current = Date.now();
          listRef.current?.scrollToOffset({ offset: next * step, animated: true });
          return next;
        });
      }, autoMs);
      return () => clearInterval(id);
    }, [auto, autoMs, count, step, reduced, userTookOver]),
  );

  // A finger moving > 10 pt sideways is a swipe (stop); a touch without a swipe is a tap (resume).
  const dragged = useRef(false);
  const touchX = useRef(0);
  const onDrag = () => {
    dragged.current = true;
    if (!userTookOver) setUserTookOver(true);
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
    const p = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (p !== page) setPage(p);
    // Any scroll that isn't the carousel's own auto-move is the user swiping.
    if (Date.now() - lastAutoAt.current > AUTO_SETTLE_MS) onDrag();
  };

  useEffect(() => onPage?.(page), [page, onPage]);

  if (!count) return null;
  return (
    <View>
      <FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(x) => (x.k === 'live' ? x.m.id : x.p.id)}
        extraData={page}
        renderItem={({ item, index }) =>
          item.k === 'promo' ? <PromoCard promo={item.p} width={cardW} onPress={(x) => onOpenPromo?.(x)} /> : renderLive ? renderLive(item.m, cardW, index === page) : <LiveMatchCard match={item.m} width={cardW} onPress={onOpenMatch} />
        }
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={onScroll}
        onScrollBeginDrag={onDrag}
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

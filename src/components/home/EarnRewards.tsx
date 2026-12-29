import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { PageDots } from '@/components/ui/PageDots';
import { PressableScale } from '@/components/ui/Pressable';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { REFERRAL_BONUS_POINTS } from '@/config/rewards';
import { useT, type TKey } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { colors } from '@/theme';

const GAP = 12;
/** Screen width from which all three cards fit in one row (no swiping, no dots). */
const DESKTOP = 768;

type Activity = {
  key: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  accent: string;
  title: TKey;
  body: TKey;
  reward: TKey;
  cta: TKey;
  href: Href;
};

/** Each card opens its own route (coming-soon screens until the real flows exist). */
const ACTIVITIES: Activity[] = [
  {
    key: 'refer',
    icon: 'account-plus-outline',
    accent: colors.lime,
    title: 'rewards.referTitle',
    body: 'rewards.referBody',
    reward: 'rewards.referReward',
    cta: 'rewards.referCta',
    href: '/refer',
  },
  {
    key: 'shop',
    icon: 'shopping-outline',
    accent: colors.rewardSky,
    title: 'rewards.shopTitle',
    body: 'rewards.shopBody',
    reward: 'rewards.shopReward',
    cta: 'rewards.shopCta',
    href: '/shop',
  },
  {
    key: 'steps',
    icon: 'shoe-print',
    accent: colors.rewardCoral,
    title: 'rewards.stepsTitle',
    body: 'rewards.stepsBody',
    reward: 'rewards.stepsReward',
    cta: 'rewards.stepsCta',
    href: '/steps',
  },
];

/**
 * "Earn More Rewards" (Home, after Explore sports): three compact navy glass
 * cards (Refer a Friend · Shop Items · Track Your Steps), each with its own
 * accent icon, reward line and lime CTA. Phones: swipe row showing ~2.2
 * cards with dots below (normal flow). Desktop: all three in a row.
 */
export function EarnRewards({ width, pad }: { width: number; pad: number }) {
  const { t } = useT();
  const { requireAuth } = useLoginGate();
  const reduced = useReducedMotion();
  const listRef = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const desktop = width >= DESKTOP;
  const cardW = desktop ? (width - pad * 2 - GAP * 2) / 3 : Math.max(148, Math.floor((width - pad * 2 - GAP) / 2.2));
  const step = cardW + GAP;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(ACTIVITIES.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (p !== page) setPage(p);
  };

  const cards = ACTIVITIES.map((a) => {
    const title = t(a.title);
    const reward = t(a.reward, { n: REFERRAL_BONUS_POINTS });
    return (
      <PressableScale
        key={a.key}
        onPress={() => requireAuth('account', () => router.push(a.href))}
        pressedScale={0.97}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${t(a.body)} ${reward}. ${t(a.cta)}`}
        style={[styles.card, { width: cardW }]}
      >
        <View style={[styles.icon, { borderColor: a.accent }]}>
          <View style={[StyleSheet.absoluteFill, styles.iconTint, { backgroundColor: a.accent }]} />
          <MaterialCommunityIcons name={a.icon} size={22} color={a.accent} />
        </View>
        <Text variant="v2Section" color="onBlue" numberOfLines={1} style={styles.title} maxFontSizeMultiplier={1.1}>
          {title}
        </Text>
        <Text variant="v2Body" color="onBlueSoft" numberOfLines={2} style={styles.body} maxFontSizeMultiplier={1.15}>
          {t(a.body)}
        </Text>
        <View style={styles.rewardSlot}>
          <View style={styles.reward}>
            <MaterialCommunityIcons name="star-four-points" size={12} color={colors.lime} />
            <Text variant="v2SmallBold" color="lime" numberOfLines={2} style={styles.rewardText} maxFontSizeMultiplier={1.1}>
              {reward}
            </Text>
          </View>
        </View>
        <View style={styles.cta}>
          <Text variant="v2BodyBold" color="onLime" numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
            {t(a.cta)}
          </Text>
          <Ionicons name="arrow-forward" size={15} color={colors.onLime} />
        </View>
      </PressableScale>
    );
  });

  return (
    <View>
      <SectionHeader title={t('rewards.title')} />
      {desktop ? (
        <View style={styles.row}>{cards}</View>
      ) : (
        <>
          <ScrollView
            ref={listRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={step}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            onScroll={onScroll}
            scrollEventThrottle={32}
            style={[styles.bleed, { marginHorizontal: -pad }]}
            contentContainerStyle={[styles.content, { paddingHorizontal: pad }]}
          >
            {cards}
          </ScrollView>
          {/* Dots in normal flow under the row: never over a card. */}
          <PageDots
            count={ACTIVITIES.length}
            active={page}
            onSelect={(i) => {
              setPage(i);
              listRef.current?.scrollTo({ x: i * step, animated: !reduced });
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { flexGrow: 0 },
  // Vertical room for the card shadows inside the scroll view.
  content: { gap: GAP, paddingTop: 4, paddingBottom: 18 },
  row: { flexDirection: 'row', gap: GAP, paddingBottom: 4 },
  card: {
    borderRadius: 22,
    padding: 14,
    backgroundColor: colors.blue,
    borderWidth: 1,
    borderColor: colors.rewardGlassBorder,
    boxShadow: `0px 5px 10px ${colors.blueFaint}, inset 0px 1px 0px ${colors.rewardGlassBorder}`,
    overflow: 'hidden',
  },
  icon: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  iconTint: { opacity: 0.14 },
  title: { marginTop: 12, fontSize: 16, lineHeight: 20 },
  body: { marginTop: 4, fontSize: 12.5, lineHeight: 17, minHeight: 34 },
  // Fixed-height slot (room for a 2-line reward) so every card's CTA lines up.
  rewardSlot: { marginTop: 10, height: 40, justifyContent: 'center' },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 8,
    paddingVertical: 4,
    minHeight: 24,
    borderRadius: 12,
    backgroundColor: colors.rewardGlass,
    borderWidth: 1,
    borderColor: colors.rewardGlassBorder,
  },
  rewardText: { flexShrink: 1, fontSize: 11.5, lineHeight: 14 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10, height: 38, borderRadius: 19, backgroundColor: colors.lime },
  ctaText: { fontSize: 14 },
});

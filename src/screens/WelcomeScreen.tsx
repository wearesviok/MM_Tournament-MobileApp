import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT, type TKey } from '@/i18n';
import { useSession } from '@/state/session';
import { colors, gutter, radius, spacing } from '@/theme';
import { LiveScoresArt, PassportArt, PitchBackdrop, TournamentsArt } from './welcome/Illustrations';

const SLIDES: { title: TKey; body: TKey }[] = [
  { title: 'welcome.slide1Title', body: 'welcome.slide1Body' },
  { title: 'welcome.slide2Title', body: 'welcome.slide2Body' },
  { title: 'welcome.slide3Title', body: 'welcome.slide3Body' },
];

/** Screen 1: Welcome / Onboarding. Registration is optional. */
export function WelcomeScreen() {
  const { t } = useT();
  const { finishOnboarding } = useSession();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const pager = useRef<ScrollViewInstance>(null);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index && i >= 0 && i < SLIDES.length) setIndex(i);
  };
  const goTo = (i: number) => pager.current?.scrollTo({ x: i * width, animated: true });

  const continueAsGuest = () => {
    finishOnboarding('guest');
    router.replace('/(tabs)');
  };
  const auth = (path: '/auth/create' | '/auth/sign-in') => router.push({ pathname: path, params: { returnTo: '/(tabs)' } });

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
        <Logo width={132} color={colors.navy} />
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={styles.pager}
        contentContainerStyle={styles.pagerContent}
      >
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            style={[styles.slide, { width }]}
            accessible
            accessibilityLabel={`${t('welcome.slideOf', { n: i + 1, total: SLIDES.length })}. ${t(s.title)}. ${t(s.body)}`}
          >
            <View style={styles.art}>
              <PitchBackdrop />
              {i === 0 && <TournamentsArt />}
              {i === 1 && <LiveScoresArt width={width - gutter * 2} />}
              {i === 2 && <PassportArt />}
            </View>
            <View style={styles.copy}>
              <Text variant="displayM" align="center">
                {t(s.title)}
              </Text>
              <Text variant="body" color="textSecondary" align="center" style={styles.body}>
                {t(s.body)}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <PressableScale
            key={s.title}
            onPress={() => goTo(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: i === index }}
            accessibilityLabel={t('welcome.slideOf', { n: i + 1, total: SLIDES.length })}
            style={styles.dotHit}
          >
            <View style={[styles.dot, i === index && styles.dotOn]} />
          </PressableScale>
        ))}
      </View>

      <View style={[styles.actions, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button label={t('welcome.createAccount')} onPress={() => auth('/auth/create')} fullWidth />
        <Button label={t('welcome.signIn')} onPress={() => auth('/auth/sign-in')} variant="secondary" fullWidth />
        <Button label={t('welcome.continueGuest')} onPress={continueAsGuest} variant="ghost" style={styles.center} />
        <Text variant="caption" color="textMuted" align="center">
          {t('welcome.optional')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, height: 48 },
  pager: { flex: 1 },
  pagerContent: { flexGrow: 1 },
  slide: { flex: 1, paddingHorizontal: gutter, paddingTop: spacing.md },
  art: {
    flex: 1,
    minHeight: 220,
    borderRadius: radius.xxl,
    backgroundColor: colors.navy,
    overflow: 'hidden',
  },
  copy: { paddingTop: spacing.xxl, paddingHorizontal: spacing.sm, gap: spacing.sm, minHeight: 128 },
  body: { alignSelf: 'center', maxWidth: 360 },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dotHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 24, backgroundColor: colors.navy },
  actions: { paddingHorizontal: gutter, paddingTop: spacing.sm, gap: spacing.sm },
  center: { alignSelf: 'center' },
});

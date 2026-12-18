import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Header } from '@/components/ui/Header';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useSession } from '@/state/session';
import { profileLinks } from './profileLinks';
import { colors, gutter, radius, spacing } from '@/theme';
import { PassportArt, PitchBackdrop } from './welcome/Illustrations';

/** Passport tab. Guests see the "Build your Sports Passport" prompt. */
export function PassportScreen() {
  const { t, dict } = useT();
  const { isGuest } = useSession();
  const pathname = usePathname();
  const tabSpace = useTabBarSpace();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Header title={t('tabs.passport')} />
      {isGuest ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabSpace }]}>
          <View style={styles.art}>
            <PitchBackdrop />
            <PassportArt />
          </View>
          <Text variant="displayM">{t('passportGuest.title')}</Text>
          <Text variant="body" color="textSecondary">
            {t('passportGuest.body')}
          </Text>
          <View style={styles.points}>
            {dict.passportGuest.points.map((p) => (
              <View key={p} style={styles.point}>
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                <Text variant="body" style={styles.flex}>
                  {p}
                </Text>
              </View>
            ))}
          </View>
          <Button label={t('auth.createAccount')} fullWidth onPress={() => router.push({ pathname: '/onboarding/phone', params: { returnTo: pathname } })} />
          <Button label={t('auth.signIn')} variant="secondary" fullWidth onPress={() => router.push({ pathname: '/onboarding/phone', params: { returnTo: pathname } })} />
        </ScrollView>
      ) : (
        <View style={[styles.flex, { paddingBottom: tabSpace }]}>
          <EmptyState size="screen" icon="id-card-outline" title={t('placeholder.comingSoon')} body={t('placeholder.body')} />
          {/* Profile and settings live inside Passport (no Profile tab). */}
          <View style={styles.actions}>
            {profileLinks(isGuest, t).map((l) => (
              <Button key={l.key} label={l.label} variant="secondary" icon={l.icon} onPress={() => router.push(l.href)} />
            ))}
            <Button label={t('passportGuest.profileSettings')} variant="secondary" icon="settings-outline" onPress={() => router.push('/profile')} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: gutter, gap: spacing.md, paddingBottom: spacing.huge },
  art: { height: 260, borderRadius: radius.xxl, backgroundColor: colors.navy, overflow: 'hidden', marginBottom: spacing.sm },
  points: { gap: spacing.sm, marginVertical: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
  actions: { alignSelf: 'center', gap: spacing.sm, alignItems: 'stretch' },
});

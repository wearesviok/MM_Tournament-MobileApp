import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Header } from '@/components/ui/Header';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { PREVIEW_SCENARIOS, previewScenario, usePreviewScenario } from '@/data/previewScenario';
import { useT } from '@/i18n';
import { useSession } from '@/state/session';
import { BadgesCard } from './challenges/BadgesCard';
import { profileLinks } from './profileLinks';
import { colors, gutter, spacing, touch } from '@/theme';

/** Profile tab. Guest: guest info + Sign In / Create Account. (Registered profile = screen 8.) */
export function ProfileScreen() {
  const { t, dict } = useT();
  const { isGuest, user, resetOnboarding } = useSession();
  // Signing out returns to the splash + onboarding, as on a fresh install.
  const signOut = () => {
    resetOnboarding();
    router.dismissAll();
    router.replace('/');
  };
  const scenario = usePreviewScenario();
  const pathname = usePathname();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Header
        leading={
          <View style={styles.headRow}>
            <PressableScale
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/passport'))}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={styles.back}
            >
              <Ionicons name="chevron-back" size={24} color={colors.onNavy} />
            </PressableScale>
            <Text variant="h2" color="onNavy" accessibilityRole="header">
              {t('tabs.profile')}
            </Text>
          </View>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {isGuest ? (
          <>
            <View style={styles.guestHead}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={32} color={colors.textMuted} />
              </View>
              <View style={styles.flex}>
                <Text variant="h1">{t('common.guest')}</Text>
                <Text variant="bodyS" color="textSecondary">
                  {t('profileGuest.body')}
                </Text>
              </View>
            </View>
            <Button label={t('auth.createAccount')} fullWidth onPress={() => router.push({ pathname: '/auth/create', params: { returnTo: pathname } })} />
            <Button label={t('auth.signIn')} variant="secondary" fullWidth onPress={() => router.push({ pathname: '/auth/sign-in', params: { returnTo: pathname } })} />

            <Card style={styles.card}>
              <Text variant="overline" color="textSecondary">
                {t('profileGuest.can')}
              </Text>
              {dict.profileGuest.canList.map((x) => (
                <Row key={x} icon="checkmark-circle" color={colors.success} text={x} />
              ))}
              <View style={styles.divider} />
              <Text variant="overline" color="textSecondary">
                {t('profileGuest.cannot')}
              </Text>
              {dict.profileGuest.cannotList.map((x) => (
                <Row key={x} icon="lock-closed" color={colors.navy} text={x} />
              ))}
            </Card>
          </>
        ) : (
          <Card style={styles.card}>
            <Text variant="h2">{user?.name}</Text>
            <Text variant="bodyS" color="textSecondary">
              {user?.id} · {t('placeholder.comingSoon')}
            </Text>
            {/* Signed-in only: profileLinks() returns nothing for guests. */}
            {profileLinks(isGuest, t).map((l) => (
              <Button key={l.key} label={l.label} variant="secondary" icon={l.icon} onPress={() => router.push(l.href)} />
            ))}
            <Button label="Sign out" variant="secondary" onPress={signOut} />
          </Card>
        )}
        {!isGuest && user && <BadgesCard user={user} />}

        <Card style={styles.card}>
          <Text variant="overline" color="textSecondary">
            {t('profileGuest.previewStates')}
          </Text>
          <View style={styles.chips}>
            {PREVIEW_SCENARIOS.map((s) => (
              <Chip key={s} label={s} selected={scenario === s} onPress={() => previewScenario.set(s)} />
            ))}
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}

function Row({ icon, color, text }: { icon: 'checkmark-circle' | 'lock-closed'; color: string; text: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={color} />
      <Text variant="body" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', marginLeft: -12 },
  content: { padding: gutter, gap: spacing.md, paddingBottom: spacing.huge },
  guestHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.sm },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  card: { padding: spacing.lg, gap: spacing.sm, marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

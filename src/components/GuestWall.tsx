import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors, gutter, spacing } from '@/theme';

/** Shows the page to signed-in players; a guest who gets here (a shared link, for example) sees the sign-up page in its place. */
export function GuestWall({ open, children }: { open: boolean; children: ReactElement }) {
  const { isGuest, hydrated } = useSession();
  if (open || (hydrated && !isGuest)) return children;
  return hydrated ? <SignUpPage /> : <View style={styles.root} />;
}

function SignUpPage() {
  const { t } = useT();
  const { requireAuth } = useLoginGate();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: top + spacing.sm }]}>
      <StatusBar style="dark" />
      <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
        <Ionicons name="chevron-back" size={24} color={colors.navy} />
      </PressableScale>
      <View style={styles.body}>
        <View style={styles.icon}>
          <Ionicons name="lock-closed" size={28} color={colors.lime} />
        </View>
        <Text variant="displayM" align="center" accessibilityRole="header">
          {t('guestWall.title')}
        </Text>
        <Text variant="body" color="textSecondary" align="center">
          {t('guestWall.body')}
        </Text>
        <View style={styles.actions}>
          <Button label={t('auth.signUp')} onPress={() => requireAuth('account')} fullWidth />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, paddingHorizontal: gutter },
  back: { width: 44, height: 44, justifyContent: 'center' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingBottom: spacing.huge * 2 },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.md, marginTop: spacing.md },
});

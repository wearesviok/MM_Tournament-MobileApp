import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { USE_MOCKS } from '@/api/config';
import { Button } from '@/components/ui/Button';
import { PreviewBanner } from '@/components/ui/PreviewBanner';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useSession } from '@/state/session';
import { colors, gutter, spacing, touch } from '@/theme';

/**
 * TEMPORARY fake auth (until the full Create Account flow, screen 8).
 * Signs in a demo user and returns to the screen the user came from.
 */
export function AuthPreviewScreen({ mode }: { mode: 'create' | 'sign-in' }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { signInMock } = useSession();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const done = () => {
    if (!USE_MOCKS) {
      // API mode: there is no demo account; sign in for real with the phone + OTP flow.
      router.replace({ pathname: '/onboarding/phone', params: { returnTo } });
      return;
    }
    signInMock();
    if (!returnTo || returnTo === '/(tabs)' || returnTo === '/welcome') {
      router.dismissAll();
      router.replace('/(tabs)');
    } else {
      router.dismissTo(returnTo as Href);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
        <PreviewBanner />
        <PressableScale onPress={close} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
          <Ionicons name="close" size={24} color={colors.text} />
        </PressableScale>
      </View>
      <View style={styles.body}>
        <Text variant="displayL">{mode === 'create' ? t('auth.createAccount') : t('auth.signIn')}</Text>
        <Text variant="body" color="textSecondary">
          The full phone → OTP → profile → consent flow is designed with screen 8. For now, continue as a demo athlete to preview signed-in states.
        </Text>
      </View>
      <Button label="Continue as demo user (Arun T.)" onPress={done} fullWidth />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, paddingHorizontal: gutter },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  body: { flex: 1, justifyContent: 'center', gap: spacing.md },
});

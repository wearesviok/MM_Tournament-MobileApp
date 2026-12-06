import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Notice } from '@/components/ui/Notice';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { jt } from '@/theme';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/tournaments'));

/**
 * Full-screen load failure for the join screens: the message, a Retry (when `onRetry` is given) and Go back.
 * Replaces the spinner once a fetch fails, so a screen never spins forever.
 */
export function LoadError({ text, onRetry, dark }: { text: string; onRetry?: () => void; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View style={[styles.root, { paddingTop: insets.top, backgroundColor: dark ? jt.blue : jt.cool }]}>
      <Notice tone="error" text={text} action={onRetry ? t('common.retry') : undefined} onAction={onRetry} style={styles.notice} />
      <Pressable onPress={goBack} accessibilityRole="button" hitSlop={8} style={styles.back}>
        <T size={14} w={800} color={dark ? jt.white : jt.blue}>
          {t('join.goBack')}
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', gap: 16 },
  notice: { alignSelf: 'stretch' },
  back: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
});

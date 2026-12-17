import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { Header } from '@/components/ui/Header';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT, type TKey } from '@/i18n';
import { colors, touch } from '@/theme';

/** Temporary stand-in for screens designed in the next batch (3–8). */
export function PlaceholderScreen({ titleKey, title, back, tab }: { titleKey?: TKey; title?: string; back?: boolean; tab?: boolean }) {
  const { t } = useT();
  const tabSpace = useTabBarSpace();
  const label = title ?? (titleKey ? t(titleKey) : '');
  return (
    <View style={[styles.root, { paddingBottom: tabSpace }]}>
      <StatusBar style="light" />
      <Header
        leading={
          <View style={styles.row}>
            {back && (
              <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
                <Ionicons name="chevron-back" size={24} color={colors.onNavy} />
              </PressableScale>
            )}
            <Text variant="h2" color="onNavy" numberOfLines={1} accessibilityRole="header" style={styles.flex}>
              {label}
            </Text>
          </View>
        }
      />
      <EmptyState size="screen" icon="construct-outline" title={t('placeholder.comingSoon')} body={t('placeholder.body')} />
      {tab ? null : <AppDock />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', marginLeft: -12 },
  flex: { flexShrink: 1 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AthleteChooser } from '@/components/athlete/AthleteChooser';
import { Button } from '@/components/ui/Button';
import { Header } from '@/components/ui/Header';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useMyPhoto } from '@/screens/account/useMyPhoto';
import { athleteStore, useMyAthlete } from '@/state/athlete';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { colors, gutter, spacing, touch } from '@/theme';
import { athleteById } from '@/components/athlete/looks';

/** "Choose your athlete" from Choose Profile Photo: same chooser as onboarding, Save at the bottom. */
export function AthletePickerScreen() {
  const { t } = useT();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { choose } = useMyPhoto();
  const [saving, setSaving] = useState(false);
  const { owner, look: current, kit, gender } = useMyAthlete();
  // Follows the saved / default character until the player taps one (the session may still be loading).
  const [picked, setSelected] = useState<string | null>(null);
  const selected = picked ?? current.id;

  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  // The athlete shows where no photo, avatar or initials are set, so those step aside.
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (user && (user.photo || user.avatar)) await choose(user, { kind: 'default' });
      athleteStore.set(owner, selected);
      toast.show(t('athlete.saved', { name: athleteById(selected).name }));
      close();
    } catch {
      toast.show(t('athlete.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Header
        leading={
          <View style={styles.headRow}>
            <PressableScale onPress={close} accessibilityRole="button" accessibilityLabel={t('match.goBack')} style={styles.back}>
              <Ionicons name="chevron-back" size={24} color={colors.onNavy} />
            </PressableScale>
            <Text variant="h2" color="onNavy" accessibilityRole="header" numberOfLines={1}>
              {t('athlete.title')}
            </Text>
          </View>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="body" color="textSecondary">
          {t('athlete.body')}
        </Text>
        <AthleteChooser selected={selected} onSelect={setSelected} kit={kit} gender={gender} side={gutter} tone="light" active={focused} />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button label={t('athlete.save')} fullWidth onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  back: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', marginLeft: -12 },
  content: { padding: gutter, gap: spacing.lg, paddingBottom: spacing.xxl },
  footer: { paddingHorizontal: gutter, paddingTop: spacing.md, backgroundColor: colors.background, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
});

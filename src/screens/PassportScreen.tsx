import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Header } from '@/components/ui/Header';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors, gutter, radius, spacing } from '@/theme';
import { MyPassport } from './passport/MyPassport';
import { PassportArt, PitchBackdrop } from './welcome/Illustrations';

/** MM Passport tab: the player's own passport, or the "Build your Sports Passport" prompt for guests. Not My Account, which is /profile. */
export function PassportScreen() {
  const { isGuest } = useSession();
  return isGuest ? <GuestPassport /> : <MyPassport />;
}

function GuestPassport() {
  const { t, dict } = useT();
  const { requireAuth } = useLoginGate();
  const tabSpace = useTabBarSpace();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Header title={t('tabs.passport')} />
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
        <Button label={t('auth.createAccount')} fullWidth onPress={() => requireAuth('passport')} />
        <Button label={t('auth.signIn')} variant="secondary" fullWidth onPress={() => requireAuth('passport')} />
      </ScrollView>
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
});

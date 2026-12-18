import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { useT } from '@/i18n';
import { useOnboarding } from '@/state/onboarding';
import { firstNameOf, maskedPhone } from '@/state/savedLogin';
import { useSession, type MockUser } from '@/state/session';
import { ob } from '@/theme';
import { PressScale, SIDE, T } from './kit';

/** Shown in place of Welcome when a login is saved on this phone: one tap opens Home. */
export function WelcomeBackStep({ saved }: { saved: MockUser }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { set } = useOnboarding();
  const { logInSaved, forgetSaved } = useSession();
  const phone = maskedPhone(saved.phone);

  const logIn = () => {
    logInSaved();
    // Leave onboarding for good: Back can't return here.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/(tabs)');
  };
  const guest = () => {
    set({ isGuest: true });
    router.push('/onboarding/done');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top + 14, 40), paddingBottom: Math.max(insets.bottom, 12) + 12 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Logo width={120} color={ob.lime} />
        <View style={styles.flex} />

        <T size={42} w={900} lh={45} upper accessibilityRole="header">
          {t('savedLogin.welcome')}
          {'\n'}
          <T size={42} w={900} lh={45} upper color={ob.lime}>
            {firstNameOf(saved.name)}
          </T>
        </T>
        <View style={styles.card}>
          <MyAvatar user={saved} size={56} ring={{ width: 3, color: ob.lime }} />
          <View style={styles.who}>
            <T size={17} w={800} color={ob.ink} numberOfLines={1}>
              {saved.name}
            </T>
            <T size={13} w={600} color={ob.kicker} numberOfLines={1}>
              {saved.id}
            </T>
            {phone && (
              <T size={13} w={600} color={ob.kicker} numberOfLines={1}>
                {phone}
              </T>
            )}
          </View>
          <PressScale onPress={forgetSaved} accessibilityRole="button" accessibilityLabel={t('savedLogin.remove')} style={styles.remove}>
            <Ionicons name="close" size={20} color={ob.kicker} />
          </PressScale>
        </View>
        <PressScale scale={0.98} onPress={logIn} accessibilityRole="button" style={[styles.btn, styles.lime]}>
          <T size={17} w={800} color={ob.ink}>
            {t('savedLogin.logIn')}
          </T>
        </PressScale>

        <View style={styles.flex} />
        <PressScale scale={0.98} onPress={() => router.push('/onboarding/phone')} accessibilityRole="button" style={[styles.btn, styles.outline]}>
          <T size={16} w={800}>
            {t('savedLogin.another')}
          </T>
        </PressScale>
        <PressScale scale={0.98} onPress={guest} accessibilityRole="button" style={styles.guest}>
          <T size={15} w={700} color={ob.white72}>
            {t('savedLogin.guest')}
          </T>
        </PressScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue },
  scroll: { flexGrow: 1, paddingHorizontal: SIDE },
  flex: { flexGrow: 1, minHeight: 24 },
  card: { marginTop: 24, marginBottom: 14, borderRadius: 24, backgroundColor: ob.white, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingLeft: 14, paddingRight: 6 },
  who: { flex: 1, minWidth: 0, gap: 1 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  lime: { backgroundColor: ob.lime },
  outline: { borderWidth: 1.5, borderColor: ob.white30 },
  guest: { minHeight: 48, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
});

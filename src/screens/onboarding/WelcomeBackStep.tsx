import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { useT } from '@/i18n';
import { useOnboarding } from '@/state/onboarding';
import { firstNameOf, maskedPhone, type SavedLogin } from '@/state/savedLogin';
import { useSession } from '@/state/session';
import { ob } from '@/theme';
import { PressScale, SIDE, T } from './kit';

/** Shown in place of Welcome when a login is saved on this phone: one tap logs them in; a code is only needed when that login has ended. */
export function WelcomeBackStep({ saved }: { saved: SavedLogin }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { set, showToast } = useOnboarding();
  const { forgetSaved, logInSaved } = useSession();
  const [busy, setBusy] = useState(false);
  const phone = maskedPhone(saved.phone);
  const name = firstNameOf(saved.name);
  // "WELCOME BACK," fills one line; the name under it is as big as its length allows.
  const room = useWindowDimensions().width - SIDE * 2;
  const helloSize = Math.min(52, Math.floor(room * 0.133));
  const nameSize = Math.max(30, Math.min(80, Math.floor(room / (name.length * 0.72))));

  const logIn = async () => {
    setBusy(true);
    try {
      if (await logInSaved()) router.replace('/(tabs)');
      else router.push({ pathname: '/onboarding/phone', params: { useSaved: '1' } });
    } catch {
      showToast(t('savedLogin.offline'));
    } finally {
      setBusy(false);
    }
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

        <View accessible accessibilityRole="header" accessibilityLabel={`${t('savedLogin.welcome')} ${name}`}>
          <T size={helloSize} w={900} lh={Math.round(helloSize * 1.08)} upper numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
            {t('savedLogin.welcome')}
          </T>
          <T size={nameSize} w={900} lh={Math.round(nameSize * 1.04)} upper color={ob.lime} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
            {name}
          </T>
        </View>
        {/* The whole card is the Log in button. */}
        <PressScale
          scale={0.98}
          onPress={logIn}
          accessibilityRole="button"
          accessibilityLabel={`${t('savedLogin.logIn')}, ${saved.name}`}
          wrapStyle={styles.cardWrap}
          style={styles.card}
        >
          <MyAvatar user={saved} size={68} ring={{ width: 3, color: ob.lime }} />
          <View style={styles.who}>
            <T size={20} w={800} color={ob.ink} numberOfLines={1}>
              {saved.name}
            </T>
            <T size={14} w={600} color={ob.kicker} numberOfLines={1}>
              {saved.id}
            </T>
            {phone && (
              <T size={14} w={600} color={ob.kicker} numberOfLines={1}>
                {phone}
              </T>
            )}
          </View>
          <View style={styles.go}>
            <View style={styles.arrow}>
              <Ionicons name="arrow-forward" size={28} color={ob.blue} />
            </View>
            <T size={13} w={800} color={ob.ink} numberOfLines={1}>
              {t('savedLogin.logIn')}
            </T>
          </View>
        </PressScale>
        <PressScale onPress={forgetSaved} accessibilityRole="button" wrapStyle={styles.removeWrap} style={styles.remove}>
          <T size={14} w={600} color={ob.white72}>
            {t('savedLogin.remove')}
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
  cardWrap: { marginTop: 24 },
  card: { borderRadius: 28, backgroundColor: ob.white, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18, paddingLeft: 18, paddingRight: 16 },
  who: { flex: 1, minWidth: 0, gap: 1 },
  go: { alignItems: 'center', gap: 5 },
  arrow: { width: 60, height: 60, borderRadius: 30, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  removeWrap: { alignSelf: 'flex-start', marginTop: 4 },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  btn: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  outline: { borderWidth: 1.5, borderColor: ob.white30 },
  guest: { minHeight: 48, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
});

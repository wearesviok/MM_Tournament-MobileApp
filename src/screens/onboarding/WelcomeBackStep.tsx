import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand/Logo';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { useT } from '@/i18n';
import { useOnboarding } from '@/state/onboarding';
import { firstNameOf, maskedPhone, type SavedLogin } from '@/state/savedLogin';
import { useSession } from '@/state/session';
import { NavyFill } from '@/screens/squad/kit';
import { lv, ob } from '@/theme';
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
    if (busy) return;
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
        {/* The whole card opens their account: the login is already saved, so nothing is asked. */}
        <View style={styles.cardWrap}>
          <PressScale
            scale={0.98}
            onPress={logIn}
            accessibilityRole="button"
            accessibilityLabel={t('savedLogin.continueAs', { name: saved.name })}
            accessibilityState={{ busy, disabled: busy }}
            style={styles.card}
          >
            <NavyFill radius={CARD_RADIUS} />
            <MyAvatar user={saved} size={68} ring={{ width: 3, color: ob.lime }} />
            <View style={styles.who}>
              <T size={20} w={800} numberOfLines={1}>
                {saved.name}
              </T>
              <T size={14} w={600} color={ob.white72} numberOfLines={1}>
                {saved.id}
              </T>
              {phone && (
                <T size={14} w={600} color={ob.white72} numberOfLines={1}>
                  {phone}
                </T>
              )}
            </View>
            <View style={styles.arrow}>{busy ? <ActivityIndicator color={ob.blue} /> : <Ionicons name="arrow-forward" size={24} color={ob.blue} />}</View>
          </PressScale>
          <PressScale onPress={() => !busy && forgetSaved()} accessibilityRole="button" accessibilityLabel={t('savedLogin.remove')} wrapStyle={styles.removeWrap} style={styles.remove}>
            <Ionicons name="close" size={20} color={ob.white72} />
          </PressScale>
        </View>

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

const CARD_RADIUS = 28;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ob.blue },
  scroll: { flexGrow: 1, paddingHorizontal: SIDE },
  flex: { flexGrow: 1, minHeight: 24 },
  // The space below keeps the card where it was while the greeting sits higher.
  cardWrap: { marginTop: 48, marginBottom: 70 },
  card: {
    minHeight: 120,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    borderColor: ob.white8,
    backgroundColor: ob.blue,
    boxShadow: lv.neuRaised,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingLeft: 18,
    paddingRight: 14,
  },
  who: { flex: 1, minWidth: 0, gap: 1 },
  arrow: { alignSelf: 'flex-end', width: 48, height: 48, borderRadius: 24, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  removeWrap: { position: 'absolute', top: 6, right: 14 },
  remove: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  outline: { borderWidth: 1.5, borderColor: ob.white30 },
  guest: { minHeight: 48, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
});

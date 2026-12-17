import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { canEnterTournaments } from '@/account/details';
import { useT } from '@/i18n';
import { entryPersonal } from '@/services/account';
import { useSession } from '@/state/session';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn } from './kit';

/** Tournament entry for a player under 18 waits for guardian details and consent (Personal Information). */
export function GuardianGate({ children }: { children: ReactNode }) {
  const { user, isGuest } = useSession();
  const { dict } = useT();
  const G = dict.account.guardianForm;
  const [ok, setOk] = useState<boolean | null>(null);
  const key = user ? `${user.id}|${user.dob?.yyyy ?? ''}` : '';
  // Checked again on return from the guardian form.
  useFocusEffect(
    useCallback(() => {
      if (!user || isGuest) return;
      let alive = true;
      entryPersonal(user)
        .then((p) => alive && setOk(canEnterTournaments(p, new Date())))
        .catch(() => alive && setOk(true));
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, isGuest]),
  );
  if (!user || isGuest || ok) return <>{children}</>;
  if (ok === null) return null;
  return (
    <AccountPage title={G.title} backA11y={dict.account.backPlain}>
      <View style={st.box} accessibilityRole="alert">
        <View style={st.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="people-outline" size={28} color={ac.navy} />
        </View>
        <AT size={20} w={800} lh={1.3} style={st.center} accessibilityRole="header">
          {G.gateTitle}
        </AT>
        <AT size={15} color={ac.text2} lh={1.4} style={st.center}>
          {G.gateBody}
        </AT>
        <Btn label={G.gateCta} onPress={() => router.push('/profile/guardian')} style={st.cta} />
      </View>
    </AccountPage>
  );
}

const st = StyleSheet.create({
  box: { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 8 },
  icon: { width: 60, height: 60, borderRadius: 30, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  cta: { alignSelf: 'stretch', marginTop: 8 },
});

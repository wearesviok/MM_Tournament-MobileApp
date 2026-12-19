import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { validPhone, type PersonalInfo } from '@/account/details';
import { useT } from '@/i18n';
import { Input } from '@/screens/organise/kit';
import { loadPersonal, saveGuardian } from '@/services/account';
import type { SessionUser } from '@/services/auth.model';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, usePageLoad } from './kit';

/** Guardian details and consent (players under 18), required before any tournament entry. */
export function GuardianScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const load = usePageLoad(`personal:${user.id}`, () => loadPersonal(user), user.name);
  return (
    <AccountPage title={dict.account.guardianForm.title} load={load}>
      {load.data ? <Form p={load.data} user={user} /> : null}
    </AccountPage>
  );
}

function Form({ p, user }: { p: PersonalInfo; user: SessionUser }) {
  const { dict } = useT();
  const A = dict.account;
  const G = A.guardianForm;
  const toast = useToast();
  const [name, setName] = useState(p.guardian?.name ?? '');
  const [relation, setRelation] = useState(p.guardian?.relation ?? '');
  const [phone, setPhone] = useState(p.guardian?.phone ?? '');
  const [consent, setConsent] = useState(!!p.guardian?.consent);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ok = name.trim().length > 1 && relation.trim().length > 1 && validPhone(phone) && consent;
  const save = async () => {
    setTried(true);
    if (!ok) return;
    setBusy(true);
    setFailed(false);
    try {
      await saveGuardian(user, { name: name.trim(), relation: relation.trim(), phone: phone.replace(/\D/g, '').slice(-10), consent });
      toast.show(A.saved);
      if (router.canGoBack()) router.back();
      else router.replace('/profile/details');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <AT size={14} color={ac.text2} lh={1.4}>
        {G.sub}
      </AT>
      <Card pad style={st.form}>
        <Input label={G.name} value={name} onChange={setName} required maxLength={60} />
        <Input label={G.relation} value={relation} onChange={setRelation} required maxLength={30} />
        <Input label={G.phone} value={phone} onChange={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" required maxLength={10} />
        <Pressable onPress={() => setConsent(!consent)} accessibilityRole="checkbox" aria-checked={consent} accessibilityLabel={G.consent} style={st.consent}>
          <View style={[st.box, consent && st.boxOn]}>{consent ? <Ionicons name="checkmark" size={16} color={ac.lime} /> : null}</View>
          <AT size={14} lh={1.4} style={st.flex}>
            {G.consent}
          </AT>
        </Pressable>
      </Card>
      {tried && !ok ? (
        <AT size={14} w={600} color={ac.red} accessibilityRole="alert">
          {G.needAll}
        </AT>
      ) : null}
      {failed ? (
        <AT size={14} w={600} color={ac.red} accessibilityRole="alert">
          {A.couldNotSave}
        </AT>
      ) : null}
      <Btn label={busy ? A.saving : G.save} onPress={save} busy={busy} />
    </>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 14 },
  consent: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44, paddingVertical: 4 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: ac.navy, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: ac.navy },
});

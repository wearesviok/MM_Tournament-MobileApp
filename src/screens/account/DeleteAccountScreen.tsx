import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { phoneText } from '@/account/details';
import { fill } from '@/account/format';
import { useT } from '@/i18n';
import { deleteAccount } from '@/services/account';
import { sendOtp, verifyOtp } from '@/services/auth';
import { useSession, type MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, SectionHead } from './kit';

/** Settings › Delete account: what is removed, what is kept, then a code to the mobile number. */
export function DeleteAccountScreen({ user }: { user: MockUser }) {
  const { dict } = useT();
  const A = dict.account;
  const X = A.deleteAccount;
  const E = A.editDetails;
  const toast = useToast();
  const { logOut } = useSession();
  // Development sample phone for the demo player (as in Personal Information).
  const phone = user.phone ?? (__DEV__ ? '9447055120' : '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    await sendOtp(phone).catch(() => {});
    setBusy(false);
    setSent(true);
  };
  const confirm = async () => {
    setBusy(true);
    const ok = await verifyOtp(phone, code);
    if (!ok) {
      setBusy(false);
      setWrong(true);
      return;
    }
    await deleteAccount(user);
    setBusy(false);
    toast.show(X.done);
    logOut(false);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  return (
    <AccountPage title={X.title}>
      <SectionHead title={X.removed} />
      <Card pad style={st.list}>
        {X.removedList.map((x) => (
          <View key={x} style={st.item}>
            <Ionicons name="close-circle" size={18} color={ac.red} />
            <AT size={14} lh={1.35} style={st.flex}>
              {x}
            </AT>
          </View>
        ))}
      </Card>
      <SectionHead title={X.kept} />
      <Card pad style={st.list}>
        {X.keptList.map((x) => (
          <View key={x} style={st.item}>
            <Ionicons name="archive-outline" size={18} color={ac.icon} />
            <AT size={14} lh={1.35} style={st.flex}>
              {x}
            </AT>
          </View>
        ))}
      </Card>
      <AT size={14} w={600} lh={1.4} style={st.note}>
        {fill(X.note, { phone: phoneText(phone) })}
      </AT>
      {!sent ? (
        <Btn label={X.sendCode} onPress={send} busy={busy} kind="outline" outlineColor={ac.red} />
      ) : (
        <>
          <AT size={15} w={800}>
            {E.otpTitle}
          </AT>
          <TextInput
            value={code}
            onChangeText={(v) => {
              setCode(v.replace(/\D/g, '').slice(0, 4));
              setWrong(false);
            }}
            keyboardType="number-pad"
            maxLength={4}
            autoFocus
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            accessibilityLabel={E.otpTitle}
            style={[st.code, wrong && { borderColor: ac.red }]}
          />
          {wrong ? (
            <AT size={13} w={600} color={ac.red} accessibilityRole="alert">
              {E.otpWrong}
            </AT>
          ) : null}
          <Btn label={X.confirm} onPress={confirm} kind="red" disabled={code.length !== 4} busy={busy} />
          <Btn label={E.resend} onPress={send} kind="outline" />
        </>
      )}
      <Btn label={A.cancel} onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile/settings'))} kind="tint" />
    </AccountPage>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  note: { marginTop: 6 },
  code: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ac.border,
    backgroundColor: ac.white,
    fontSize: 24,
    letterSpacing: 12,
    textAlign: 'center',
    color: ac.navy,
  },
});

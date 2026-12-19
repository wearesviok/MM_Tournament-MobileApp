import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { deleteAccount } from '@/services/account';
import { actionErrorMessage } from '@/services/notConnected';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, SectionHead } from './kit';

/** Settings › Delete account: what is removed, what is kept, then a code to the mobile number. */
export function DeleteAccountScreen() {
  const { dict } = useT();
  const A = dict.account;
  const X = A.deleteAccount;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await deleteAccount();
    } catch (e) {
      toast.show(actionErrorMessage(e));
    } finally {
      setBusy(false);
    }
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
      <Btn label={X.confirm} onPress={confirm} kind="red" busy={busy} />
      <Btn label={A.cancel} onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile/settings'))} kind="tint" />
    </AccountPage>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});

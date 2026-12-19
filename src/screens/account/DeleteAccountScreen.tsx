import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { deactivateAccount, deleteAccount } from '@/services/account';
import { actionErrorMessage } from '@/services/notConnected';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, SectionHead } from './kit';

/** Settings › Delete account: what is removed, what is kept, then a code to the mobile number. */
export function DeleteAccountScreen() {
  const { dict } = useT();
  return <Leave text={dict.account.deleteAccount} act={deleteAccount} icon="close-circle" color={ac.red} kind="red" />;
}

/** Settings › Deactivate account: what is paused and what stays. Unlike delete, it can be undone. */
export function DeactivateAccountScreen() {
  const { dict } = useT();
  return <Leave text={dict.account.deactivateAccount} act={deactivateAccount} icon="pause-circle" color={ac.icon} />;
}

type Text = { title: string; removed: string; removedList: readonly string[]; kept: string; keptList: readonly string[]; confirm: string };
function Leave({ text: X, act, icon, color, kind }: { text: Text; act: () => Promise<void>; icon: ComponentProps<typeof Ionicons>['name']; color: string; kind?: ComponentProps<typeof Btn>['kind'] }) {
  const { dict } = useT();
  const A = dict.account;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await act();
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
            <Ionicons name={icon} size={18} color={color} />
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
      <Btn label={X.confirm} onPress={confirm} kind={kind} busy={busy} />
      <Btn label={A.cancel} onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile/settings'))} kind="tint" />
    </AccountPage>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});

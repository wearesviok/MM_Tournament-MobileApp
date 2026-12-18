import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AccountRole } from '@/account/model';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { useT } from '@/i18n';
import { useSession } from '@/state/session';
import { ac } from '@/theme';
import { AT } from './AccountText';

/** "Save your login?": saving keeps the player's name and number on this phone for next time. A tap outside and Android Back stay signed in. */
export function LogoutDialog({ open, onStay, onLogout }: { open: boolean; onStay: () => void; onLogout: (save: boolean) => void }) {
  const { t } = useT();
  const { user } = useSession();
  return (
    <BottomSheet visible={open} onClose={onStay} hideClose accessibilityLabel={t('account.logout.title')} swipeToClose>
      {user && <MyAvatar user={user} size={72} ring={{ width: 3, color: ac.lime }} style={st.face} />}
      <AT size={24} w={800} lh={1.3} style={st.center1} accessibilityRole="header">
        {t('account.logout.title')}
      </AT>
      <AT size={15} lh={1.3} color={ac.text2} style={[st.center1, st.body]}>
        {t('account.logout.body')}
      </AT>
      <View style={st.btns}>
        <Button label={t('account.logout.save')} onPress={() => onLogout(true)} fullWidth />
        <Button label={t('account.logout.noSave')} onPress={() => onLogout(false)} variant="secondary" fullWidth />
        <Button label={t('account.logout.stay')} onPress={onStay} variant="ghost" style={st.ghost} />
      </View>
    </BottomSheet>
  );
}

const ROLE_ICON: Record<AccountRole, 'person-outline' | 'clipboard-outline' | 'flag-outline'> = {
  player: 'person-outline',
  organiser: 'clipboard-outline',
  referee: 'flag-outline',
};

/** "Use Mera Maidaan as": only the roles this account holds. */
export function RoleSheet({
  open,
  roles,
  role,
  onPick,
  onClose,
}: {
  open: boolean;
  roles: AccountRole[];
  role: AccountRole;
  onPick: (r: AccountRole) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  return (
    <BottomSheet visible={open} onClose={onClose} hideClose accessibilityLabel={t('account.role.title')} swipeToClose>
      <AT size={21} w={800} lh={1.3} accessibilityRole="header">
        {t('account.role.title')}
      </AT>
      <AT size={14} lh={1.3} color={ac.text2} style={st.roleSub}>
        {t('account.role.sub')}
      </AT>
      <View style={st.roles} accessibilityRole="radiogroup">
        {roles.map((r) => {
          const on = r === role;
          return (
            <Pressable key={r} onPress={() => onPick(r)} accessibilityRole="radio" aria-checked={on} style={[st.role, { borderColor: on ? ac.navy : ac.border }]}>
              <View style={st.roleIcon}>
                <Ionicons name={ROLE_ICON[r]} size={20} color={ac.lime} />
              </View>
              <View style={st.flex}>
                <AT size={16} w={800}>
                  {t(`account.role.${r}`)}
                </AT>
                <AT size={13} color={ac.text2}>
                  {t(`account.role.${r}Sub`)}
                </AT>
              </View>
              <View style={[st.radio, on ? st.radioOn : st.radioOff]} />
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  center1: { textAlign: 'center' },
  body: { marginTop: 5, marginBottom: 20 },
  btns: { gap: 12 },
  face: { alignSelf: 'center', marginTop: 4, marginBottom: 12 },
  ghost: { alignSelf: 'center' },
  roleSub: { marginTop: 2, marginBottom: 14 },
  roles: { gap: 10, paddingBottom: 8 },
  role: { minHeight: 72, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: 12 },
  roleIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  radio: { width: 22, height: 22, borderRadius: 11 },
  radioOn: { borderWidth: 7, borderColor: ac.navy },
  radioOff: { borderWidth: 2, borderColor: ac.radioOff },
});

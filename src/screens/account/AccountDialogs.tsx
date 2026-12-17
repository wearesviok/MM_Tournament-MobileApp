import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import type { AccountRole } from '@/account/model';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { AT } from './AccountText';

/** "Log out?" Closes on Stay signed in, a tap outside and Android Back; screen reader focus stays inside. */
export function LogoutDialog({ open, onStay, onLogout }: { open: boolean; onStay: () => void; onLogout: () => void }) {
  const { t } = useT();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onStay} statusBarTranslucent>
      <View style={st.center}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onStay} accessible={false} importantForAccessibility="no" />
        <View style={st.box} accessibilityViewIsModal accessibilityRole="alert" accessibilityLabel={t('account.logout.title')}>
          <View style={st.icon}>
            <Ionicons name="log-out-outline" size={26} color={ac.red} />
          </View>
          <AT size={22} w={800} lh={1.3} style={st.center1} accessibilityRole="header">
            {t('account.logout.title')}
          </AT>
          <AT size={14} lh={1.3} color={ac.text2} style={[st.center1, st.body]}>
            {t('account.logout.body')}
          </AT>
          <View style={st.btns}>
            <Pressable onPress={onStay} accessibilityRole="button" style={[st.btn, st.stay]}>
              <AT size={15} w={700}>
                {t('account.logout.stay')}
              </AT>
            </Pressable>
            <Pressable onPress={onLogout} accessibilityRole="button" style={[st.btn, st.out]}>
              <AT size={15} w={700} color={ac.white}>
                {t('account.logout.button')}
              </AT>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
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
  center: { flex: 1, backgroundColor: ac.scrim, justifyContent: 'center', paddingHorizontal: 24 },
  box: { borderRadius: 24, backgroundColor: ac.white, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 20, maxWidth: 420, width: '100%', alignSelf: 'center' },
  icon: { width: 56, height: 56, borderRadius: 28, backgroundColor: ac.redTint, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  center1: { textAlign: 'center' },
  body: { marginTop: 5, marginBottom: 20 },
  btns: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  stay: { borderWidth: 1.5, borderColor: ac.navy, backgroundColor: ac.white },
  out: { backgroundColor: ac.red },
  roleSub: { marginTop: 2, marginBottom: 14 },
  roles: { gap: 10, paddingBottom: 8 },
  role: { minHeight: 72, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: 12 },
  roleIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  radio: { width: 22, height: 22, borderRadius: 11 },
  radioOn: { borderWidth: 7, borderColor: ac.navy },
  radioOff: { borderWidth: 2, borderColor: ac.radioOff },
});

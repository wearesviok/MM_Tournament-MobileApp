import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { isMinor, showChangePassword, type AccountSettings, type NotifyPrefs } from '@/account/details';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Chip } from '@/components/ui/Chip';
import { PREVIEW_SCENARIOS, previewScenario, usePreviewScenario } from '@/data/previewScenario';
import { useT } from '@/i18n';
import { loadSettings, saveSettings } from '@/services/account';
import { squads } from '@/services/squads';
import { useSession, type MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { LogoutDialog } from './AccountDialogs';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, focusBack, LinkRow, SectionHead, SwitchRow, usePageLoad, usePopup, type RNView } from './kit';

const NOTIFY_KEYS: (keyof NotifyPrefs)[] = ['tournaments', 'matches', 'teams', 'challenges', 'results'];

/** My Account › Settings & Privacy. */
export function SettingsScreen({ user }: { user: MockUser }) {
  const { dict } = useT();
  const load = usePageLoad(`settings:${user.id}`, () => loadSettings(user));
  const [local, setLocal] = useState<AccountSettings | null>(null);
  const s = local ?? load.data;
  return (
    <AccountPage title={dict.account.settingsPage.title} load={load} footer={__DEV__ && !s ? <PreviewStates /> : undefined}>
      {s ? <Body s={s} user={user} onChange={setLocal} /> : null}
      {__DEV__ ? <PreviewStates /> : null}
    </AccountPage>
  );
}

function Body({ s, user, onChange }: { s: AccountSettings; user: MockUser; onChange: (s: AccountSettings) => void }) {
  const { dict } = useT();
  const A = dict.account;
  const P = A.settingsPage;
  const toast = useToast();
  const { logOut: endSession } = useSession();
  const pop = usePopup<'language' | 'blocked'>();
  const [outOpen, setOutOpen] = useState(false);
  const outRef = useRef<RNView>(null);
  const minor = isMinor(user.dob ?? null, new Date());

  const commit = async (next: AccountSettings) => {
    const before = s;
    onChange(next);
    try {
      await saveSettings(user, next);
    } catch {
      onChange(before);
      toast.show(A.couldNotSave);
    }
  };
  const unblock = async (id: string) => {
    try {
      await squads.unblockPlayer(id);
      onChange({ ...s, blocked: s.blocked.filter((x) => x.id !== id) });
    } catch {
      toast.show(A.couldNotSave);
    }
  };
  const logOut = (save: boolean) => {
    setOutOpen(false);
    endSession(save);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  return (
    <>
      <SectionHead title={P.account} />
      <Card>
        <LinkRow icon="person-outline" title={P.accountSettings} sub={A.details.title} onPress={() => router.push('/profile/details')} />
        {showChangePassword() ? <LinkRow icon="key-outline" title={P.changePassword} onPress={() => {}} /> : null}
        <LinkRow ref={pop.opener('language')} icon="language-outline" title={P.language} sub={P.english} onPress={() => pop.setOpen('language')} last />
      </Card>

      <SectionHead title={P.privacy} />
      <Card>
        <SwitchRow title={P.publicProfile} sub={minor ? P.minorPrivate : P.publicSub} value={s.publicProfile} onChange={(v) => commit({ ...s, publicProfile: v })} />
        <SwitchRow title={P.showRanking} value={s.showRanking} onChange={(v) => commit({ ...s, showRanking: v })} />
        <LinkRow
          ref={pop.opener('blocked')}
          icon="ban-outline"
          title={P.blocked}
          sub={s.blocked.length ? String(s.blocked.length) : P.none}
          onPress={() => pop.setOpen('blocked')}
          last
        />
      </Card>

      <SectionHead title={P.notifications} />
      <Card>
        {NOTIFY_KEYS.map((k, i) => (
          <SwitchRow key={k} title={P.notify[k]} value={s.notify[k]} onChange={(v) => commit({ ...s, notify: { ...s.notify, [k]: v } })} last={i === NOTIFY_KEYS.length - 1} />
        ))}
      </Card>

      <SectionHead title={P.legal} />
      <Card>
        {/* TODO(content): link the published pages. Until then they are listed, not tappable. */}
        <LinkRow icon="document-text-outline" title={P.terms} sub={P.notPublished} />
        <LinkRow icon="shield-checkmark-outline" title={P.privacyPolicy} sub={P.notPublished} last />
      </Card>

      <Btn ref={outRef} label={A.logout.button} icon="log-out-outline" onPress={() => setOutOpen(true)} kind="red" style={st.logout} />
      <Card>
        <LinkRow icon="trash-outline" title={P.delete} onPress={() => router.push('/profile/delete')} danger last />
      </Card>

      <LogoutDialog
        open={outOpen}
        onStay={() => {
          setOutOpen(false);
          focusBack(outRef);
        }}
        onLogout={logOut}
      />
      <BottomSheet visible={pop.open === 'language'} onClose={pop.close} accessibilityLabel={P.language} swipeToClose>
        <AT size={21} w={800} lh={1.3} accessibilityRole="header">
          {P.language}
        </AT>
        <View style={st.lang} accessibilityRole="radiogroup">
          <Pressable onPress={pop.close} accessibilityRole="radio" aria-checked style={st.langRow}>
            <AT size={16} w={700} style={st.flex}>
              {P.english}
            </AT>
            <Ionicons name="checkmark-circle" size={22} color={ac.navy} />
          </Pressable>
        </View>
        <AT size={13} color={ac.text2} style={st.note}>
          {P.languageNote}
        </AT>
      </BottomSheet>
      <BottomSheet visible={pop.open === 'blocked'} onClose={pop.close} accessibilityLabel={P.blocked} swipeToClose>
        <AT size={21} w={800} lh={1.3} accessibilityRole="header">
          {P.blocked}
        </AT>
        {s.blocked.length === 0 ? (
          <AT size={14} color={ac.text2} style={st.note}>
            {P.none}
          </AT>
        ) : (
          s.blocked.map((b) => (
            <View key={b.id} style={st.langRow}>
              <AT size={16} w={700} style={st.flex}>
                {b.name}
              </AT>
              <Btn label={P.unblock} a11y={`${P.unblock} ${b.name}`} onPress={() => unblock(b.id)} kind="outline" small />
            </View>
          ))
        )}
      </BottomSheet>
    </>
  );
}

/** Development only: preview the loading, empty, error and offline states (moved here from the old Profile). */
function PreviewStates() {
  const { dict } = useT();
  const scenario = usePreviewScenario();
  return (
    <>
      <SectionHead title={dict.account.settingsPage.preview} />
      <Card pad>
        <View style={st.chips}>
          {PREVIEW_SCENARIOS.map((x) => (
            <Chip key={x} label={x} selected={scenario === x} onPress={() => previewScenario.set(x)} />
          ))}
        </View>
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  logout: { marginTop: 12 },
  lang: { marginTop: 12 },
  langRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { marginTop: 8, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

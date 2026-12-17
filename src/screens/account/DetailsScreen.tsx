import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { guardianStatus, isMinor, phoneText, type PersonalInfo } from '@/account/details';
import { fill, shortDate } from '@/account/format';
import { initials } from '@/account/lists';
import { verificationProgress, VERIFY_KEYS, type VerifyItem } from '@/account/model';
import { dayKey } from '@/account/report';
import { useT } from '@/i18n';
import { BadgesCard } from '@/screens/challenges/BadgesCard';
import { loadPersonal } from '@/services/account';
import type { MockUser } from '@/state/session';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, Divider, KVRow, Pill, SectionHead, usePageLoad, VerifiedDot } from './kit';

/** My Account › Personal Information (board "Account · Personal Information"). */
export function DetailsScreen({ user }: { user: MockUser }) {
  const { dict } = useT();
  const load = usePageLoad(`personal:${user.id}`, () => loadPersonal(user), `${user.name}|${user.photo ?? ''}|${user.phone ?? ''}`);
  const p = load.data;
  return (
    <AccountPage title={dict.account.details.title} load={load}>
      {p ? <Body p={p} user={user} /> : null}
    </AccountPage>
  );
}

function Body({ p, user }: { p: PersonalInfo; user: MockUser }) {
  const { dict } = useT();
  const A = dict.account;
  const D = A.details;
  const toast = useToast();
  const { completeProfile } = useSession();
  const now = new Date();
  const today = dayKey(now);
  const notSet = A.notSet;

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    completeProfile({ ...user, photo: res.assets[0].uri });
    toast.show(A.saved);
  };
  const copyId = async () => {
    await Clipboard.setStringAsync(p.mmId);
    toast.show(D.copied);
  };

  const dob = p.dob ? `${p.dob.dd}/${p.dob.mm}/${p.dob.yyyy}` : notSet;
  const prog = verificationProgress(p.verification);
  const guardian = guardianStatus(p, now);
  const edit = () => router.push('/profile/edit-details');

  return (
    <>
      {/* Photo */}
      <Card pad style={st.photoCard}>
        <View style={st.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {p.photo ? (
            <Image source={{ uri: p.photo }} style={st.avatarImg} contentFit="cover" />
          ) : (
            <AT size={22} w={800}>
              {initials(p.name)}
            </AT>
          )}
        </View>
        <View style={st.flex}>
          <AT size={16} w={800}>
            {D.photo}
          </AT>
          <AT size={13} color={ac.text2} lh={1.3}>
            {D.photoSub}
          </AT>
        </View>
        <Btn label={D.change} a11y={D.photoA11y} onPress={pickPhoto} kind="outline" small />
      </Card>

      {/* About you */}
      <SectionHead
        title={D.about}
        right={
          <Pressable onPress={edit} accessibilityRole="button" accessibilityLabel={`${A.editDetails.title}`} style={st.editBtn}>
            <AT size={15} w={700}>
              {A.edit}
            </AT>
          </Pressable>
        }
      />
      <Card>
        <KVRow label={D.name} value={p.name} />
        <KVRow label={D.dob} value={dob} locked muted={!p.dob} />
        <KVRow label={D.gender} value={p.gender ? D.genders[p.gender] : notSet} locked muted={!p.gender} />
        <KVRow label={D.mobile} value={p.phone ? phoneText(p.phone) : notSet} locked muted={!p.phone} />
        <KVRow label={D.email} value={p.email ?? notSet} locked muted={!p.email} />
        <KVRow label={D.state} value={p.state || notSet} muted={!p.state} />
        <KVRow label={D.district} value={p.district || notSet} muted={!p.district} />
        <KVRow label={D.city} value={p.city || notSet} muted={!p.city} />
        <KVRow label={D.bio} value={p.bio || D.bioEmpty} muted={!p.bio} last />
      </Card>
      <View style={st.lockNote}>
        <Ionicons name="lock-closed" size={14} color={ac.icon} />
        <AT size={13} color={ac.text2} style={st.flex}>
          {A.lockNote}
        </AT>
      </View>

      {/* Verification */}
      <SectionHead title={D.verification} sub={fill(D.doneOf, { done: prog.done, total: prog.total })} />
      <Card>
        <View style={st.vRow}>
          <View style={st.flex}>
            <AT size={15} w={700}>
              {D.mmId}
            </AT>
            <AT size={13} color={ac.text2}>
              {fill(D.mmIdSub, { id: p.mmId })}
            </AT>
          </View>
          <Btn label={D.copy} a11y={`${D.copy} ${D.mmId} ${p.mmId}`} onPress={copyId} kind="tint" small icon="copy-outline" />
        </View>
        {VERIFY_KEYS.map((k) => {
          const title = { mobile: D.mobileRow, email: D.emailRow, player: D.playerRow, age: D.ageRow }[k];
          const sub =
            k === 'mobile'
              ? p.phone
                ? phoneText(p.phone)
                : notSet
              : k === 'email'
                ? (p.email ?? D.emailNone)
                : k === 'player'
                  ? p.playerCheckedOn
                    ? fill(D.playerChecked, { date: shortDate(A, p.playerCheckedOn, today) })
                    : D.playerTodo
                  : p.verification.age.state === 'verified'
                    ? isMinor(p.dob, now)
                      ? D.ageUnder
                      : D.ageOver
                    : D.ageTodo;
          return (
            <View key={k}>
              <Divider />
              <VerifyRow title={title} sub={sub} item={p.verification[k]} onVerify={k === 'mobile' || k === 'email' ? edit : undefined} />
            </View>
          );
        })}
        <Divider />
        <View style={st.vRow}>
          <View style={st.flex}>
            <AT size={15} w={700}>
              {D.guardian}
            </AT>
            <AT size={13} color={ac.text2} lh={1.3}>
              {guardian === 'done' && p.guardian
                ? fill(D.guardianDone, { name: p.guardian.name, date: p.guardian.consentOn ? shortDate(A, p.guardian.consentOn, today) : '' })
                : guardian === 'needed'
                  ? D.guardianNeeded
                  : D.guardianSub}
            </AT>
          </View>
          {guardian === 'not_needed' ? (
            <Pill kind="muted" label={D.notNeeded} />
          ) : guardian === 'done' ? (
            <VerifiedDot />
          ) : (
            <Btn label={D.add} onPress={() => router.push('/profile/guardian')} small />
          )}
        </View>
      </Card>

      {/* Badges (moved here from the old Profile) */}
      <BadgesCard user={{ id: user.id, name: user.name }} />
    </>
  );
}

function VerifyRow({ title, sub, item, onVerify }: { title: string; sub: string; item: VerifyItem; onVerify?: () => void }) {
  const { dict } = useT();
  const D = dict.account.details;
  const state = item.state;
  const stateText = state === 'verified' ? D.verified : state === 'review' ? D.inReview : state === 'failed' ? D.failed : D.verify;
  return (
    <View style={st.vRow} accessible={state === 'verified' || !onVerify} accessibilityLabel={`${title}. ${sub}. ${stateText}${item.reason ? `. ${item.reason}` : ''}`}>
      <View style={st.flex}>
        <AT size={15} w={700}>
          {title}
        </AT>
        <AT size={13} color={ac.text2} lh={1.3}>
          {sub}
        </AT>
        {state === 'failed' && item.reason ? (
          <AT size={13} color={ac.red} lh={1.3}>
            {item.reason}
          </AT>
        ) : null}
      </View>
      {state === 'verified' ? (
        <View style={st.verified}>
          <VerifiedDot />
          <AT size={13} w={700}>
            {D.verified}
          </AT>
        </View>
      ) : state === 'review' ? (
        <Pill kind="review" label={D.inReview} />
      ) : state === 'failed' ? (
        onVerify ? (
          <Btn label={D.verify} onPress={onVerify} small />
        ) : (
          <Pill kind="bad" label={D.failed} />
        )
      ) : onVerify ? (
        <Btn label={D.verify} a11y={`${D.verify} ${title}`} onPress={onVerify} small />
      ) : (
        <Pill kind="muted" label={D.verify} />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  photoCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ac.lime,
    borderWidth: 2,
    borderColor: ac.navy,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  editBtn: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 4 },
  lockNote: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  vRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

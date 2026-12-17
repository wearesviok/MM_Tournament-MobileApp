import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, View, type ViewProps } from 'react-native';
import type { OrganiserAccount, OrganiserAccountStatus } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { useOnNotification } from '@/services/notifyCenter';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { fk } from './flowKit';
import { dateLabel, useOrganiseSession } from './kit';

/** Status pill colours (board TProfileOrg). */
const PILL: Record<OrganiserAccountStatus, { label: string; bg: string; fg: string }> = {
  verified: { label: 'Verified', bg: '#E3F7E9', fg: '#15803D' },
  in_review: { label: 'In review', bg: '#FFF4DB', fg: '#9A5B00' },
  needs_changes: { label: 'Needs changes', bg: '#FDECEC', fg: '#C8323B' },
  not_submitted: { label: 'Not sent', bg: '#EEF1F8', fg: '#5B6A94' },
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/**
 * Profile › Organiser accounts (boards TProfileOrg, TProfileOrgOk): where the user's individual organiser account and
 * organisations stand with Mera Maidaan, and the "Verification updates" switch. Refreshes on focus and when a
 * notification arrives. Shows nothing for people with no organiser account.
 */
export function OrganiserAccounts({ onLayout }: { onLayout?: ViewProps['onLayout'] } = {}) {
  const { me } = useOrganiseSession();
  const toast = useToast();
  const [list, setList] = useState<OrganiserAccount[] | null>(null);
  const [updates, setUpdates] = useState(true);
  const meId = me?.id ?? null;

  const load = useCallback(() => {
    if (!meId) return;
    organise
      .organiserAccounts()
      .then(setList)
      .catch(() => setList([]));
    organise
      .notificationPrefs()
      .then((p) => setUpdates(p.verificationUpdates))
      .catch(() => {});
  }, [meId]);
  useFocusEffect(load);
  useOnNotification(useCallback(() => load(), [load]));

  const toggle = async (on: boolean) => {
    setUpdates(on);
    try {
      await organise.setNotificationPrefs({ verificationUpdates: on });
    } catch (e) {
      setUpdates(!on);
      toast.show(errorText(e));
    }
  };

  if (!meId || !list?.length) return null;
  return (
    <View style={st.section} onLayout={onLayout}>
      <T size={12} w={800} color={fk.label} em={0.1} upper accessibilityRole="header">
        Organiser accounts
      </T>
      {list.map((a) => (a.kind === 'individual' ? <IndividualCard key={a.id} a={a} /> : <OrgCard key={a.id} a={a} />))}
      <View style={st.switchRow}>
        <View style={st.flex}>
          <T size={15} w={800} color={fk.navy}>
            Verification updates
          </T>
          <T size={13} w={500} color={fk.meta}>
            Push and in-app, when Mera Maidaan checks your accounts and tournaments
          </T>
        </View>
        <Switch
          value={updates}
          onValueChange={toggle}
          trackColor={{ false: '#DCE2EE', true: fk.navy }}
          thumbColor={updates ? fk.lime : fk.white}
          // react-native-web colours the thumb from activeThumbColor when on.
          {...({ activeThumbColor: fk.lime } as object)}
          accessibilityLabel="Verification updates"
          accessibilityHint="Push and in-app notifications about verification"
        />
      </View>
    </View>
  );
}

function Pill({ s }: { s: OrganiserAccountStatus }) {
  const p = PILL[s];
  return (
    <View style={[st.pill, { backgroundColor: p.bg }]}>
      <T size={11} w={800} color={p.fg} numberOfLines={1}>
        {p.label}
      </T>
    </View>
  );
}

function Head({ tile, title, detail, status }: { tile: React.ReactNode; title: string; detail: string; status: OrganiserAccountStatus }) {
  return (
    <View style={st.head} accessible accessibilityLabel={`${title}. ${detail}. ${PILL[status].label}`}>
      {tile}
      <View style={st.flex}>
        <T size={15} w={800} color={fk.navy} numberOfLines={1}>
          {title}
        </T>
        <T size={13} w={500} color={fk.meta} numberOfLines={2}>
          {detail}
        </T>
      </View>
      <Pill s={status} />
    </View>
  );
}

function IndividualCard({ a }: { a: OrganiserAccount }) {
  const edit = () => router.push({ pathname: '/organise/individual', params: { edit: '1' } });
  return (
    <View style={st.card}>
      <Head
        tile={
          <View style={st.tile}>
            <Ionicons name="person" size={18} color={fk.lime} />
          </View>
        }
        title="Individual organiser"
        detail={a.detail}
        status={a.status}
      />
      {a.status === 'needs_changes' ? (
        <>
          <Note tone="red" text={a.note ?? 'Mera Maidaan couldn’t verify your ID.'} />
          <Btn label="Fix and resubmit" onPress={edit} primary />
        </>
      ) : a.status === 'in_review' ? (
        <Note tone="amber" text="Usually 1–2 working days. We will notify you as soon as it is done. Your requests can be prepared meanwhile." />
      ) : a.status === 'not_submitted' ? (
        <Btn label="Verify identity" onPress={edit} primary />
      ) : null}
    </View>
  );
}

function OrgCard({ a }: { a: OrganiserAccount }) {
  const details = () => router.push({ pathname: '/organise/register', params: { id: a.id } });
  return (
    <View style={st.card}>
      <Head
        tile={
          <View style={st.tile}>
            {a.logo ? (
              <Image source={{ uri: a.logo.uri }} style={st.logo} contentFit="cover" accessibilityIgnoresInvertColors />
            ) : (
              <T size={14} w={800} color={fk.lime} style={st.italic}>
                {initials(a.name)}
              </T>
            )}
          </View>
        }
        title={a.name}
        detail={a.detail}
        status={a.status}
      />
      {a.status === 'in_review' || a.status === 'needs_changes' ? (
        <View style={st.checks}>
          {a.checks.map((c) => (
            <View
              key={c.id}
              style={st.check}
              accessible
              accessibilityLabel={`${c.label}: ${c.status === 'ok' ? 'done' : c.status === 'bad' ? 'needs changes' : 'in review'}${c.note ? `. ${c.note}` : ''}`}
            >
              <Circle status={c.status} />
              <View style={st.flex}>
                <T size={14} w={700} color={fk.navy}>
                  {c.label}
                </T>
                {c.note && c.note !== a.note ? (
                  <T size={12} w={600} color={c.status === 'bad' ? fk.red : fk.meta} lh={16}>
                    {c.note}
                  </T>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {a.status === 'in_review' ? (
        <>
          <Note tone="amber" text="Usually 1–2 working days. We will notify you as soon as it is done. Your tournaments can be prepared meanwhile." />
          {a.canManage ? (
            <View style={st.btns}>
              <Btn label="Update documents" onPress={details} grow />
              <Btn label="View details" onPress={details} grow />
            </View>
          ) : (
            <Btn label="View details" onPress={details} />
          )}
        </>
      ) : a.status === 'needs_changes' ? (
        <>
          <Note tone="red" text={a.note ?? 'Mera Maidaan needs a change.'} />
          {a.canManage ? (
            <Btn label="Fix and resubmit" primary onPress={() => router.push({ pathname: '/organise/register', params: { id: a.id, fix: a.fix ?? 'organisation' } })} />
          ) : null}
        </>
      ) : a.status === 'verified' ? (
        <>
          <Note
            tone="green"
            text={`Verified${a.verifiedAt ? ` on ${dateLabel(a.verifiedAt.slice(0, 10))}` : ''}. Tournaments by this organisation can go live once each one is approved.`}
          />
          <Pressable onPress={details} accessibilityRole="link" hitSlop={6} style={st.link}>
            <T size={13} w={800} color={fk.blue}>
              View organisation details
            </T>
          </Pressable>
        </>
      ) : (
        <>
          <Note tone="grey" text="Not sent for verification yet. Finish the form to send it." />
          {a.canManage ? <Btn label="Continue registration" primary onPress={details} /> : null}
        </>
      )}
    </View>
  );
}

function Circle({ status }: { status: 'ok' | 'wait' | 'bad' }) {
  if (status === 'ok')
    return (
      <View style={[st.circle, { backgroundColor: fk.green }]}>
        <Ionicons name="checkmark" size={13} color={fk.white} />
      </View>
    );
  if (status === 'bad')
    return (
      <View style={[st.circle, { backgroundColor: fk.white, borderWidth: 2, borderColor: fk.red }]}>
        <Ionicons name="close" size={12} color={fk.red} />
      </View>
    );
  return (
    <View style={[st.circle, { backgroundColor: fk.amberTint, borderWidth: 2, borderColor: '#F0B429' }]}>
      <Ionicons name="time" size={11} color="#B7791F" />
    </View>
  );
}

const NOTE: Record<'amber' | 'red' | 'green' | 'grey', { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  amber: { bg: '#FFF4DB', fg: '#9A5B00', icon: 'time-outline' },
  red: { bg: '#FDECEC', fg: '#C8323B', icon: 'alert-circle-outline' },
  green: { bg: '#E3F7E9', fg: '#15803D', icon: 'shield-checkmark-outline' },
  grey: { bg: '#EEF1F8', fg: '#5B6A94', icon: 'information-circle-outline' },
};
function Note({ tone, text }: { tone: keyof typeof NOTE; text: string }) {
  const n = NOTE[tone];
  return (
    <View style={[st.note, { backgroundColor: n.bg }]}>
      <Ionicons name={n.icon} size={16} color={n.fg} />
      <T size={13} w={600} color={n.fg} lh={18} style={st.flex}>
        {text}
      </T>
    </View>
  );
}

function Btn({ label, onPress, primary, grow }: { label: string; onPress: () => void; primary?: boolean; grow?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [st.btn, grow && st.flex, primary ? st.btnPrimary : st.btnOutline, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
    >
      <T size={14} w={800} color={primary ? fk.lime : fk.navy} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  section: { gap: 10, marginTop: 8 },
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, padding: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tile: { width: 40, height: 40, borderRadius: 12, backgroundColor: fk.navy, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logo: { width: 40, height: 40 },
  italic: { fontStyle: 'italic' },
  pill: { height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center' },
  checks: { gap: 10 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  circle: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, alignItems: 'flex-start' },
  btns: { flexDirection: 'row', gap: 8 },
  btn: { height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  btnPrimary: { backgroundColor: fk.navy },
  btnOutline: { borderWidth: 1.5, borderColor: '#DFE4EE', backgroundColor: fk.white },
  link: { alignSelf: 'flex-start' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, padding: 14 },
});

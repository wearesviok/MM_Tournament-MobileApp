import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { PHOTO_POSITION, venuePhoto } from '@/components/live/LiveMatchCard';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PressableScale } from '@/components/ui/Pressable';
import { SportIcon } from '@/components/ui/SportIcon';
import type { Sport } from '@/data/types';
import { modelLabel, orgTypeLabel, REQUEST_STAGES, ROLE_LABEL, sportName } from '@/organise/config';
import type { MyOrganisation, OrgDashboard, OrgTournamentSummary } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { H, sq } from '@/screens/squad/kit';
import { organise } from '@/services/organise';
import { dateLabel, TournamentStatusPill } from './kit';
import { removeLabel } from './RemoveTournament';

const TROPHY = require('../../../assets/images/cards/trophy.png') as number;

/** The lime "+" button of these pages. */
export function PlusBtn({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={hint} hitSlop={4} style={styles.newBtn}>
      <Ionicons name="add" size={18} color={sq.navy} />
      <T size={14} w={800} color={sq.navy}>
        {label}
      </T>
    </PressableScale>
  );
}

/** A new tournament; "Organising as" asks whether it is for you or which organisation. */
export const NewBtn = () => <PlusBtn label="New" hint="New tournament" onPress={() => router.push('/organise/who')} />;

/** The organiser: who runs these tournaments, with the three numbers that matter and, only when there are any, teams waiting. Tapping it (ⓘ, bottom right) opens the organiser's sheet. `onDelete` puts an ✕ on it. */
export function OrganiserCard({ o, onDelete }: { o: MyOrganisation; onDelete?: () => void }) {
  const [d, setD] = useState<OrgDashboard | null>(null);
  const [info, setInfo] = useState(false);
  // No room for the trophy beside a name on the smallest phones.
  const roomy = useWindowDimensions().width >= 350;
  useFocusEffect(
    useCallback(() => {
      organise
        .orgDashboard(o.id)
        .then(setD)
        .catch(() => {});
    }, [o.id]),
  );
  const cells: [string, number | undefined][] = [
    ['Published', d?.published],
    ['Live', d?.live],
    ['Teams in', d?.registeredTeams],
  ];
  const body = (
    <>
      {roomy ? (
        <Image
          source={TROPHY}
          style={[styles.trophy, !onDelete && styles.trophyCorner]}
          contentFit="contain"
          transition={0}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
      <View style={[styles.orgText, onDelete && styles.besideDelete, roomy && (onDelete ? styles.besideBoth : styles.besideTrophy)]}>
        <T size={11.5} w={800} color={sq.lime} em={0.06} upper>
          Organiser
        </T>
        <H size={24} upper={false} color={sq.white}>
          {o.name}
        </H>
        <T size={13} w={500} color={sq.mutedOnNavy} lh={18}>
          {orgTypeLabel(o.type)} · {o.address.city}
          {'\n'}You: {ROLE_LABEL[o.myRole].split(' ·')[0]}
        </T>
      </View>
      {d?.pendingEntries ? (
        <View style={styles.waiting}>
          <Ionicons name="time-outline" size={16} color={sq.lime} />
          <T size={13} w={700} color={sq.white}>
            {d.pendingEntries} {d.pendingEntries === 1 ? 'team' : 'teams'} to approve
          </T>
        </View>
      ) : null}
      <View style={styles.stats}>
        {cells.map(([k, v]) => (
          <View key={k} style={[styles.stat, !roomy && styles.statTall]}>
            <H size={22} color={v ? sq.lime : sq.white}>
              {v ?? '–'}
            </H>
            <T size={13} w={600} color={sq.mutedOnNavy} numberOfLines={1} style={styles.shrink}>
              {k}
            </T>
          </View>
        ))}
        <View style={styles.info}>
          <Ionicons name="information" size={19} color={sq.navy} />
        </View>
      </View>
    </>
  );
  return (
    <View>
      <PressableScale
        onPress={() => setInfo(true)}
        accessibilityRole="button"
        accessibilityLabel={`Organiser ${o.name}, ${cells.map(([k, v]) => `${k} ${v ?? ''}`).join(', ')}`}
        accessibilityHint="Shows the address, contact details and members"
        style={styles.org}
      >
        {body}
      </PressableScale>
      {onDelete ? (
        <PressableScale onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Delete ${o.name}`} hitSlop={8} style={styles.remove}>
          <Ionicons name="close" size={19} color={sq.white} />
        </PressableScale>
      ) : null}
      <OrganiserSheet o={o} visible={info} onClose={() => setInfo(false)} />
    </View>
  );
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

/** What the organiser registered with. Empty ones are left out. */
function OrganiserFacts({ o }: { o: MyOrganisation }) {
  const a = o.address;
  const rep = [o.representative.name, o.representative.designation].filter(Boolean).join(' · ');
  const facts: [keyof typeof Ionicons.glyphMap, string, string][] = [
    ['location', 'Address', [a.line, a.city, a.district !== a.city && a.district, [a.state, a.pin].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['call', 'Phone', o.phone],
    ['mail', 'Email', o.email],
    ['globe', 'Website', o.website],
    ['football', 'Sports', o.sports.map(sportName).join(', ')],
    ['document-text', 'Registration number', o.registrationNumber],
    ['person', 'Representative', rep],
  ];
  return (
    <View style={styles.facts}>
      {facts
        .filter(([, , v]) => v)
        .map(([icon, label, v]) => (
          <View key={label} style={styles.fact} accessible>
            <Ionicons name={icon} size={19} color={sq.navy} style={styles.factIcon} />
            <View style={styles.flex}>
              <T size={12} w={700} color={sq.muted}>
                {label}
              </T>
              <T size={14.5} w={600} color={sq.text} lh={20}>
                {v}
              </T>
            </View>
          </View>
        ))}
    </View>
  );
}

/** Members as circles with their initials. Tapping them opens the page where they are added and removed. */
function MemberCircles({ o, onLeave }: { o: MyOrganisation; onLeave?: () => void }) {
  return (
    <PressableScale
      onPress={() => {
        onLeave?.();
        router.push({ pathname: '/organise/members', params: { orgId: o.id } });
      }}
      accessibilityRole="button"
      accessibilityLabel={`Members: ${o.members.map((m) => m.name).join(', ')}`}
      style={styles.circles}
    >
      {o.members.map((m) => (
        <View key={m.userId} style={styles.member}>
          <View style={styles.circle}>
            <T size={15} w={800} color={sq.lime} maxFontSizeMultiplier={1}>
              {initials(m.name)}
            </T>
          </View>
          <T size={12} w={600} color={sq.text} numberOfLines={1} align="center" style={styles.memberName}>
            {m.name.trim().split(/\s+/)[0]}
          </T>
        </View>
      ))}
    </PressableScale>
  );
}

/** Behind the ⓘ: everything about the organiser at a glance, and its members as circles (tap them to manage). */
function OrganiserSheet({ o, visible, onClose }: { o: MyOrganisation; visible: boolean; onClose: () => void }) {
  const tall = useWindowDimensions().height;
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Organiser">
      <ScrollView style={{ maxHeight: tall * 0.7 }} contentContainerStyle={styles.sheetIn} showsVerticalScrollIndicator={false}>
        <View>
          <H size={22} upper={false}>
            {o.name}
          </H>
          <T size={13} w={500} color={sq.muted} lh={19}>
            {orgTypeLabel(o.type)} · You: {ROLE_LABEL[o.myRole].split(' ·')[0]}
          </T>
        </View>
        <OrganiserFacts o={o} />
        <View style={styles.members}>
          <T size={12} w={700} color={sq.muted}>
            Members · {o.members.length}
          </T>
          <MemberCircles o={o} onLeave={onClose} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

/** What the tournament is waiting for, if anything. */
function noteOf(t: OrgTournamentSummary, ind: boolean): string | null {
  if (t.withdrawal) return 'Asked to withdraw: waiting for Mera Maidaan';
  if (t.status === 'withdrawn') return null;
  if (t.status === 'draft') return `Step ${Math.min(3, Math.max(1, t.lastStep))} of 3`;
  if (t.status === 'changes_required') return t.reviewNote ? `MM: ${t.reviewNote}` : null;
  if (t.changesPendingReview) return 'Changes waiting for MM review';
  if (ind && t.stage) return `${modelLabel(t.model)} · ${REQUEST_STAGES.find((x) => x.id === t.stage)?.label}`;
  if (t.status === 'approved') return 'Approved by MM: ready to publish';
  return null;
}

const isIndividual = (t: OrgTournamentSummary) => t.organiserKind === 'individual';
const edits = (t: OrgTournamentSummary) => t.status === 'draft' || (t.status === 'changes_required' && !isIndividual(t));
const manages = (t: OrgTournamentSummary) => t.status === 'published' && !isIndividual(t);
/** Its form while you still work on it, its control page once published, else where it stands with Mera Maidaan. */
export const openTournament = (t: OrgTournamentSummary) =>
  edits(t)
    ? router.push({ pathname: '/organise/new', params: { id: t.id } })
    : router.push({ pathname: manages(t) ? '/organise/manage/[id]' : '/organise/tournament/[id]', params: { id: t.id } });

/** `onRemove` puts an ✕ on it: deletes a draft, or asks Mera Maidaan to withdraw it (RemoveTournamentSheet). */
export function TournamentCard({ t, onRemove }: { t: OrgTournamentSummary; onRemove?: () => void }) {
  const remove = onRemove ? removeLabel(t) : null;
  const action = edits(t) ? 'Continue' : manages(t) ? 'Manage' : 'View';
  const note = noteOf(t, isIndividual(t));
  const sport = t.sport as Sport;
  return (
    <View>
      <PressableScale
        onPress={() => openTournament(t)}
        accessibilityRole="button"
        accessibilityLabel={[t.name, sportName(t.sport), dateLabel(t.startDate), t.venueName, t.status, note, action].filter(Boolean).join(', ')}
        style={styles.trn}
      >
        <Image source={venuePhoto(sport)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={PHOTO_POSITION} transition={0} />
        <View style={[StyleSheet.absoluteFill, styles.shade]} />
        <View style={styles.trnTop}>
          <TournamentStatusPill s={t.status} phase={t.phase} />
          <View style={[styles.sport, remove && styles.besideRemove]}>
            <SportIcon sport={sport} size={18} color="onNavy" />
          </View>
        </View>
        <View style={styles.trnBottom}>
          <View style={styles.trnText}>
            <H size={21} upper={false} color={sq.white}>
              {t.name}
            </H>
            <View style={styles.meta}>
              <Meta icon="calendar-outline">{dateLabel(t.startDate)}</Meta>
              {t.venueName ? <Meta icon="location-outline">{t.venueName}</Meta> : null}
            </View>
            {note ? (
              <T size={12.5} w={700} color={sq.lime} lh={17} numberOfLines={2}>
                {note}
              </T>
            ) : null}
          </View>
          <View style={styles.go}>
            <T size={13} w={800} color={sq.navy}>
              {action}
            </T>
            <Ionicons name="chevron-forward" size={15} color={sq.navy} />
          </View>
        </View>
      </PressableScale>
      {remove ? (
        <PressableScale onPress={onRemove} accessibilityRole="button" accessibilityLabel={remove} hitSlop={8} style={styles.removeTrn}>
          <Ionicons name="close" size={19} color={sq.white} />
        </PressableScale>
      ) : null}
    </View>
  );
}

function Meta({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: ReactNode }) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={15} color={sq.lime} />
      <T size={13} w={600} color={sq.white} numberOfLines={1} style={styles.shrink}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  newBtn: { height: 40, borderRadius: 20, backgroundColor: sq.lime, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 13, paddingRight: 17 },
  org: { borderRadius: 20, overflow: 'hidden', padding: 18, backgroundColor: sq.navy, backgroundImage: 'linear-gradient(120deg, #0B1633 45%, #1B2C63 100%)' },
  trophy: { position: 'absolute', right: 58, top: 16, width: 80, height: 85 },
  trophyCorner: { right: 18 },
  info: { width: 32, height: 32, borderRadius: 16, backgroundColor: sq.grey, alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', right: 12, top: 12, width: 32, height: 32, borderRadius: 16, backgroundColor: sq.white12, alignItems: 'center', justifyContent: 'center' },
  orgText: { gap: 4, minHeight: 90 },
  // Keeps a long name clear of the trophy; its foot ends above the line under it.
  besideTrophy: { paddingRight: 90 },
  besideBoth: { paddingRight: 126 },
  besideDelete: { paddingRight: 36 },
  stats: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 13, marginTop: 4, gap: 8 },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  // The number above its word on the smallest phones.
  statTall: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: sq.white12,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  sheetIn: { gap: 16, paddingBottom: 8 },
  facts: { backgroundColor: sq.page, borderRadius: 14, padding: 14, gap: 14 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  factIcon: { marginTop: 2 },
  members: { gap: 10 },
  circles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  member: { width: 58, alignItems: 'center', gap: 5 },
  memberName: { width: 58 },
  circle: { width: 48, height: 48, borderRadius: 24, backgroundColor: sq.navy, alignItems: 'center', justifyContent: 'center' },
  trn: { minHeight: 136, borderRadius: 20, overflow: 'hidden', backgroundColor: sq.navy, padding: 14, paddingTop: 12, justifyContent: 'space-between', gap: 12 },
  shade: { backgroundImage: 'linear-gradient(180deg, rgba(11,22,51,0.25) 0%, rgba(11,22,51,0.45) 35%, rgba(11,22,51,0.96) 100%)' },
  trnTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sport: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  besideRemove: { marginRight: 42 },
  removeTrn: { position: 'absolute', right: 14, top: 12, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  trnBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  trnText: { flex: 1, minWidth: 0, gap: 5 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  go: { height: 34, borderRadius: 17, backgroundColor: sq.lime, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 14, paddingRight: 9 },
});

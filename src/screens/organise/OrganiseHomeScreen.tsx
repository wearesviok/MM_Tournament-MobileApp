import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { ORG_CAN_PREPARE } from '@/organise/config';
import { arrangeTournaments, canAddOrganisation, inMyAccount } from '@/organise/rules';
import type { MyOrganisation, OrgTournamentSummary } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, EmptyNote, ErrorNote, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useLoginGate } from '@/state/loginGate';
import { useOrganiseSession } from './kit';
import { NewBtn, OrganiserCard, TournamentCard } from './organiserParts';
import { RemoveTournamentSheet } from './RemoveTournament';
import { OrganiseStart } from './StartScreen';

/**
 * /organise: the start page (board TStart) until you have a tournament; then your tournaments (your own requests as
 * an individual, and each organisation's). "New" opens "Organising as". Design A (owner's pick, Dec 2026): a navy card
 * names the organiser (tap it, ⓘ: its full details and members), then a photo card per tournament.
 * A verified organisation and its tournaments live in My Account › My Organisation instead, so they are left out here.
 */
export function OrganiseHomeScreen() {
  const dockSpace = useTabBarSpace();
  const { requireAuth } = useLoginGate();
  const { me, hydrated } = useOrganiseSession();
  const [orgs, setOrgs] = useState<MyOrganisation[] | null>(null);
  const [trns, setTrns] = useState<OrgTournamentSummary[]>([]);
  const [removing, setRemoving] = useState<OrgTournamentSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const meId = me?.id ?? null;

  const load = useCallback(() => {
    if (!meId) return;
    setError(null);
    Promise.all([organise.myOrganisations(), organise.listOrgTournaments()])
      .then(([o, t]) => {
        setOrgs(o);
        setTrns(t);
      })
      .catch((e) => setError(errorText(e)));
  }, [meId]);
  useFocusEffect(load);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/tournaments'));
  const waiting = (orgs ?? []).filter((o) => !inMyAccount(o));
  const rest = arrangeTournaments(trns.filter((t) => t.organiserKind === 'individual' || waiting.some((o) => o.id === t.orgId)));
  if (me && !error && orgs && rest.length === 0) return <OrganiseStart onBack={back} />;
  const mine = rest.filter((t) => t.organiserKind === 'individual');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title="Organise" sub="Run verified tournaments on Mera Maidaan" onBack={back} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]}>
        {!hydrated ? (
          <Loading />
        ) : !me ? (
          <EmptyNote
            title="Sign in to organise"
            body="Organisations, venues and tournaments belong to a Mera Maidaan account."
            action="Sign in"
            onAction={() => requireAuth('createTournament')}
          />
        ) : error ? (
          <ErrorNote text={error} onRetry={load} />
        ) : !orgs ? (
          <Loading />
        ) : (
          <>
            {mine.length ? (
              <View style={styles.stack}>
                <SectionLabel right={<NewBtn />}>Your requests · MM Managed</SectionLabel>
                {mine.map((t) => (
                  <TournamentCard key={t.id} t={t} onRemove={() => setRemoving(t)} />
                ))}
              </View>
            ) : null}
            {waiting.map((o) => (
              <OrgBlock key={o.id} o={o} trns={rest.filter((t) => t.orgId === o.id)} onRemove={setRemoving} />
            ))}
            {waiting.length && canAddOrganisation(orgs) ? (
              <Btn kind="ghost" icon="add" label="Register another organisation" onPress={() => router.push('/organise/register')} />
            ) : null}
          </>
        )}
      </ScrollView>
      <RemoveTournamentSheet t={removing} onClose={() => setRemoving(null)} onDone={load} />
      <AppDock />
    </View>
  );
}

function OrgBlock({ o, trns, onRemove }: { o: MyOrganisation; trns: OrgTournamentSummary[]; onRemove: (t: OrgTournamentSummary) => void }) {
  const canEdit = o.permissions.includes('manage_org');
  const canCreate = o.permissions.includes('create_tournament');
  // Verification status lives in Profile › Organiser accounts; this block is about the organisation's tournaments.
  const unfinished = o.status === 'not_submitted';
  const canPrepare = ORG_CAN_PREPARE.includes(o.status);
  return (
    <View style={styles.stack}>
      <OrganiserCard o={o} />
      {unfinished && canEdit ? <Btn icon="create-outline" label="Complete details" onPress={() => router.push({ pathname: '/organise/register', params: { id: o.id } })} /> : null}
      <View style={styles.section}>
        <SectionLabel right={<NewBtn />}>Tournaments</SectionLabel>
      </View>
      {canCreate && !canPrepare ? (
        <Pressable onPress={() => router.push('/profile')} accessibilityRole="link" hitSlop={6}>
          <T size={13} w={700} color={sq.navy} lh={18}>
            {unfinished ? `Finish registering ${o.name} to create tournaments.` : `New tournaments for ${o.name} are paused.`} See Profile
          </T>
        </Pressable>
      ) : null}
      {trns.length === 0 && canPrepare ? <EmptyNote title="No tournaments yet" body="Create one: it saves as a draft until you submit it for MM approval." /> : null}
      {trns.map((t) => (
        <TournamentCard key={t.id} t={t} onRemove={() => onRemove(t)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 18 },
  stack: { gap: 12 },
  section: { marginTop: 6 },
});

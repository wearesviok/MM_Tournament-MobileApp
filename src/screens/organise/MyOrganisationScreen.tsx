import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { canAddOrganisation, holdsOrganisation, inMyAccount } from '@/organise/rules';
import type { MyOrganisation, OrgTournamentSummary } from '@/organise/types';
import { ConfirmSheet, type Confirm } from '@/screens/account/pageParts';
import { T } from '@/screens/onboarding/kit';
import { EmptyNote, ErrorNote, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { useOrganiseSession } from './kit';
import { MemberCircles, NewBtn, OrganiserCard, OrganiserFacts, openTournament, TournamentCard } from './organiserParts';

/**
 * My Account › My Organisation: each organisation Mera Maidaan has verified, with the tournaments it organised, what it
 * registered with and its members. Names on top switch between several. Without a verified one there is nothing to show
 * here: /organise then has the start page, or the tournaments still waiting.
 */
export function MyOrganisationScreen() {
  const dockSpace = useTabBarSpace();
  const toast = useToast();
  const { isGuest } = useSession();
  const { me, hydrated } = useOrganiseSession();
  const [orgs, setOrgs] = useState<MyOrganisation[] | null>(null);
  const [trns, setTrns] = useState<OrgTournamentSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [ask, setAsk] = useState<Confirm | null>(null);
  const meId = me?.id ?? null;

  const load = useCallback(async () => {
    if (!meId) return;
    try {
      const [o, t] = await Promise.all([organise.myOrganisations(), organise.listOrgTournaments()]);
      setOrgs(o);
      setTrns(t);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [meId]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  const mine = (orgs ?? []).filter(inMyAccount);
  const o = mine.find((x) => x.id === picked) ?? mine[0];
  if (hydrated && isGuest) return <Redirect href="/profile" />;
  if (orgs && !error && !o) return <Redirect href="/organise" />;
  const list = trns.filter((t) => t.orgId === o?.id);
  const more = !!orgs && canAddOrganisation(orgs);

  const askDelete = (org: MyOrganisation) => {
    const held = list.find(holdsOrganisation);
    setAsk(
      held
        ? {
            title: `You can’t delete ${org.name} yet`,
            body: held.status === 'published' ? `${held.name} has to finish first, because teams can be in it.` : `${held.name} is with Mera Maidaan. It has to finish first.`,
            action: 'Open it',
            cancel: 'Close',
            run: () => openTournament(held),
          }
        : {
            title: `Delete ${org.name}?`,
            body: 'Its details, documents, members and drafts are removed. This can’t be undone. Players keep the results of finished tournaments.',
            action: 'Delete',
            cancel: 'Keep it',
            danger: true,
            run: async () => {
              try {
                await organise.deleteOrganisation(org.id);
                toast.show(`${org.name} deleted`);
                if (mine.length > 1) {
                  setPicked(null);
                  await load();
                } else back();
              } catch (e) {
                toast.show(errorText(e));
              }
            },
          },
    );
  };

  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <SubHeader title={mine.length > 1 ? 'My Organisations' : 'My Organisation'} sub="What you organise and registered" onBack={back} />
      <ScrollView contentContainerStyle={[st.body, { paddingBottom: dockSpace }]}>
        {error ? (
          <ErrorNote text={error} onRetry={load} />
        ) : !o ? (
          <Loading />
        ) : (
          <>
            {mine.length > 1 || more ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.chipsOut} contentContainerStyle={st.chips}>
                {mine.map((x) => (
                  <Chip key={x.id} label={x.name} on={x.id === o.id} onPress={() => setPicked(x.id)} />
                ))}
                {more ? <Chip label="Add organisation" add onPress={() => router.push('/organise/register')} /> : null}
              </ScrollView>
            ) : null}
            <OrganiserCard key={o.id} o={o} plain />
            <SectionLabel right={o.permissions.includes('create_tournament') ? <NewBtn /> : undefined}>Tournaments organised</SectionLabel>
            {list.length ? list.map((t) => <TournamentCard key={t.id} t={t} />) : <EmptyNote title="No tournaments yet" body="The ones you organise show up here." />}
            <View style={st.gap} />
            <SectionLabel>Registered details</SectionLabel>
            <OrganiserFacts o={o} onPage />
            <View style={st.gap} />
            <SectionLabel>{`Members · ${o.members.length}`}</SectionLabel>
            <MemberCircles o={o} />
            {o.myRole === 'owner' ? (
              <Pressable onPress={() => askDelete(o)} accessibilityRole="button" style={({ pressed }) => [st.delete, pressed && st.pressed]}>
                <Ionicons name="trash-outline" size={18} color={sq.red} />
                <T size={15} w={800} color={sq.red}>
                  Delete organisation
                </T>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
      <AppDock />
      <ConfirmSheet ask={ask} onClose={() => setAsk(null)} />
    </View>
  );
}

function Chip({ label, on, add, onPress }: { label: string; on?: boolean; add?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={add ? undefined : { selected: !!on }}
      style={({ pressed }) => [st.chip, on && st.chipOn, pressed && st.pressed]}
    >
      {add ? <Ionicons name="add" size={17} color={sq.navy} /> : null}
      <T size={13.5} w={700} color={on ? sq.lime : sq.text} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 14 },
  chipsOut: { marginHorizontal: -18, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 18 },
  chip: { minHeight: 40, maxWidth: 240, borderRadius: 20, paddingHorizontal: 15, backgroundColor: sq.white, flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipOn: { backgroundColor: sq.navy },
  gap: { height: 4 },
  delete: { minHeight: 48, marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { opacity: 0.7 },
});

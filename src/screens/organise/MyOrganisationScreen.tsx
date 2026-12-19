import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { ALL_TOURNAMENTS, arrangeTournaments, canAddOrganisation, holdsOrganisation, inMyAccount, isFiltered } from '@/organise/rules';
import type { MyOrganisation, OrgTournamentSummary } from '@/organise/types';
import { ConfirmSheet, type Confirm } from '@/screens/account/pageParts';
import { T } from '@/screens/onboarding/kit';
import { EmptyNote, ErrorNote, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { useOrganiseSession } from './kit';
import { NewBtn, OrganiserCard, openTournament, PlusBtn, TournamentCard } from './organiserParts';
import { RemoveTournamentSheet } from './RemoveTournament';
import { FilterBtn, filterText, TournamentFilterSheet } from './TournamentFilterSheet';

/**
 * My Account › My Organisation: each organisation Mera Maidaan has verified, with the tournaments it organised. Its card
 * holds the rest: ⓘ what it registered with and its members, ✕ deleting it. Names on top switch between several. Without a verified one there is nothing to show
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
  const [filter, setFilter] = useState(ALL_TOURNAMENTS);
  const [sheet, setSheet] = useState(false);
  const [removing, setRemoving] = useState<OrgTournamentSummary | null>(null);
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
  const shown = arrangeTournaments(list, filter);
  const on = isFiltered(filter);
  const pick = (id: string | null) => {
    setPicked(id);
    setFilter(ALL_TOURNAMENTS); // Another organisation has other sports and dates.
  };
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
                  pick(null);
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
              <View style={st.top}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.chipsOut} contentContainerStyle={st.chips}>
                  {mine.map((x) => (
                    <Chip key={x.id} label={x.name} on={x.id === o.id} onPress={() => x.id !== o.id && pick(x.id)} />
                  ))}
                </ScrollView>
                {more ? <PlusBtn label="Add" hint="Add organisation" onPress={() => router.push('/organise/register')} /> : null}
              </View>
            ) : null}
            <OrganiserCard key={o.id} o={o} onDelete={o.myRole === 'owner' ? () => askDelete(o) : undefined} />
            <SectionLabel
              right={
                <View style={st.actions}>
                  {list.length > 1 || on ? <FilterBtn on={on} onPress={() => setSheet(true)} /> : null}
                  {o.permissions.includes('create_tournament') ? <NewBtn /> : null}
                </View>
              }
            >
              Tournaments
            </SectionLabel>
            {on ? (
              <View style={st.chosen}>
                <T size={13} w={600} color={sq.muted} style={st.flex}>
                  {filterText(filter)}
                </T>
                <Pressable onPress={() => setFilter(ALL_TOURNAMENTS)} accessibilityRole="button" accessibilityLabel="Clear sort and filter" hitSlop={12}>
                  <T size={13} w={800} color={sq.navy}>
                    Clear
                  </T>
                </Pressable>
              </View>
            ) : null}
            {shown.map((t) => (
              <TournamentCard key={t.id} t={t} onRemove={() => setRemoving(t)} />
            ))}
            {shown.length ? null : list.length ? (
              <EmptyNote title="No tournaments match" body="Change the dates or sport." />
            ) : (
              <EmptyNote title="No tournaments yet" body="The ones you organise show up here." />
            )}
          </>
        )}
      </ScrollView>
      <AppDock />
      <TournamentFilterSheet visible={sheet} list={list} value={filter} onApply={setFilter} onClose={() => setSheet(false)} />
      <RemoveTournamentSheet t={removing} onClose={() => setRemoving(null)} onDone={load} />
      <ConfirmSheet ask={ask} onClose={() => setAsk(null)} />
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [st.chip, on && st.chipOn, pressed && st.pressed]}>
      <T size={13.5} w={700} color={on ? sq.lime : sq.text} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  chipsOut: { flex: 1, marginLeft: -18 },
  chips: { gap: 8, paddingLeft: 18 },
  chip: { minHeight: 40, maxWidth: 240, borderRadius: 20, paddingHorizontal: 15, backgroundColor: sq.white, flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipOn: { backgroundColor: sq.navy },
  pressed: { opacity: 0.7 },
});

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isPast, type MyTournamentRow } from '@/organise/myTournaments';
import { T } from '@/screens/onboarding/kit';
import { fk } from '@/screens/organise/flowKit';
import { EmptyNote, ErrorNote, Loading, SubHeader } from '@/screens/squad/kit';
import { loadMyTournaments } from '@/services/myTournaments';
import { useOnNotification } from '@/services/notifyCenter';
import { RowsCard } from './parts';

type Filter = 'all' | 'organising' | 'playing';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['organising', 'Organising'],
  ['playing', 'Playing'],
];
const asFilter = (v?: string): Filter => (v === 'organising' || v === 'playing' ? v : 'all');

/** /profile/tournaments ("See all"): All · Organising · Playing, grouped Upcoming / Past, pull to refresh. */
export function MyTournamentsAllScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState<Filter>(asFilter(params.filter));
  const [rows, setRows] = useState<MyTournamentRow[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      loadMyTournaments()
        .then((r) => {
          setRows(r);
          setError(false);
        })
        .catch(() => setError(true)),
    [],
  );
  useFocusEffect(useCallback(() => void load(), [load]));
  useOnNotification(useCallback(() => void load(), [load]));
  const refresh = () => {
    setRefreshing(true);
    load().finally(() => setRefreshing(false));
  };

  const shown = (rows ?? []).filter((r) => filter === 'all' || (filter === 'organising' ? r.role === 'organiser' : r.role === 'player'));
  const upcoming = shown.filter((r) => !isPast(r));
  const past = shown.filter(isPast);

  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <SubHeader title="My tournaments" onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
      <ScrollView
        contentContainerStyle={[st.body, { paddingBottom: insets.bottom + 32 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={fk.blue} colors={[fk.blue]} />}
      >
        <View style={st.chips} accessibilityRole="tablist">
          {FILTERS.map(([id, label]) => {
            const on = filter === id;
            return (
              <Pressable key={id} onPress={() => setFilter(id)} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} style={[st.chip, on && st.chipOn]}>
                <T size={14} w={800} color={on ? fk.lime : fk.navy}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
        {error && !rows ? (
          <ErrorNote text="Couldn’t load your tournaments." onRetry={load} />
        ) : !rows ? (
          <Loading />
        ) : !shown.length ? (
          <EmptyNote
            title="No tournaments yet"
            body={filter === 'organising' ? 'Tournaments you organise show up here.' : filter === 'playing' ? 'Tournaments you or your team play in show up here.' : undefined}
            action={filter === 'organising' ? 'Organise' : 'Find one'}
            onAction={() => router.push(filter === 'organising' ? '/organise' : '/(tabs)/tournaments')}
          />
        ) : (
          <>
            {upcoming.length ? <Group title="Upcoming" rows={upcoming} /> : null}
            {past.length ? <Group title="Past" rows={past} /> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Group({ title, rows }: { title: string; rows: MyTournamentRow[] }) {
  return (
    <View style={st.group}>
      <T size={12} w={800} color={fk.label} em={0.1} upper accessibilityRole="header">
        {title}
      </T>
      <RowsCard rows={rows} />
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  body: { padding: 18, gap: 18 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { height: 38, paddingHorizontal: 16, borderRadius: 19, borderWidth: 1.5, borderColor: fk.border, backgroundColor: fk.white, justifyContent: 'center' },
  chipOn: { backgroundColor: fk.navy, borderColor: fk.navy },
  group: { gap: 10 },
});

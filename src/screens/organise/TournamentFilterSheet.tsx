import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PressableScale } from '@/components/ui/Pressable';
import { sportName } from '@/organise/config';
import { ALL_TOURNAMENTS, arrangeTournaments, isFiltered, type TournamentFilter } from '@/organise/rules';
import type { OrgTournamentSummary } from '@/organise/types';
import { DateField } from '@/screens/challenges/DateField';
import { T } from '@/screens/onboarding/kit';
import { Btn, sq } from '@/screens/squad/kit';
import { dayLabel } from '@/services/challengeBrowse';

/** The round button that opens the sheet; navy with lime while something is chosen. */
export function FilterBtn({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={on ? 'Sort and filter, on' : 'Sort and filter'} hitSlop={4} style={[st.btn, on && st.btnOn]}>
      <Ionicons name="options-outline" size={20} color={on ? sq.lime : sq.navy} />
    </PressableScale>
  );
}

/** "Football · 1 Jan 2027 to 31 Jan 2027 · Oldest first" */
export const filterText = (f: TournamentFilter) =>
  [f.sports.map(sportName).join(', '), f.from && f.to && (f.from === f.to ? dayLabel(f.from) : `${dayLabel(f.from)} to ${dayLabel(f.to)}`), f.order === 'oldest' && 'Oldest first']
    .filter(Boolean)
    .join(' · ');

/** Sort and filter an organiser's tournaments: newest or oldest added, the days they are played, and sport. */
export function TournamentFilterSheet({
  visible,
  list,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  list: OrgTournamentSummary[];
  value: TournamentFilter;
  onApply: (f: TournamentFilter) => void;
  onClose: () => void;
}) {
  const tall = useWindowDimensions().height;
  const [f, setF] = useState(value);
  // Start from what is on the page each time it opens.
  const [was, setWas] = useState(visible);
  if (visible !== was) {
    setWas(visible);
    if (visible) setF(value);
  }
  const sports = [...new Set(list.map((t) => t.sport))];
  const days = list
    .flatMap((t) => [t.startDate, t.endDate])
    .filter(Boolean)
    .sort();
  const first = days[0];
  const last = days[days.length - 1];
  const n = arrangeTournaments(list, f).length;
  const toggle = (s: string) => setF({ ...f, sports: f.sports.includes(s) ? f.sports.filter((x) => x !== s) : [...f.sports, s] });
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Sort and filter">
      <ScrollView style={{ maxHeight: tall * 0.55 }} contentContainerStyle={st.in} showsVerticalScrollIndicator={false}>
        <Group label="Sort">
          <Pick label="Newest first" on={f.order === 'newest'} onPress={() => setF({ ...f, order: 'newest' })} />
          <Pick label="Oldest first" on={f.order === 'oldest'} onPress={() => setF({ ...f, order: 'oldest' })} />
        </Group>
        {first && last ? (
          <View style={st.group}>
            <Group label="Tournament dates">
              <Pick label="All dates" on={!f.from} onPress={() => setF({ ...f, from: null, to: null })} />
              <Pick label="Choose dates" on={!!f.from} onPress={() => !f.from && setF({ ...f, from: first, to: last })} />
            </Group>
            {f.from && f.to ? (
              <View style={st.range}>
                {/* Moving one end past the other takes the other along. */}
                <DateField label="From" value={f.from} min={first} max={last} onChange={(d) => setF((x) => ({ ...x, from: d, to: x.to && x.to > d ? x.to : d }))} />
                <DateField label="To" value={f.to} min={first} max={last} onChange={(d) => setF((x) => ({ ...x, to: d, from: x.from && x.from < d ? x.from : d }))} />
              </View>
            ) : null}
          </View>
        ) : null}
        <Group label="Sport">
          <Pick label="All sports" on={!f.sports.length} onPress={() => setF({ ...f, sports: [] })} />
          {sports.map((s) => (
            <Pick key={s} label={sportName(s)} on={f.sports.includes(s)} onPress={() => toggle(s)} />
          ))}
        </Group>
      </ScrollView>
      <View style={st.foot}>
        <Btn
          label={n ? `Show ${n} ${n === 1 ? 'tournament' : 'tournaments'}` : 'No tournaments match'}
          disabled={!n}
          onPress={() => {
            onApply(f);
            onClose();
          }}
        />
        {isFiltered(f) ? (
          <Pressable onPress={() => setF(ALL_TOURNAMENTS)} accessibilityRole="button" style={st.clear}>
            <T size={14} w={700} color={sq.navy}>
              Clear all
            </T>
          </Pressable>
        ) : null}
      </View>
    </BottomSheet>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={st.group}>
      <T size={13} w={700} color={sq.muted} accessibilityRole="header">
        {label}
      </T>
      <View style={st.picks}>{children}</View>
    </View>
  );
}

function Pick({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [st.pick, on && st.pickOn, pressed && st.pressed]}>
      <T size={14} w={700} color={on ? sq.lime : sq.text}>
        {label}
      </T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: sq.white, alignItems: 'center', justifyContent: 'center' },
  btnOn: { backgroundColor: sq.navy },
  in: { gap: 20, paddingBottom: 6 },
  group: { gap: 10 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pick: { minHeight: 42, borderRadius: 21, paddingHorizontal: 16, backgroundColor: sq.grey, alignItems: 'center', justifyContent: 'center' },
  pickOn: { backgroundColor: sq.navy },
  range: { flexDirection: 'row', gap: 10 },
  foot: { marginTop: 16, gap: 4 },
  clear: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});

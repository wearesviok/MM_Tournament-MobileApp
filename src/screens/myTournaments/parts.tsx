import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { MY_STATUS, rowHref, rowSub, type MyTournamentRow } from '@/organise/myTournaments';
import { T } from '@/screens/onboarding/kit';
import { fk } from '@/screens/organise/flowKit';

/** Row divider and card border (boards TProfileOrg, TProfileOrgOk). */
export const mt = { divider: '#EEF1F6', border: '#E3E8F2' } as const;

/** ORG (I organise it) or PLAY (I or my team play in it). */
function RoleTile({ role }: { role: MyTournamentRow['role'] }) {
  const org = role === 'organiser';
  return (
    <View style={[st.tile, { backgroundColor: org ? fk.navy : fk.note }]}>
      <T size={11} w={800} color={org ? fk.lime : fk.blue} em={0.06}>
        {org ? 'ORG' : 'PLAY'}
      </T>
    </View>
  );
}

export function StatusPill({ s }: { s: MyTournamentRow['status'] }) {
  const p = MY_STATUS[s];
  return (
    <View style={[st.pill, { backgroundColor: p.bg }]}>
      <T size={11} w={800} color={p.fg} numberOfLines={1}>
        {p.label}
      </T>
    </View>
  );
}

/** One tournament: role tile, name, "Organising · 9–10 Jan" / "Playing · <team>", status. Opens the right screen. */
export function MyTournamentItem({ r, divider }: { r: MyTournamentRow; divider?: boolean }) {
  const sub = rowSub(r);
  return (
    <Pressable
      onPress={() => router.push(rowHref(r) as never)}
      accessibilityRole="button"
      accessibilityLabel={`${r.name}. ${sub}. ${MY_STATUS[r.status].label}`}
      style={({ pressed }) => [st.row, divider && st.divider, pressed && st.pressed]}
    >
      <RoleTile role={r.role} />
      <View style={st.flex}>
        <T size={15} w={800} color={fk.navy} numberOfLines={1}>
          {r.name}
        </T>
        <T size={13} w={600} color={fk.meta} numberOfLines={1}>
          {sub}
        </T>
      </View>
      <StatusPill s={r.status} />
    </Pressable>
  );
}

/** The white card the rows sit in. */
export function RowsCard({ rows }: { rows: MyTournamentRow[] }) {
  return (
    <View style={st.card}>
      {rows.map((r, i) => (
        <MyTournamentItem key={`${r.role}-${r.id}`} r={r} divider={i > 0} />
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: mt.border, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 64 },
  divider: { borderTopWidth: 1, borderTopColor: mt.divider },
  pressed: { opacity: 0.75 },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  pill: { height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center', maxWidth: 120 },
});

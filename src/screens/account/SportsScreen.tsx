import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { makePrimary, type Availability, type DayPart, type Place, type SkillLevel, type SportEntry, type SportsProfile } from '@/account/details';
import { fill } from '@/account/format';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PickleballGlyph } from '@/components/ui/SportIcon';
import { ACTIVE_CATALOG, asAppSport, catalogById } from '@/data/sportsCatalog';
import type { Sport } from '@/data/types';
import { useT } from '@/i18n';
import { loadSportsProfile, saveSportsProfile } from '@/services/account';
import type { SessionUser } from '@/services/auth.model';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, Divider, EmptyBlock, KVRow, Pill, SectionHead, usePageLoad, usePopup, type RNView } from './kit';

const LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'professional'];
const PARTS: DayPart[] = ['morning', 'afternoon', 'evening'];
const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const KMS = [2, 5, 10, 20];

export const sportLabel = (id: string) => catalogById(id)?.name ?? id;

export function SportGlyph({ id, size = 22, color = ac.lime }: { id: string; size?: number; color?: string }) {
  const icon = catalogById(id)?.icon ?? 'trophy-outline';
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {icon === 'pickleball' ? <PickleballGlyph size={size} color={color} /> : <MaterialCommunityIcons name={icon} size={size} color={color} />}
    </View>
  );
}

/** My Account › My Sports (board "Account · My Sports"). Uses the sports catalog. */
export function SportsScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const load = usePageLoad(`sports:${user.id}`, () => loadSportsProfile(user));
  const [local, setLocal] = useState<SportsProfile | null>(null);
  const p = local ?? load.data;
  return (
    <AccountPage title={dict.account.sports.title} load={load}>
      {p ? <Body p={p} user={user} onChange={setLocal} /> : null}
    </AccountPage>
  );
}

function Body({ p, user, onChange }: { p: SportsProfile; user: SessionUser; onChange: (p: SportsProfile) => void }) {
  const { dict } = useT();
  const A = dict.account;
  const S = A.sports;
  const toast = useToast();
  const { completeProfile } = useSession();
  const pop = usePopup<'add' | 'when' | 'where'>();

  const commit = async (next: SportsProfile) => {
    const before = p;
    onChange(next);
    try {
      await saveSportsProfile(user, next);
      // Keep the app's own sports (Home filters, header) in the same order.
      const appSports = next.sports.map((s) => ({ s, a: asAppSport(s.sport) })).filter((x): x is { s: SportEntry; a: Sport } => !!x.a);
      completeProfile({ ...user, sports: appSports.map(({ s, a }) => ({ sport: a, position: s.position })) });
    } catch {
      onChange(before);
      toast.show(A.couldNotSave);
    }
  };

  const dayText = (d: (typeof DAYS)[number]) => {
    const parts = p.availability[d] ?? [];
    return parts.length === 3 ? S.allDay : parts.map((x) => S.dayParts[x]).join(', ');
  };
  const freeDays = DAYS.filter((d) => (p.availability[d] ?? []).length);

  return (
    <>
      {p.sports.length === 0 ? (
        <EmptyBlock icon="trophy-outline" title={S.empty} sub={S.emptySub} />
      ) : (
        p.sports.map((s, i) => (
          <Card key={s.sport} pad>
            <View style={st.sportHead}>
              <View style={st.sportIcon}>
                <SportGlyph id={s.sport} />
              </View>
              <AT size={18} w={800} style={st.flex}>
                {sportLabel(s.sport)}
              </AT>
              <Pill kind={i === 0 ? 'approved' : 'muted'} label={i === 0 ? S.primary : S.secondary} />
            </View>
            <View style={st.rows}>
              <KVRow label={S.position} value={s.position || A.notSet} muted={!s.position} />
              <KVRow label={S.level} value={s.level ? S.levels[s.level] : A.notSet} muted={!s.level} />
              <KVRow label={S.format} value={s.format || A.notSet} muted={!s.format} last />
            </View>
            <View style={st.sportBtns}>
              {i > 0 ? <Btn label={S.makePrimary} onPress={() => commit({ ...p, sports: makePrimary(p.sports, s.sport) })} kind="tint" small style={st.flex} /> : null}
              <Btn
                label={S.remove}
                a11y={fill(S.removeA11y, { sport: sportLabel(s.sport) })}
                onPress={() => commit({ ...p, sports: p.sports.filter((x) => x.sport !== s.sport) })}
                kind="outline"
                small
                style={st.flex}
              />
            </View>
          </Card>
        ))
      )}
      <Btn ref={pop.opener('add')} label={S.add} icon="add" onPress={() => pop.setOpen('add')} kind="outline" />

      <SectionHead title={S.when} right={<EditLink ref={pop.opener('when')} label={S.editWhen} onPress={() => pop.setOpen('when')} />} />
      <Card>
        {freeDays.length === 0 ? (
          <AT size={14} color={ac.text2} style={st.emptyRow}>
            {S.whenEmpty}
          </AT>
        ) : (
          freeDays.map((d, i) => <KVRow key={d} label={S.daysLong[d]!} value={dayText(d)} last={i === freeDays.length - 1} />)
        )}
      </Card>

      <SectionHead title={S.where} right={<EditLink ref={pop.opener('where')} label={S.editWhere} onPress={() => pop.setOpen('where')} />} />
      <Card>
        {p.places.length === 0 ? (
          <AT size={14} color={ac.text2} style={st.emptyRow}>
            {S.whereEmpty}
          </AT>
        ) : (
          p.places.map((pl, i) => (
            <View key={pl.area}>
              <View style={st.place}>
                <Ionicons name="location-outline" size={18} color={ac.icon} />
                <AT size={15} w={700} style={st.flex}>
                  {pl.area}
                </AT>
                <AT size={13} color={ac.text2}>
                  {fill(S.within, { km: pl.km })}
                </AT>
              </View>
              {i < p.places.length - 1 ? <Divider /> : null}
            </View>
          ))
        )}
      </Card>

      <AddSportSheet
        open={pop.open === 'add'}
        have={p.sports.map((s) => s.sport)}
        onClose={pop.close}
        onAdd={(e) => {
          commit({ ...p, sports: [...p.sports, e] });
          pop.close();
        }}
      />
      <WhenSheet
        open={pop.open === 'when'}
        value={p.availability}
        onClose={pop.close}
        onSave={(availability) => {
          commit({ ...p, availability });
          pop.close();
        }}
      />
      <WhereSheet
        open={pop.open === 'where'}
        value={p.places}
        onClose={pop.close}
        onSave={(places) => {
          commit({ ...p, places });
          pop.close();
        }}
      />
    </>
  );
}

const EditLink = forwardRef<RNView, { label: string; onPress: () => void }>(function EditLink({ label, onPress }, ref) {
  const { dict } = useT();
  return (
    <Pressable ref={ref} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}. ${dict.account.edit.replace('›', '').trim()}`} style={st.edit}>
      <AT size={15} w={700}>
        {dict.account.edit}
      </AT>
    </Pressable>
  );
});

function Choice({ on, label, onPress, role = 'radio' }: { on: boolean; label: string; onPress: () => void; role?: 'radio' | 'checkbox' }) {
  return (
    <Pressable onPress={onPress} accessibilityRole={role} aria-checked={on} style={[st.choice, on ? st.choiceOn : st.choiceOff]}>
      <AT size={14} w={700} color={on ? ac.white : ac.navy}>
        {label}
      </AT>
    </Pressable>
  );
}

function AddSportSheet({ open, have, onClose, onAdd }: { open: boolean; have: string[]; onClose: () => void; onAdd: (e: SportEntry) => void }) {
  const { dict } = useT();
  const S = dict.account.sports;
  const [sport, setSport] = useState<string | null>(null);
  const [level, setLevel] = useState<SkillLevel | null>(null);
  const [position, setPosition] = useState('');
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) {
      setSport(null);
      setLevel(null);
      setPosition('');
    }
  }
  const options = ACTIVE_CATALOG.filter((c) => !have.includes(c.id));
  return (
    <BottomSheet visible={open} onClose={onClose} accessibilityLabel={S.addTitle} swipeToClose>
      <AT size={21} w={800} lh={1.3} accessibilityRole="header">
        {S.addTitle}
      </AT>
      <View style={st.grid} accessibilityRole="radiogroup">
        {options.map((c) => (
          <Choice key={c.id} on={sport === c.id} label={c.name} onPress={() => setSport(c.id)} />
        ))}
      </View>
      <AT size={15} w={800} style={st.sheetLabel}>
        {S.pickLevel}
      </AT>
      <View style={st.grid} accessibilityRole="radiogroup">
        {LEVELS.map((l) => (
          <Choice key={l} on={level === l} label={S.levels[l]} onPress={() => setLevel(l)} />
        ))}
      </View>
      <AT size={15} w={800} style={st.sheetLabel}>
        {S.position}
      </AT>
      <TextInput value={position} onChangeText={setPosition} maxLength={30} accessibilityLabel={S.position} style={st.input} placeholderTextColor={ac.text2} />
      <Btn label={S.add} onPress={() => sport && onAdd({ sport, level: level ?? undefined, position: position.trim() || undefined })} disabled={!sport} style={st.sheetBtn} />
    </BottomSheet>
  );
}

function WhenSheet({ open, value, onClose, onSave }: { open: boolean; value: Availability; onClose: () => void; onSave: (a: Availability) => void }) {
  const { dict } = useT();
  const A = dict.account;
  const S = A.sports;
  const [v, setV] = useState<Availability>(value);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setV(value);
  }
  const toggle = (d: (typeof DAYS)[number], part: DayPart) => {
    const cur = v[d] ?? [];
    const next = cur.includes(part) ? cur.filter((x) => x !== part) : PARTS.filter((x) => x === part || cur.includes(x));
    setV({ ...v, [d]: next });
  };
  return (
    <BottomSheet visible={open} onClose={onClose} accessibilityLabel={S.editWhen} swipeToClose>
      <AT size={21} w={800} lh={1.3} accessibilityRole="header">
        {S.editWhen}
      </AT>
      <View style={st.whenList}>
        {DAYS.map((d) => (
          <View key={d} style={st.whenRow}>
            <AT size={14} w={700} style={st.dayName}>
              {A.weekdaysShort[d]}
            </AT>
            {PARTS.map((part) => {
              const on = (v[d] ?? []).includes(part);
              return (
                <Pressable
                  key={part}
                  onPress={() => toggle(d, part)}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  accessibilityLabel={`${S.daysLong[d]}, ${S.dayParts[part]}`}
                  style={[st.part, on ? st.choiceOn : st.choiceOff]}
                >
                  <AT size={12} w={700} color={on ? ac.white : ac.navy} numberOfLines={1}>
                    {S.dayParts[part]}
                  </AT>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Btn label={A.save} onPress={() => onSave(v)} style={st.sheetBtn} />
    </BottomSheet>
  );
}

function WhereSheet({ open, value, onClose, onSave }: { open: boolean; value: Place[]; onClose: () => void; onSave: (p: Place[]) => void }) {
  const { dict } = useT();
  const A = dict.account;
  const S = A.sports;
  const [list, setList] = useState<Place[]>(value);
  const [area, setArea] = useState('');
  const [km, setKm] = useState(5);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) {
      setList(value);
      setArea('');
    }
  }
  const add = () => {
    const a = area.trim();
    if (!a || list.some((x) => x.area.toLowerCase() === a.toLowerCase())) return;
    setList([...list, { area: a, km }]);
    setArea('');
  };
  return (
    <BottomSheet visible={open} onClose={onClose} accessibilityLabel={S.editWhere} swipeToClose>
      <AT size={21} w={800} lh={1.3} accessibilityRole="header">
        {S.editWhere}
      </AT>
      {list.map((pl) => (
        <View key={pl.area} style={st.place}>
          <AT size={15} w={700} style={st.flex}>
            {pl.area} · {fill(S.within, { km: pl.km })}
          </AT>
          <Pressable onPress={() => setList(list.filter((x) => x !== pl))} accessibilityRole="button" accessibilityLabel={fill(S.removeA11y, { sport: pl.area })} style={st.x}>
            <Ionicons name="close" size={20} color={ac.navy} />
          </Pressable>
        </View>
      ))}
      <TextInput
        value={area}
        onChangeText={setArea}
        onSubmitEditing={add}
        maxLength={40}
        accessibilityLabel={S.area}
        placeholder={S.area}
        placeholderTextColor={ac.text2}
        style={st.input}
      />
      <AT size={15} w={800} style={st.sheetLabel}>
        {S.distance}
      </AT>
      <View style={st.grid} accessibilityRole="radiogroup">
        {KMS.map((k) => (
          <Choice key={k} on={km === k} label={fill(S.within, { km: k })} onPress={() => setKm(k)} />
        ))}
      </View>
      <View style={st.whereBtns}>
        <Btn label={S.add} onPress={add} kind="outline" disabled={!area.trim()} style={st.flex} />
        <Btn label={A.save} onPress={() => onSave(area.trim() ? [...list, { area: area.trim(), km }] : list)} style={st.flex} />
      </View>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  sportHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sportIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  rows: { marginTop: 4 },
  sportBtns: { flexDirection: 'row', gap: 8, marginTop: 8 },
  edit: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 4 },
  emptyRow: { paddingVertical: 16 },
  place: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  choice: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  choiceOn: { backgroundColor: ac.navy },
  choiceOff: { backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border },
  sheetLabel: { marginTop: 16 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: ac.border, paddingHorizontal: 12, fontSize: 16, color: ac.navy, marginTop: 8 },
  sheetBtn: { marginTop: 18, marginBottom: 8 },
  whenList: { gap: 8, marginTop: 12 },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayName: { width: 40 },
  part: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  whereBtns: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 8 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { citiesOf, districtsOf, initialsColorOn, LIME_NAME_COLOR, NAME_COLORS, positionsFor, SQUAD_CATEGORIES, SQUAD_LIMITS, SQUAD_SPORTS, squadSport, STATES, type SquadCategory } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { CreateSquadInput, Recruitment, SquadDetail, SquadLocation, SquadVisibility } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { Btn, Card, Crest, EmptyNote, ErrorNote, H, Loading, OptionSheet, sq, SquadHeader, Toggle, useSquadSession } from './kit';
import { initialsOf } from '@/squad/server/server';

type Form = {
  name: string;
  logo: string | null;
  /** One of the 8 name colours; null = picked for you. */
  color: string | null;
  sport: string | null;
  location: Partial<SquadLocation>;
  category: SquadCategory;
  description: string;
  maxMembers: number;
  visibility: SquadVisibility;
  lookingForPlayers: boolean;
  recruitment: Recruitment;
  requiresApproval: boolean;
  position: string | null;
  required: Record<string, number>;
};

/** Create a squad (the creator becomes its admin) or edit one (admins and captains). */
export function CreateSquadScreen({ editId }: { editId?: string }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  const { isGuest } = useSquadSession();
  const [form, setForm] = useState<Form>({
    name: '',
    logo: null,
    color: null,
    sport: null,
    location: { state: 'Kerala', district: 'Ernakulam' },
    category: 'Open',
    description: '',
    maxMembers: 0,
    visibility: 'public',
    lookingForPlayers: true,
    recruitment: 'open',
    requiresApproval: true,
    position: null,
    required: {},
  });
  const [existing, setExisting] = useState<SquadDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState<'state' | 'district' | 'city' | 'category' | 'position' | null>(null);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!editId) return;
    squads
      .getSquad(editId)
      .then((d) => {
        if (!d.can.manage) throw new Error('Only the admin or captain can edit this squad.');
        setExisting(d);
        setForm({
          name: d.name,
          logo: d.logo,
          color: d.color,
          sport: d.sport,
          location: d.location,
          category: d.category,
          description: d.description,
          maxMembers: d.maxMembers,
          visibility: d.visibility,
          lookingForPlayers: d.lookingForPlayers,
          recruitment: d.recruitment,
          requiresApproval: d.requiresApproval,
          position: null,
          required: Object.fromEntries(d.requiredPositions.map((p) => [p.position, p.count])),
        });
      })
      .catch((e) => setLoadError(e instanceof Error && !('code' in e) ? e.message : squadErrorText(e)));
  }, [editId]);

  const cfg = form.sport ? squadSport(form.sport) : undefined;
  const capacity = cfg?.capacity;
  const minMax = Math.max(capacity?.min ?? 1, existing?.members ?? 1);
  const requiredTotal = Object.values(form.required).reduce((a, b) => a + b, 0);

  const pickSport = (id: string) => {
    if (existing) return; // sport is fixed after creation (stats are per sport)
    const c = squadSport(id)!;
    set({ sport: id, maxMembers: c.capacity.default, position: null, required: {} });
  };

  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled && res.assets[0]) set({ logo: res.assets[0].uri });
  };

  const validate = () => {
    const e: Record<string, string> = {};
    const n = form.name.trim();
    if (n.length < SQUAD_LIMITS.nameMin || n.length > SQUAD_LIMITS.nameMax) e.name = `Name must be ${SQUAD_LIMITS.nameMin}–${SQUAD_LIMITS.nameMax} characters.`;
    if (!form.sport) e.sport = 'Pick a sport.';
    if (!form.location.state || !form.location.district || !form.location.city) e.location = 'Pick a state, district and city.';
    if (requiredTotal > form.maxMembers) e.required = 'Required positions add up to more than the squad size.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    const requiredPositions = Object.entries(form.required)
      .filter(([, c]) => c > 0)
      .map(([position, count]) => ({ position, count }));
    try {
      const common = {
        name: form.name.trim(),
        logo: form.logo,
        ...(form.color ? { color: form.color } : {}),
        location: form.location as SquadLocation,
        category: form.category,
        description: form.description.trim(),
        maxMembers: form.maxMembers,
        visibility: form.visibility,
        lookingForPlayers: form.lookingForPlayers,
        recruitment: form.recruitment,
        requiresApproval: form.visibility === 'private' ? true : form.requiresApproval,
        requiredPositions,
      };
      if (existing) {
        await squads.updateSquad(existing.id, common);
        toast.show('Squad updated');
        router.back();
      } else {
        const input: CreateSquadInput = { ...common, sport: form.sport!, position: form.position ?? undefined };
        const d = await squads.createSquad(input);
        toast.show(`${d.name} created. You're the admin.`);
        router.replace({ pathname: '/squad/[id]', params: { id: d.id } });
      }
    } catch (e) {
      const err = e as { fields?: Record<string, string> };
      if (err.fields) setErrors((x) => ({ ...x, ...Object.fromEntries(Object.keys(err.fields!).map((k) => [k, squadErrorText(e)])) }));
      toast.show(squadErrorText(e));
    } finally {
      setSaving(false);
    }
  };

  const initials = useMemo(() => initialsOf(form.name || 'New squad'), [form.name]);

  if (isGuest)
    return (
      <View style={styles.root}>
        <SquadHeader title={editId ? 'Edit squad' : 'Create squad'} />
        <View style={styles.sheetBody}>
          <EmptyNote title="Sign in to create a squad" action="Sign in" onAction={() => requireAuth('createTeam')} />
        </View>
      </View>
    );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled" style={styles.scroll}>
          <SquadHeader kicker={editId ? existing?.name : 'New squad'} title={editId ? 'Edit squad' : 'Create squad'} />
          <View style={styles.sheetBody}>
            {editId && !existing ? (
              loadError ? (
                <ErrorNote text={loadError} />
              ) : (
                <Loading />
              )
            ) : (
              <>
                <Card style={styles.logoCard}>
                  <Pressable onPress={pickLogo} accessibilityRole="button" accessibilityLabel="Add squad logo" style={styles.logoBtn}>
                    <Crest name={form.name || 'Squad'} initials={initials} color={form.color ?? sq.navy} logo={form.logo} size={72} />
                    <View style={styles.cam}>
                      <Ionicons name="camera" size={14} color={sq.navy} />
                    </View>
                  </Pressable>
                  <View style={styles.flex}>
                    <T size={14.5} w={800} color={sq.text}>
                      Squad logo
                    </T>
                    <T size={12.5} color={sq.muted} lh={17}>
                      Optional. Square image; initials are used until you add one.
                    </T>
                    {form.logo ? <Btn small kind="ghost" label="Remove logo" onPress={() => set({ logo: null })} /> : null}
                  </View>
                </Card>
                <Card style={styles.colorCard}>
                  <T size={14.5} w={800} color={sq.text}>
                    Squad colour
                  </T>
                  <T size={12.5} color={sq.muted} lh={17}>
                    Shown behind your squad&apos;s initials when there&apos;s no logo.
                  </T>
                  <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Squad colour">
                    {NAME_COLORS.map((c) => {
                      const on = (form.color ?? '') === c.hex;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() => set({ color: c.hex })}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: on }}
                          accessibilityLabel={c.name}
                          style={[styles.swatch, { backgroundColor: c.hex, borderColor: on ? (c.hex === LIME_NAME_COLOR ? sq.navy : sq.lime) : 'transparent' }]}
                        >
                          {on ? <Ionicons name="checkmark" size={18} color={initialsColorOn(c.hex)} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </Card>

                <Field label="Squad name" required error={errors.name}>
                  <TextInput value={form.name} onChangeText={(name) => set({ name })} placeholder="e.g. Kakkanad Strikers" placeholderTextColor={sq.muted} maxLength={SQUAD_LIMITS.nameMax} style={styles.input} accessibilityLabel="Squad name" />
                </Field>

                <Field label="Sport" required error={errors.sport} hint={existing ? 'The sport is fixed once a squad exists: its stats and ranking belong to it.' : undefined}>
                  <View style={styles.wrap}>
                    {SQUAD_SPORTS.map((s) => {
                      const on = form.sport === s.id;
                      return (
                        <Pressable key={s.id} onPress={() => pickSport(s.id)} disabled={!!existing} style={[styles.choice, on && styles.choiceOn, existing && !on && styles.dim]} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !!existing }}>
                          <T size={14} w={800} color={sq.text}>
                            {s.name}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                </Field>

                <Field label="Location" required error={errors.location}>
                  <View style={styles.wrap}>
                    <Select label="State" value={form.location.state} onPress={() => setSheet('state')} />
                    <Select label="District" value={form.location.district} onPress={() => setSheet('district')} disabled={!form.location.state} />
                    <Select label="City" value={form.location.city} onPress={() => setSheet('city')} disabled={!form.location.district} />
                  </View>
                </Field>

                <Field label="Category">
                  <Select label="Category" value={form.category} onPress={() => setSheet('category')} />
                </Field>

                <Field label="Description" hint={`${form.description.length}/${SQUAD_LIMITS.descriptionMax}`}>
                  <TextInput
                    value={form.description}
                    onChangeText={(description) => set({ description })}
                    placeholder="When and where you play, level, what you're looking for"
                    placeholderTextColor={sq.muted}
                    maxLength={SQUAD_LIMITS.descriptionMax}
                    multiline
                    style={[styles.input, styles.multi]}
                    accessibilityLabel="Description"
                  />
                </Field>

                {capacity ? (
                  <Field label="Max members" hint={`${cfg!.name}: ${capacity.min}–${capacity.max}${existing ? ` · can't go below the current ${existing.members} members` : ''}`}>
                    <View style={styles.stepper}>
                      <Pressable onPress={() => set({ maxMembers: Math.max(minMax, form.maxMembers - 1) })} disabled={form.maxMembers <= minMax} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Fewer members">
                        <Ionicons name="remove" size={20} color={sq.navy} />
                      </Pressable>
                      <T size={26} w={900} color={sq.text} style={{ fontFamily: fontFamily.displayBlack, minWidth: 48, textAlign: 'center' }} accessibilityLabel={`${form.maxMembers} members`}>
                        {form.maxMembers}
                      </T>
                      <Pressable onPress={() => set({ maxMembers: Math.min(capacity.max, form.maxMembers + 1) })} disabled={form.maxMembers >= capacity.max} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="More members">
                        <Ionicons name="add" size={20} color={sq.navy} />
                      </Pressable>
                    </View>
                  </Field>
                ) : null}

                {cfg && !existing ? (
                  <Field label="Your position" hint="Your role in the squad will be Admin. Position is separate from role.">
                    <Select label="Position" value={form.position ?? undefined} placeholder="Pick your position" onPress={() => setSheet('position')} />
                  </Field>
                ) : null}

                {cfg ? (
                  <Field label="Positions you're recruiting" error={errors.required} hint={`${requiredTotal} of ${form.maxMembers} places`}>
                    {positionsFor(cfg.id).map((p) => {
                      const n = form.required[p] ?? 0;
                      return (
                        <View key={p} style={styles.posRow}>
                          <T size={14.5} w={700} color={sq.text} style={styles.flex}>
                            {p}
                          </T>
                          <Pressable onPress={() => set({ required: { ...form.required, [p]: Math.max(0, n - 1) } })} disabled={n === 0} style={styles.stepSm} accessibilityRole="button" accessibilityLabel={`Fewer ${p}`}>
                            <Ionicons name="remove" size={16} color={sq.navy} />
                          </Pressable>
                          <T size={16} w={900} color={sq.text} style={styles.posCount}>
                            {n}
                          </T>
                          <Pressable onPress={() => set({ required: { ...form.required, [p]: n + 1 } })} disabled={requiredTotal >= form.maxMembers} style={styles.stepSm} accessibilityRole="button" accessibilityLabel={`More ${p}`}>
                            <Ionicons name="add" size={16} color={sq.navy} />
                          </Pressable>
                        </View>
                      );
                    })}
                  </Field>
                ) : null}

                <Card style={styles.toggles}>
                  <H size={15}>Visibility & recruitment</H>
                  <View style={styles.wrap}>
                    {(['public', 'private'] as const).map((v) => (
                      <Pressable key={v} onPress={() => set({ visibility: v })} style={[styles.choice, styles.flex, form.visibility === v && styles.choiceOn]} accessibilityRole="radio" accessibilityState={{ checked: form.visibility === v }}>
                        <T size={14} w={800} color={sq.text}>
                          {v === 'public' ? 'Public' : 'Private'}
                        </T>
                        <T size={11.5} color={sq.muted}>
                          {v === 'public' ? 'Listed; players can ask to join' : 'Listed; join by invitation only'}
                        </T>
                      </Pressable>
                    ))}
                  </View>
                  <Toggle label="Looking for players" hint="Shows a 'Looking for players' tag. Turns off by itself while the squad is full." value={form.lookingForPlayers} onChange={(lookingForPlayers) => set({ lookingForPlayers })} />
                  <Toggle label="Recruitment open" hint="Closed = no new join requests. Also closes automatically at capacity." value={form.recruitment === 'open'} onChange={(on) => set({ recruitment: on ? 'open' : 'closed' })} />
                  <Toggle
                    label="Admin approves join requests"
                    hint={form.visibility === 'private' ? 'Always on for private squads.' : 'Off = players join a public squad straight away.'}
                    value={form.visibility === 'private' || form.requiresApproval}
                    disabled={form.visibility === 'private'}
                    onChange={(requiresApproval) => set({ requiresApproval })}
                  />
                </Card>
              </>
            )}
          </View>
        </ScrollView>
        {(!editId || existing) && (
          <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
            <Btn label={existing ? 'Save changes' : 'Create squad'} onPress={save} busy={saving} />
          </View>
        )}
      </KeyboardAvoidingView>

      <OptionSheet visible={sheet === 'state'} title="State" value={form.location.state} onClose={() => setSheet(null)} options={STATES.map((s) => ({ label: s, v: s }))} onPick={(state) => set({ location: { state } })} />
      <OptionSheet visible={sheet === 'district'} title="District" value={form.location.district} onClose={() => setSheet(null)} options={districtsOf(form.location.state ?? '').map((d) => ({ label: d, v: d }))} onPick={(district) => set({ location: { state: form.location.state, district } })} />
      <OptionSheet visible={sheet === 'city'} title="City" value={form.location.city} onClose={() => setSheet(null)} options={citiesOf(form.location.state ?? '', form.location.district ?? '').map((c) => ({ label: c, v: c }))} onPick={(city) => set({ location: { ...form.location, city } })} />
      <OptionSheet visible={sheet === 'category'} title="Category" value={form.category} onClose={() => setSheet(null)} options={SQUAD_CATEGORIES.map((c) => ({ label: c, v: c }))} onPick={(category) => set({ category })} />
      <OptionSheet visible={sheet === 'position'} title="Your position" value={form.position} onClose={() => setSheet(null)} options={positionsFor(form.sport ?? '').map((p) => ({ label: p, v: p as string | null }))} onPick={(position) => set({ position })} />
    </View>
  );
}

function Field({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <T size={13} w={800} color={sq.text} upper em={0.06}>
        {label}
        {required ? <T size={13} w={800} color={sq.red}> *</T> : null}
      </T>
      {children}
      {error ? (
        <T size={12.5} w={700} color={sq.red} accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : hint ? (
        <T size={12} color={sq.muted} lh={16}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

function Select({ label, value, placeholder, onPress, disabled }: { label: string; value?: string; placeholder?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.select, disabled && styles.dim]} accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? 'not set'}`}>
      <T size={14} w={value ? 700 : 500} color={value ? sq.text : sq.muted} numberOfLines={1} style={styles.flexShrink}>
        {value ?? placeholder ?? label}
      </T>
      <Ionicons name="chevron-down" size={15} color={sq.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.navy },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  scroll: { backgroundColor: sq.page },
  sheetBody: { backgroundColor: sq.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, padding: 18, gap: 16 },
  logoCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  colorCard: { gap: 8 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  logoBtn: { position: 'relative' },
  cam: { position: 'absolute', right: -4, bottom: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: sq.white },
  field: { gap: 8 },
  input: { backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1.5, borderColor: sq.border, paddingHorizontal: 12, height: 48, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: sq.text },
  multi: { height: 96, paddingTop: 12, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, borderRadius: sq.radius, backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border, justifyContent: 'center' },
  choiceOn: { backgroundColor: sq.lime, borderColor: sq.lime },
  dim: { opacity: 0.45 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderRadius: sq.radius, backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border, minWidth: 104 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border, alignItems: 'center', justifyContent: 'center' },
  posRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: sq.white, borderRadius: sq.radius, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: sq.border },
  stepSm: { width: 34, height: 34, borderRadius: 17, backgroundColor: sq.page, alignItems: 'center', justifyContent: 'center' },
  posCount: { minWidth: 22, textAlign: 'center' },
  toggles: { gap: 10 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 12, backgroundColor: sq.white, borderTopWidth: 1, borderTopColor: sq.border },
});

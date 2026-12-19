import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { validEmail, validPhone, type Gender, type PersonalInfo } from '@/account/details';
import { useT } from '@/i18n';
import { Input } from '@/screens/organise/kit';
import { loadPersonal, savePersonal } from '@/services/account';
import { updateProfile } from '@/services/auth';
import { NotConnectedError } from '@/services/notConnected';
import type { SessionUser } from '@/services/auth.model';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, SectionHead, usePageLoad, type RNView } from './kit';

/** My Account › Personal Information › Edit details. A new mobile number or email cannot be saved yet (no server for it). */
export function EditDetailsScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const load = usePageLoad(`personal:${user.id}`, () => loadPersonal(user), user.name);
  return (
    <AccountPage title={dict.account.editDetails.title} load={load}>
      {load.data ? <Form p={load.data} user={user} /> : null}
    </AccountPage>
  );
}

const digits = (s: string) => s.replace(/\D/g, '');

function Form({ p, user }: { p: PersonalInfo; user: SessionUser }) {
  const { dict } = useT();
  const A = dict.account;
  const D = A.details;
  const E = A.editDetails;
  const toast = useToast();
  const { completeProfile } = useSession();
  const [name, setName] = useState(p.name);
  const [dd, setDd] = useState(p.dob?.dd ?? '');
  const [mm, setMm] = useState(p.dob?.mm ?? '');
  const [yyyy, setYyyy] = useState(p.dob?.yyyy ?? '');
  const [gender, setGender] = useState<Gender | null>(p.gender);
  const [phone, setPhone] = useState(p.phone ?? '');
  const [email, setEmail] = useState(p.email ?? '');
  const [state, setState] = useState(p.state);
  const [district, setDistrict] = useState(p.district);
  const [city, setCity] = useState(p.city);
  const [bio, setBio] = useState(p.bio);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const saveRef = useRef<RNView>(null);

  const dobOk = (() => {
    const y = Number(yyyy);
    const m = Number(mm);
    const d = Number(dd);
    if (!y || !m || !d || yyyy.length !== 4 || y < 1920) return false;
    const date = new Date(y, m - 1, d);
    return date.getMonth() === m - 1 && date.getDate() === d && date <= new Date();
  })();
  const newPhone = digits(phone).slice(-10) !== digits(p.phone ?? '').slice(-10);
  const errs = {
    name: name.trim().length < 2 ? E.nameErr : undefined,
    dob: !dobOk ? E.dobErr : undefined,
    gender: !gender ? E.genderErr : undefined,
    phone: newPhone && !validPhone(phone) ? E.phoneErr : undefined,
    email: email.trim() && !validEmail(email) ? E.emailErr : undefined,
  };
  const valid = !Object.values(errs).some(Boolean);
  const newEmail = email.trim() !== (p.email ?? '') && !!email.trim();

  const commit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await savePersonal(user, { state: state.trim(), district: district.trim(), city: city.trim(), bio: bio.trim(), ...(email.trim() ? {} : { email: null }) });
      const basics = { name: name.trim(), dob: { dd: dd.padStart(2, '0'), mm: mm.padStart(2, '0'), yyyy }, gender: gender! };
      await updateProfile(basics);
      completeProfile({ ...user, ...basics });
      toast.show(A.saved);
      if (router.canGoBack()) router.back();
      else router.replace('/profile/details');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    setTried(true);
    if (!valid) return;
    // A new mobile or email needs a code, and mm-users cannot change them yet.
    if (newPhone || newEmail) return toast.show(new NotConnectedError().message);
    commit();
  };

  return (
    <>
      <Card pad style={st.form}>
        <Input label={D.name} value={name} onChange={setName} required error={tried ? errs.name : undefined} maxLength={60} />
        <View style={st.field}>
          <AT size={14} w={700}>
            {D.dob}
          </AT>
          <View style={st.dobRow}>
            <DobBox value={dd} onChange={setDd} label={`${D.dob}, day`} placeholder="DD" max={2} />
            <DobBox value={mm} onChange={setMm} label={`${D.dob}, month`} placeholder="MM" max={2} />
            <DobBox value={yyyy} onChange={setYyyy} label={`${D.dob}, year`} placeholder="YYYY" max={4} wide />
          </View>
          <AT size={12} color={tried && errs.dob ? ac.red : ac.text2}>
            {tried && errs.dob ? errs.dob : E.dobHint}
          </AT>
        </View>
        <View style={st.field}>
          <AT size={14} w={700}>
            {D.gender}
          </AT>
          <View style={st.chips} accessibilityRole="radiogroup">
            {(['male', 'female', 'other'] as const).map((g) => {
              const on = gender === g;
              return (
                <Pressable key={g} onPress={() => setGender(g)} accessibilityRole="radio" aria-checked={on} style={[st.chip, on ? st.chipOn : st.chipOff]}>
                  <AT size={14} w={700} color={on ? ac.white : ac.navy}>
                    {D.genders[g]}
                  </AT>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Input
          label={D.mobile}
          value={phone}
          onChange={(v) => setPhone(digits(v).slice(0, 10))}
          keyboardType="phone-pad"
          required
          error={tried ? errs.phone : undefined}
          hint={newPhone ? E.newMobile : undefined}
          maxLength={10}
        />
        <Input label={D.email} value={email} onChange={setEmail} keyboardType="email-address" error={tried ? errs.email : undefined} hint={newEmail ? E.newEmail : undefined} />
      </Card>
      <SectionHead title={D.location} />
      <Card pad style={st.form}>
        <Input label={D.state} value={state} onChange={setState} maxLength={40} />
        <Input label={D.district} value={district} onChange={setDistrict} maxLength={40} />
        <Input label={D.city} value={city} onChange={setCity} maxLength={40} />
      </Card>
      <SectionHead title={D.bio} />
      <Card pad style={st.form}>
        <Input label={D.bio} value={bio} onChange={setBio} multiline maxLength={160} hint={E.bioHint} />
      </Card>
      {failed ? (
        <AT size={14} w={600} color={ac.red} accessibilityRole="alert">
          {A.couldNotSave}
        </AT>
      ) : null}
      <View style={st.actions}>
        <Btn label={A.cancel} onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile/details'))} kind="outline" style={st.flex} />
        <Btn ref={saveRef} label={busy ? A.saving : A.save} onPress={save} busy={busy} style={st.flex} />
      </View>
    </>
  );
}

function DobBox({
  value,
  onChange,
  label,
  placeholder,
  max,
  wide,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder: string;
  max: number;
  wide?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(digits(v).slice(0, max))}
      placeholder={placeholder}
      placeholderTextColor={ac.text2}
      keyboardType="number-pad"
      maxLength={max}
      accessibilityLabel={label}
      style={[st.dob, wide && st.dobWide]}
    />
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 14 },
  field: { gap: 6 },
  dobRow: { flexDirection: 'row', gap: 8 },
  dob: { width: 64, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: ac.border, textAlign: 'center', fontSize: 16, color: ac.navy, backgroundColor: ac.white },
  dobWide: { width: 92 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: ac.navy },
  chipOff: { backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  otpSub: { marginTop: 4, marginBottom: 14 },
  code: { minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: ac.border, fontSize: 24, letterSpacing: 12, textAlign: 'center', color: ac.navy, marginBottom: 6 },
  otpBtns: { gap: 10, marginTop: 10, paddingBottom: 8 },
});

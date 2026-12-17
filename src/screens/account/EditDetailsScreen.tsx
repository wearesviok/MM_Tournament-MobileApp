import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { phoneText, validEmail, validPhone, type Gender, type PersonalInfo } from '@/account/details';
import { fill } from '@/account/format';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useT } from '@/i18n';
import { Input } from '@/screens/organise/kit';
import { sendEmailCode, loadPersonal, savePersonal, verifyEmailCode } from '@/services/account';
import { sendOtp, verifyOtp } from '@/services/auth';
import { useSession, type MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, focusBack, SectionHead, usePageLoad, type RNView } from './kit';

/** My Account › Personal Information › Edit details. A new mobile number or email is saved only after its code. */
export function EditDetailsScreen({ user }: { user: MockUser }) {
  const { dict } = useT();
  const load = usePageLoad(`personal:${user.id}`, () => loadPersonal(user), user.name);
  return (
    <AccountPage title={dict.account.editDetails.title} load={load}>
      {load.data ? <Form p={load.data} user={user} /> : null}
    </AccountPage>
  );
}

const digits = (s: string) => s.replace(/\D/g, '');

function Form({ p, user }: { p: PersonalInfo; user: MockUser }) {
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
  const [otp, setOtp] = useState<{ kind: 'mobile' | 'email'; to: string } | null>(null);
  /** Codes already entered in this visit. */
  const done = useRef<{ mobile?: string; email?: string }>({});
  const saveRef = useRef<RNView>(null);

  const dobOk = (() => {
    const y = Number(yyyy);
    const m = Number(mm);
    const d = Number(dd);
    if (!y || !m || !d || yyyy.length !== 4 || y < 1920) return false;
    const date = new Date(y, m - 1, d);
    return date.getMonth() === m - 1 && date.getDate() === d && date <= new Date();
  })();
  const errs = {
    name: name.trim().length < 2 ? E.nameErr : undefined,
    dob: !dobOk ? E.dobErr : undefined,
    phone: !validPhone(phone) ? E.phoneErr : undefined,
    email: email.trim() && !validEmail(email) ? E.emailErr : undefined,
  };
  const valid = !Object.values(errs).some(Boolean);
  const newPhone = digits(phone).slice(-10) !== digits(p.phone ?? '').slice(-10);
  const newEmail = email.trim() !== (p.email ?? '') && !!email.trim();

  const commit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await savePersonal(user, { state: state.trim(), district: district.trim(), city: city.trim(), bio: bio.trim(), ...(newEmail ? {} : { email: email.trim() || null }) });
      completeProfile({
        ...user,
        name: name.trim(),
        dob: { dd: dd.padStart(2, '0'), mm: mm.padStart(2, '0'), yyyy },
        gender: gender ?? undefined,
        phone: digits(phone).slice(-10),
      });
      toast.show(A.saved);
      if (router.canGoBack()) router.back();
      else router.replace('/profile/details');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  /** Save → code for a new mobile → code for a new email → save. */
  const next = () => {
    if (newPhone && done.current.mobile !== digits(phone)) {
      setOtp({ kind: 'mobile', to: digits(phone).slice(-10) });
      sendOtp(digits(phone)).catch(() => {});
      return;
    }
    if (newEmail && done.current.email !== email.trim()) {
      setOtp({ kind: 'email', to: email.trim() });
      sendEmailCode(email.trim()).catch(() => {});
      return;
    }
    commit();
  };
  const save = () => {
    setTried(true);
    if (!valid) return;
    next();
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
      <OtpSheet
        target={otp}
        onClose={() => {
          setOtp(null);
          focusBack(saveRef);
        }}
        onVerified={() => {
          if (otp?.kind === 'mobile') done.current.mobile = digits(phone);
          if (otp?.kind === 'email') done.current.email = email.trim();
          setOtp(null);
          setTimeout(next, 250);
        }}
        user={user}
      />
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

/** "Enter the code": 4 digits to the new mobile number or email. Closes on a tap outside and Android Back. */
export function OtpSheet({
  target,
  onClose,
  onVerified,
  user,
}: {
  target: { kind: 'mobile' | 'email'; to: string } | null;
  onClose: () => void;
  onVerified: () => void;
  user: MockUser;
}) {
  const { dict } = useT();
  const E = dict.account.editDetails;
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shownFor, setShownFor] = useState<string | null>(null);
  const key = target ? `${target.kind}:${target.to}` : null;
  if (key !== shownFor) {
    setShownFor(key);
    setCode('');
    setWrong(false);
  }
  const to = target?.kind === 'mobile' ? phoneText(target.to) : (target?.to ?? '');
  const verify = async () => {
    if (!target) return;
    setBusy(true);
    const ok = target.kind === 'mobile' ? await verifyOtp(target.to, code) : await verifyEmailCode(user, target.to, code);
    setBusy(false);
    if (ok) onVerified();
    else setWrong(true);
  };
  const resend = () => {
    if (!target) return;
    setCode('');
    setWrong(false);
    (target.kind === 'mobile' ? sendOtp(target.to) : sendEmailCode(target.to)).catch(() => {});
  };
  return (
    <BottomSheet visible={!!target} onClose={onClose} accessibilityLabel={E.otpTitle} swipeToClose>
      <AT size={21} w={800} lh={1.3} accessibilityRole="header">
        {E.otpTitle}
      </AT>
      <AT size={14} color={ac.text2} lh={1.35} style={st.otpSub}>
        {fill(E.otpSent, { to })}
      </AT>
      <TextInput
        value={code}
        onChangeText={(v) => {
          setCode(digits(v).slice(0, 4));
          setWrong(false);
        }}
        keyboardType="number-pad"
        maxLength={4}
        autoFocus
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        accessibilityLabel={E.otpTitle}
        style={[st.code, wrong && { borderColor: ac.red }]}
      />
      {wrong ? (
        <AT size={13} w={600} color={ac.red} accessibilityRole="alert">
          {E.otpWrong}
        </AT>
      ) : null}
      <View style={st.otpBtns}>
        <Btn label={E.verifyCode} onPress={verify} disabled={code.length !== 4} busy={busy} />
        <Btn label={E.resend} onPress={resend} kind="outline" />
      </View>
    </BottomSheet>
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

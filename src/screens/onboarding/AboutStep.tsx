import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import type { Dob, Gender } from '@/services/auth';
import { ageFromDob, useOnboarding } from '@/state/onboarding';
import { fontFamily, ob } from '@/theme';
import { BackButton, CtaRow, FieldLabel, Kicker, Progress, Screen, Sub, T, Title } from './kit';

const GENDERS: { id: Gender; label: string }[] = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
];

function Underline({ focused, style, inputRef, ...rest }: TextInputProps & { focused: boolean; inputRef?: React.Ref<React.ComponentRef<typeof TextInput>> }) {
  return (
    <TextInput
      ref={inputRef}
      placeholderTextColor={ob.white22}
      selectionColor={ob.lime}
      {...rest}
      style={[styles.underline, { borderBottomColor: focused ? ob.lime : ob.white30 }, style]}
    />
  );
}

/** Profile 1 of 2: full name, date of birth (DD / MM / YYYY, shows age) and gender. */
export function AboutStep() {
  const { name, dob, gender, set } = useOnboarding();
  const [focus, setFocus] = useState<string | null>(null);
  const ddRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const mmRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const yyRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const age = ageFromDob(dob);
  const dobDone = dob.dd.length === 2 && dob.mm.length === 2 && dob.yyyy.length === 4;
  const canNext = name.trim().length >= 2 && age !== null && !!gender;

  const setDob = (patch: Partial<Dob>) => set({ dob: { ...dob, ...patch } });
  const num = (v: string, n: number) => v.replace(/\D/g, '').slice(0, n);
  const f = (id: string) => ({ onFocus: () => setFocus(id), onBlur: () => setFocus((c) => (c === id ? null : c)), focused: focus === id });

  return (
    <Screen
      header={
        <View style={styles.head}>
          <BackButton />
          <Kicker>YOUR PROFILE · 1 OF 3</Kicker>
          <Progress filled={1} />
        </View>
      }
      footer={<CtaRow label="Next" onPress={() => router.push('/onboarding/sports')} disabled={!canNext} />}
    >
      <Title>{'Tell us\nabout you'}</Title>
      <Sub>This goes on your sports passport</Sub>

      <View style={styles.block}>
        <FieldLabel>FULL NAME</FieldLabel>
        <Underline
          {...f('name')}
          value={name}
          onChangeText={(v) => set({ name: v })}
          placeholder="Your name"
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
          maxLength={40}
          accessibilityLabel="Full name"
          style={styles.name}
        />
      </View>

      <View style={styles.block}>
        <FieldLabel
          right={
            age !== null ? (
              <T size={11} w={800} em={0.2} color={ob.lime}>
                AGE {age}
              </T>
            ) : dobDone ? (
              <T size={11} w={800} em={0.1} color={ob.lime}>
                CHECK DATE
              </T>
            ) : undefined
          }
        >
          DATE OF BIRTH
        </FieldLabel>
        <View style={styles.dobRow}>
          <Underline
            {...f('dd')}
            inputRef={ddRef}
            value={dob.dd}
            onChangeText={(v) => {
              const d = num(v, 2);
              setDob({ dd: d });
              if (d.length === 2) mmRef.current?.focus();
            }}
            placeholder="DD"
            keyboardType="number-pad"
            maxLength={2}
            accessibilityLabel="Day of birth"
            style={styles.dobSmall}
          />
          <T size={24} w={700} color={ob.white30}>
            /
          </T>
          <Underline
            {...f('mm')}
            inputRef={mmRef}
            value={dob.mm}
            onChangeText={(v) => {
              const m = num(v, 2);
              setDob({ mm: m });
              if (m.length === 2) yyRef.current?.focus();
            }}
            onKeyPress={(e) => {
              if (e.nativeEvent.key === 'Backspace' && !dob.mm) ddRef.current?.focus();
            }}
            placeholder="MM"
            keyboardType="number-pad"
            maxLength={2}
            accessibilityLabel="Month of birth"
            style={styles.dobSmall}
          />
          <T size={24} w={700} color={ob.white30}>
            /
          </T>
          <Underline
            {...f('yyyy')}
            inputRef={yyRef}
            value={dob.yyyy}
            onChangeText={(v) => setDob({ yyyy: num(v, 4) })}
            onKeyPress={(e) => {
              if (e.nativeEvent.key === 'Backspace' && !dob.yyyy) mmRef.current?.focus();
            }}
            placeholder="YYYY"
            keyboardType="number-pad"
            maxLength={4}
            accessibilityLabel="Year of birth"
            style={styles.dobYear}
          />
        </View>
      </View>

      <View style={styles.block}>
        <FieldLabel>GENDER</FieldLabel>
        <View style={styles.genders} accessibilityRole="radiogroup">
          {GENDERS.map((g) => {
            const on = gender === g.id;
            return (
              <Pressable
                key={g.id}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  set({ gender: g.id });
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={g.label}
                style={[styles.gender, on && styles.genderOn]}
              >
                <T size={16} w={800} color={on ? ob.ink : ob.white}>
                  {g.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 16 },
  block: { marginTop: 26, gap: 8 },
  underline: { outlineWidth: 0, borderBottomWidth: 2.5, color: ob.white, fontFamily: fontFamily.bodyHeavy, paddingVertical: 6 },
  name: { fontSize: 24 },
  dobRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dobSmall: { width: 62, fontSize: 24, textAlign: 'center' },
  dobYear: { width: 96, fontSize: 24, textAlign: 'center' },
  genders: { flexDirection: 'row', gap: 10 },
  gender: { flex: 1, height: 52, borderRadius: 26, borderWidth: 2, borderColor: ob.white25, alignItems: 'center', justifyContent: 'center' },
  genderOn: { backgroundColor: ob.lime, borderColor: ob.lime },
});

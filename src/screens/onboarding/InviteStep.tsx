import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { cleanCode, inviterOf, isInviteCode, saveInvitedBy } from '@/services/referral';
import { useFontsReady } from '@/state/fontsReady';
import { fontFamily, ob } from '@/theme';
import { BackButton, PressScale, Screen, Sub, T, Title } from './kit';

/** New players only, after the OTP: a friend's invite code, or "I don't have a code". */
export function InviteStep() {
  const fonts = useFontsReady();
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const inviter = inviterOf(code);
  const next = (withCode: string | null) => {
    saveInvitedBy(withCode);
    router.push('/onboarding/about');
  };
  const submit = () => (isInviteCode(code) ? next(code) : setWrong(true));

  return (
    <Screen
      header={<BackButton />}
      footer={
        <View style={styles.actions}>
          <PressScale scale={0.98} onPress={submit} disabled={!code} accessibilityRole="button" accessibilityLabel="Continue" style={styles.go}>
            <T size={17} w={800} color={ob.blue}>
              Continue
            </T>
          </PressScale>
          <PressScale scale={0.98} onPress={() => next(null)} accessibilityRole="button" accessibilityLabel="I don't have a code" style={styles.skip}>
            <T size={15} w={600}>
              {"I don't have a code"}
            </T>
          </PressScale>
        </View>
      }
    >
      <Title>{'Did a friend\ninvite you?'}</Title>
      <Sub>Add their code so they get their points.</Sub>
      <T size={14} w={600} style={styles.label}>
        Invite code
      </T>
      <TextInput
        value={code}
        onChangeText={(v) => {
          setCode(cleanCode(v));
          setWrong(false);
        }}
        onSubmitEditing={() => code && submit()}
        placeholder="ARUN1234"
        placeholderTextColor={ob.white22}
        selectionColor={ob.lime}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="done"
        maxFontSizeMultiplier={1.1}
        accessibilityLabel="Invite code"
        style={[styles.input, { fontFamily: fonts ? fontFamily.displayHeavy : undefined, borderBottomColor: wrong ? ob.error : code ? ob.lime : ob.white30 }]}
      />
      {wrong ? (
        <T size={14} w={600} color={ob.error} style={styles.note} accessibilityLiveRegion="polite">
          Check the code. It is a name and four numbers, like ARUN1234.
        </T>
      ) : null}
      {inviter ? (
        <View style={styles.who} accessible accessibilityLiveRegion="polite">
          <View style={styles.tick}>
            <Ionicons name="checkmark" size={22} color={ob.blue} />
          </View>
          <T size={15} w={700} style={styles.flex}>
            Invited by {inviter}
          </T>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginTop: 38 },
  input: { marginTop: 6, height: 58, paddingVertical: 0, borderBottomWidth: 2, color: ob.white, fontSize: 36, letterSpacing: 2, outlineWidth: 0, outlineStyle: 'solid' },
  note: { marginTop: 10 },
  who: { marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: ob.white10 },
  tick: { width: 40, height: 40, borderRadius: 20, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 8 },
  go: { height: 56, borderRadius: 28, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  skip: { height: 48, alignItems: 'center', justifyContent: 'center' },
});

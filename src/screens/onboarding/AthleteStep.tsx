import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AthleteChooser } from '@/components/athlete/AthleteChooser';
import { kitForSport } from '@/components/athlete/kits';
import { athleteById } from '@/components/athlete/looks';
import { SPORTS_CATALOG } from '@/data/sportsCatalog';
import { useT } from '@/i18n';
import { athleteOwner, athleteStore, useAthletePick } from '@/state/athlete';
import { useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { BackButton, CtaRow, Kicker, Progress, Screen, SIDE, Sub, Title } from './kit';

/**
 * Profile 3 of 3 (after Pick your sports): choose the athlete character.
 * Characters of the player's gender come first; all wear the kit of the
 * first sport they picked.
 */
export function AthleteStep() {
  const { t } = useT();
  const { gender, sports } = useOnboarding();
  const { user } = useSession();
  const owner = athleteOwner(user?.id);
  const saved = useAthletePick(owner);
  const [picked, setSelected] = useState<string | null>(null);
  const selected = picked ?? athleteById(saved, gender).id;
  const first = sports[0]?.sport;
  const kit = kitForSport(first);
  const sportName = SPORTS_CATALOG.find((s) => s.id === first)?.name ?? first;

  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const next = () => {
    athleteStore.set(owner, selected);
    router.push('/onboarding/done');
  };

  return (
    <Screen
      header={
        <View style={styles.head}>
          <BackButton />
          <Kicker>{t('athlete.stepKicker')}</Kicker>
          <Progress filled={3} />
        </View>
      }
      footer={<CtaRow label={t('athlete.stepCta')} onPress={next} />}
    >
      <Title size={30}>{t('athlete.stepTitle')}</Title>
      <Sub>{sportName ? t('athlete.stepSub', { sport: sportName }) : t('athlete.stepSubAny')}</Sub>
      <View style={styles.chooser}>
        <AthleteChooser selected={selected} onSelect={setSelected} kit={kit} gender={gender} side={SIDE} tone="dark" active={focused} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 16 },
  chooser: { marginTop: 22 },
});

import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LevelBars, skillLevel, type SkillLevel } from '@/components/ui/SkillLevel';
import { ACTIVE_CATALOG, type CatalogSport } from '@/data/sportsCatalog';
import { saveProfile } from '@/services/auth';
import { authErrorMessage } from '@/services/authErrors';
import { useOnboarding } from '@/state/onboarding';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { ob } from '@/theme';
import { BackButton, CatalogGlyph, CtaRow, Kicker, Progress, Screen, SIDE, Sub, T, Title } from './kit';
import { SkillSheet } from './SkillSheet';

/** The app's five sports (CORE_SPORTS): pick any of them. */
const MAX = ACTIVE_CATALOG.length;
const GAP = 10;

const selection = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

function SportTileOb({ sport, level, width, onPress }: { sport: CatalogSport; level?: SkillLevel; width: number; onPress: () => void }) {
  const on = !!level;
  const lv = level ? skillLevel(level) : undefined;
  const narrow = width < 150; // small phones: room for "Intermediate" without the bars
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? `${sport.name}, ${lv!.label}` : sport.name}
      accessibilityHint={on ? 'Change level or remove' : 'Choose your skill level'}
      style={({ pressed }) => [styles.tile, narrow && styles.tileNarrow, { width, backgroundColor: on ? ob.lime : ob.white }, pressed && styles.pressed]}
    >
      <View style={[styles.tileCircle, narrow && styles.circleNarrow, { backgroundColor: on ? ob.blue : ob.paleLime }]}>
        <CatalogGlyph icon={sport.icon} size={20} color={on ? ob.lime : ob.sportAccent} />
      </View>
      <View style={styles.tileText}>
        <T size={14} w={700} color={ob.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {sport.name}
        </T>
        {lv && (
          <View style={styles.levelRow}>
            {!narrow && <LevelBars filled={lv.bars} color={ob.ink} scale={0.6} />}
            <T size={12} w={600} color={ob.ink} numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.levelName}>
              {lv.label}
            </T>
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Profile 2 of 2: the app's sports in a 2-column grid; pick one or more, each with a skill level. */
export function SportsStep() {
  const { width } = useWindowDimensions();
  const ob_ = useOnboarding();
  const { sports, set, showToast } = ob_;
  const { completeProfile } = useSession();
  const { dropPending } = useLoginGate();
  const [sheet, setSheet] = useState<CatalogSport | null>(null);
  const [saving, setSaving] = useState(false);
  const tileW = Math.floor((width - SIDE * 2 - GAP) / 2);

  const list = ACTIVE_CATALOG;
  const levelOf = (id: string) => sports.find((x) => x.sport === id)?.level;

  const open = (s: CatalogSport) => {
    if (!levelOf(s.id) && sports.length >= MAX) {
      showToast(`You can pick up to ${MAX} sports`);
      return;
    }
    selection();
    setSheet(s);
  };

  const confirm = (level: SkillLevel) => {
    if (!sheet) return;
    const next = levelOf(sheet.id) ? sports.map((x) => (x.sport === sheet.id ? { ...x, level } : x)) : [...sports, { sport: sheet.id, level }];
    set({ sports: next });
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(`${sheet.name} · ${skillLevel(level).label}`);
    setSheet(null);
  };

  const remove = () => {
    if (!sheet) return;
    set({ sports: sports.filter((x) => x.sport !== sheet.id) });
    setSheet(null);
  };

  const complete = async () => {
    if (!sports.length || saving) return;
    setSaving(true);
    try {
      const profile = { phone: ob_.phone || undefined, name: ob_.name.trim(), dob: ob_.dob, gender: ob_.gender ?? 'other', sports };
      const user = await saveProfile(profile);
      // A new account always starts on Home, wherever the guest was.
      dropPending();
      set({ returnTo: undefined });
      completeProfile(user);
      router.push('/onboarding/done');
    } catch (e) {
      showToast(authErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={
        <View style={styles.head}>
          <BackButton />
          <Kicker>YOUR PROFILE · 2 OF 2</Kicker>
          <Progress filled={2} />
        </View>
      }
      footer={<CtaRow label="Complete the profile" onPress={complete} disabled={!sports.length || saving} />}
    >
      <Title size={30}>Pick your sports</Title>
      <Sub>Football, cricket, badminton, volleyball or pickleball: pick one or more, with your skill level</Sub>

      <T size={14} w={800} style={styles.count} accessibilityLiveRegion="polite">
        Sports: {sports.length}/{MAX} Selected
      </T>

      <View style={styles.grid}>
        {list.map((s) => (
          <SportTileOb key={s.id} sport={s} level={levelOf(s.id)} width={tileW} onPress={() => open(s)} />
        ))}
      </View>

      <SkillSheet sport={sheet} current={sheet ? levelOf(sheet.id) : undefined} onConfirm={confirm} onRemove={remove} onClose={() => setSheet(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 16 },
  count: { marginTop: 22 },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: GAP },
  tile: { minHeight: 60, borderRadius: 18, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  tileCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tileNarrow: { paddingHorizontal: 8, gap: 8 },
  circleNarrow: { width: 32, height: 32, borderRadius: 16 },
  tileText: { flex: 1, minWidth: 0, gap: 1 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  levelName: { flexShrink: 1 },
});

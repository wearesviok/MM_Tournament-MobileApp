import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { LevelBars, skillLevel, type SkillLevel } from '@/components/ui/SkillLevel';
import { asAppSport, SPORTS_CATALOG, type CatalogSport, type SportCategory } from '@/data/sportsCatalog';
import type { Sport } from '@/data/types';
import { saveProfile } from '@/services/auth';
import { useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { fontFamily, ob } from '@/theme';
import { BackButton, CatalogGlyph, CtaRow, Kicker, Progress, Screen, SIDE, Sub, T, Title } from './kit';
import { SkillSheet } from './SkillSheet';

const MAX = 5;
const GAP = 10;
const FILTERS: { id: SportCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'team', label: 'Team Sports' },
  { id: 'racket', label: 'Racket Sports' },
  { id: 'indoor', label: 'Indoor' },
];

const selection = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

function SportTileOb({ sport, level, width, onPress }: { sport: CatalogSport; level?: SkillLevel; width: number; onPress: () => void }) {
  const on = !!level;
  const lv = level ? skillLevel(level) : undefined;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? `${sport.name}, ${lv!.label}` : sport.name}
      accessibilityHint={on ? 'Change level or remove' : 'Choose your skill level'}
      style={({ pressed }) => [styles.tile, { width, backgroundColor: on ? ob.lime : ob.white }, pressed && styles.pressed]}
    >
      <View style={[styles.tileCircle, { backgroundColor: on ? ob.blue : ob.paleLime }]}>
        <CatalogGlyph icon={sport.icon} size={26} color={on ? ob.lime : ob.sportAccent} />
      </View>
      <T size={13.5} w={700} color={ob.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} align="center" style={styles.tileName}>
        {sport.name}
      </T>
      {lv && (
        <View style={styles.levelTag}>
          <LevelBars filled={lv.bars} color={ob.lime} scale={0.6} />
          <T size={10.5} w={800} color={ob.lime} upper numberOfLines={1} maxFontSizeMultiplier={1}>
            {lv.label}
          </T>
        </View>
      )}
      {on && (
        <View style={styles.tick}>
          <Ionicons name="checkmark" size={13} color={ob.lime} />
        </View>
      )}
    </Pressable>
  );
}

/** Profile 2 of 2: search + filter 55 sports, pick up to 5, each with a skill level. */
export function SportsStep() {
  const { width } = useWindowDimensions();
  const ob_ = useOnboarding();
  const { sports, set, showToast } = ob_;
  const { completeProfile } = useSession();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SportCategory | 'all'>('all');
  const [sheet, setSheet] = useState<CatalogSport | null>(null);
  const [saving, setSaving] = useState(false);
  const tileW = Math.floor((width - SIDE * 2 - GAP * 2) / 3);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SPORTS_CATALOG.filter((s) => (filter === 'all' || s.categories.includes(filter)) && (!q || s.name.toLowerCase().includes(q)));
  }, [query, filter]);
  const levelOf = (id: string) => sports.find((x) => x.sport === id)?.level;

  const open = (s: CatalogSport) => {
    if (!levelOf(s.id) && sports.length >= MAX) {
      showToast('You can pick up to 5 sports');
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
      const { id } = await saveProfile(profile);
      completeProfile({
        id,
        name: profile.name,
        role: 'athlete',
        verified: false,
        sports: sports
          .map((x) => asAppSport(x.sport))
          .filter((x): x is Sport => !!x)
          .map((sport) => ({ sport })),
        phone: profile.phone,
        dob: profile.dob,
        gender: profile.gender,
        skills: sports,
      });
      router.push('/onboarding/done');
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
      <Sub>Up to 5, with your skill level</Sub>

      <View style={styles.search}>
        <Ionicons name="search" size={20} color={ob.white60} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search 55 sports"
          placeholderTextColor={ob.white50}
          selectionColor={ob.lime}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search sports"
          style={styles.searchInput}
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={ob.white60} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersBleed} contentContainerStyle={styles.filters} accessibilityRole="tablist">
        {FILTERS.map((f) => {
          const on = filter === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => {
                selection();
                setFilter(f.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.filter, on && styles.filterOn]}
            >
              <T size={13.5} w={800} color={on ? ob.ink : ob.white} numberOfLines={1}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      <T size={14} w={800} style={styles.count} accessibilityLiveRegion="polite">
        Sports: {sports.length}/{MAX} Selected
      </T>

      <View style={styles.grid}>
        {list.map((s) => (
          <SportTileOb key={s.id} sport={s} level={levelOf(s.id)} width={tileW} onPress={() => open(s)} />
        ))}
        {list.length === 0 && (
          <T size={15} color={ob.white72} style={styles.empty}>
            No sports match “{query}”
          </T>
        )}
      </View>

      <SkillSheet sport={sheet} current={sheet ? levelOf(sheet.id) : undefined} onConfirm={confirm} onRemove={remove} onClose={() => setSheet(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 16 },
  search: { marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, borderBottomColor: ob.white30, paddingBottom: 6 },
  searchInput: { outlineWidth: 0, flex: 1, minWidth: 0, color: ob.white, fontFamily: fontFamily.bodyBold, fontSize: 17, paddingVertical: 6 },
  filtersBleed: { marginHorizontal: -SIDE, marginTop: 16, flexGrow: 0, flexShrink: 0 },
  filters: { paddingHorizontal: SIDE, gap: 8 },
  filter: { height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: ob.white25, paddingHorizontal: 16, justifyContent: 'center' },
  filterOn: { backgroundColor: ob.lime, borderColor: ob.lime },
  count: { marginTop: 18 },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { height: 112, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, gap: 6 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  tileCircle: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  tileName: { alignSelf: 'stretch' },
  levelTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: ob.blue, borderRadius: 8, paddingHorizontal: 6, height: 18, marginTop: -2 },
  tick: { position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: ob.blue, alignItems: 'center', justifyContent: 'center' },
  empty: { marginTop: 12 },
});

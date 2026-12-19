import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { SKILL_LEVELS } from '@/components/ui/SkillLevel';
import { OPEN_CHALLENGE_SPORTS, openFormatsOf } from '@/config/challengeFormats';
import { bindOpenUser, browseOpen, joinOpenChallenge, listOpenChallenges, type OpenChallenge, type OpenFilters, type OpenListRow, type OpenTab } from '@/services/openChallenges';
import { groundById } from '@/services/teamChallenges';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { OpenCard } from './openParts';
import { sportName } from './parts';
import { Btn, ChipRow, Choice, Empty, Page, Pick, Seg, useRun } from './ui';

const TABS: { key: OpenTab; label: string }[] = [
  { key: 'featured', label: 'Featured' },
  { key: 'nearby', label: 'Nearby' },
  { key: 'trending', label: 'Trending' },
  { key: 'new', label: 'New' },
];
export function useOpenList() {
  const { user, isGuest } = useSession();
  const { centre } = useJoin();
  const [list, setList] = useState<OpenListRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { busy, run } = useRun();
  const reload = useCallback(() => {
    bindOpenUser(isGuest ? null : user);
    return listOpenChallenges(centre)
      .then((l) => (setList(l), setFailed(false)))
      .catch(() => setFailed(true));
  }, [centre, user, isGuest]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const join = (c: OpenChallenge) => user && run(c.id, () => joinOpenChallenge(user, c.id), () => reload(), c.approval ? 'Request sent to the organizer' : `You're in: ${c.title}`);
  return { list, failed, reload, join, busy, meId: user?.id };
}

/** /challenge/open: public challenges to join, and the way to post one. */
export function OpenScreen() {
  const { list, failed, reload, join, busy, meId } = useOpenList();
  const [tab, setTab] = useState<OpenTab>('featured');
  const [f, setF] = useState<OpenFilters>({});
  const set = (p: Partial<OpenFilters>) => setF((x) => ({ ...x, ...p }));
  const shown = list ? browseOpen(list, tab, f) : null;
  const filtered = Object.values(f).some(Boolean);
  return (
    <Page title="Open challenge" sub="Join a public challenge or post yours" floating={<Btn label="Create open challenge" icon="add" onPress={() => router.push('/challenge/open/new')} />}>
      <View style={st.top}>
        <Seg label="Open challenges" items={TABS} value={tab} onChange={setTab} />
        <ChipRow>
          <Pick any="All sports" title="Sport" value={f.sport} onChange={(sport) => set({ sport, format: undefined })} options={OPEN_CHALLENGE_SPORTS.map((v) => ({ v, label: sportName(v) }))} />
          <Pick any="Any place" title="Location" value={f.city} onChange={(city) => set({ city })} options={[...new Set((list ?? []).flatMap((c) => groundById(c.groundId)?.area ?? []))].map((v) => ({ v, label: v }))} />
          <Pick any="Any date" title="Date" value={f.date} onChange={(date) => set({ date })} options={[{ v: 'weekend', label: 'This weekend' }, { v: 'week', label: 'Next 7 days' }, { v: 'month', label: 'Next 30 days' }]} />
          <Pick any="Any level" title="Skill level" value={f.skill} onChange={(skill) => set({ skill })} options={SKILL_LEVELS.map((l) => ({ v: l.id, label: l.label }))} />
        </ChipRow>
        <ChipRow>
          {f.sport && <Pick any="Any format" title="Format" value={f.format} onChange={(format) => set({ format })} options={openFormatsOf(f.sport).map((x) => ({ v: x.id, label: x.label }))} />}
          <Choice label="Slots available" on={!!f.hasSlots} onPress={() => set({ hasSlots: !f.hasSlots })} />
        </ChipRow>
      </View>
      {failed && !list ? (
        <Empty icon="cloud-offline-outline" title="Could not load challenges" text="Check your connection and try again." action="Try again" onAction={reload} />
      ) : !shown ? (
        [0, 1].map((i) => <Skeleton key={i} width="100%" height={240} r={16} />)
      ) : !shown.length ? (
        <Empty icon="globe-outline" title={filtered ? 'No challenges match' : 'Nothing here yet'} text={filtered ? 'Try fewer filters, or post your own.' : 'Post the first one, or look in another tab.'} action={filtered ? 'Clear filters' : undefined} onAction={() => setF({})} />
      ) : (
        <View style={st.list}>
          {shown.map((c) => (
            <OpenCard key={c.id} c={c} meId={meId} onJoin={join} busy={busy === c.id} />
          ))}
        </View>
      )}
    </Page>
  );
}
const st = StyleSheet.create({ top: { gap: 12 }, list: { gap: 14 } });

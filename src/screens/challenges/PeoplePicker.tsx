import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { PLAYER_CHALLENGE_SPORTS } from '@/config/challengeFormats';
import { useSquadSession } from '@/screens/squad/kit';
import { findPeople, type ChallengePlayer } from '@/services/challengePlayers';
import { Empty, Person, Radio, Rows, Search } from './ui';

export type Pickable = { id: string; name: string; initials: string };
/** Friends first, then players by name or MM ID. `max` 1 = a single choice. `hide`: already in. */
export function PeoplePicker({ value, onChange, max, sports = PLAYER_CHALLENGE_SPORTS, hide = [] }: { value: Pickable[]; onChange: (p: Pickable[]) => void; max: number; sports?: string[]; hide?: string[] }) {
  const { me } = useSquadSession();
  const [text, setText] = useState('');
  const [list, setList] = useState<{ q: string; items: ChallengePlayer[] } | null>(null);
  const meId = me?.id;
  const key = sports.join();
  useEffect(() => {
    let alive = true;
    const t = setTimeout(
      () =>
        findPeople(text, key.split(','), meId)
          .then((items) => alive && setList({ q: text, items }))
          .catch(() => alive && setList({ q: text, items: [] })),
      text ? 300 : 0,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [text, key, meId]);
  const ids = new Set(value.map((v) => v.id));
  const toggle = (p: ChallengePlayer) => onChange(ids.has(p.id) ? value.filter((v) => v.id !== p.id) : max === 1 ? [p] : [...value, p].slice(0, max));
  const items = list?.items.filter((p) => !hide.includes(p.id)) ?? [];
  return (
    <View style={{ gap: 14 }}>
      <Search value={text} onChange={setText} placeholder="Player name or MM ID" />
      {!list ? (
        <Skeleton width="100%" height={140} r={16} />
      ) : !items.length ? (
        <Empty icon="search-outline" title="No players found" text="Check the name or MM ID." />
      ) : (
        <Rows>
          {items.map((p) => (
            <Radio key={p.id} check={max > 1} left={<Person id={p.id} name={p.name} initials={p.initials} />} title={p.name} sub={[p.city, p.verified ? 'Verified' : undefined].filter(Boolean).join(' · ')} on={ids.has(p.id)} disabled={max > 1 && !ids.has(p.id) && value.length >= max} onPress={() => toggle(p)} />
          ))}
        </Rows>
      )}
    </View>
  );
}

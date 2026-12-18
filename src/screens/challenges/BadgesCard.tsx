import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { T } from '@/screens/onboarding/kit';
import { useBadge } from '@/services/badges';
import { myTeams, type MyTeamInfo } from '@/services/teamChallenges';
import type { SessionUser } from '@/services/auth.model';
import { ch } from '@/theme';
import { BadgeSheet } from './BadgeSheet';
import { Crest } from './Crest';
import { Heavy } from './ChallengeSheet';

type Target = { id: string; name: string; initials: string; kind: 'team' | 'player' };
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Profile → Badges: the player's own badge and each team's (captains / admins can change a team's). */
export function BadgesCard({ user }: { user: SessionUser }) {
  const [teams, setTeams] = useState<MyTeamInfo[]>([]);
  const [editing, setEditing] = useState<Target | null>(null);
  useEffect(() => {
    let alive = true;
    myTeams().then((t) => alive && setTeams(t));
    return () => {
      alive = false;
    };
  }, []);
  const me: Target = { id: user.id, name: user.name, initials: initialsOf(user.name), kind: 'player' };
  return (
    <View style={styles.card}>
      <Heavy size={20} accessibilityRole="header">
        Badges
      </Heavy>
      <T size={13} w={500} color={ch.muted}>
        Upload a logo or photo, pick a colour, or keep the default. Shown wherever you appear in challenges.
      </T>
      <BadgeRow t={me} user={user} sub="You" onEdit={() => setEditing(me)} />
      {teams.map((t) => {
        const can = t.role !== 'member';
        const target: Target = { id: t.id, name: t.name, initials: t.initials, kind: 'team' };
        return (
          <BadgeRow
            key={t.id}
            t={target}
            sub={can ? `Team · ${t.role === 'captain' ? 'Captain' : 'Admin'}` : 'Team · only captains and admins can change it'}
            onEdit={can ? () => setEditing(target) : undefined}
          />
        );
      })}
      <BadgeSheet target={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

function BadgeRow({ t, user, sub, onEdit }: { t: Target; /** Me: my profile picture unless I set a badge. */ user?: SessionUser; sub: string; onEdit?: () => void }) {
  const b = useBadge(t.id);
  const kind = b.logo ? (t.kind === 'player' ? 'Photo' : 'Logo') : b.color ? 'Colour' : 'Default';
  return (
    <View style={styles.row}>
      {user && !b.logo && !b.color ? <MyAvatar user={user} size={46} /> : <Crest id={t.id} name={t.name} initials={t.initials} size={46} />}
      <View style={styles.flex}>
        <T size={15} w={700} color={ch.text} numberOfLines={1}>
          {t.name}
        </T>
        <T size={12} w={500} color={ch.muted} numberOfLines={2}>
          {sub} · {kind}
        </T>
      </View>
      {onEdit && (
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Change badge for ${t.name}`} style={styles.edit}>
          <Ionicons name="color-palette-outline" size={16} color={ch.navy} />
          <T size={14} w={700} color={ch.navy}>
            Edit
          </T>
        </Pressable>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: ch.white, borderRadius: 18, borderWidth: 1, borderColor: ch.border, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  edit: { height: 36, borderRadius: 18, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ch.grey },
});

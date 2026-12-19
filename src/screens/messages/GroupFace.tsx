import { StyleSheet, View } from 'react-native';
import { UserBadge } from '@/components/ui/UserBadge';
import type { UserLite } from '@/squad/types';

/** A group's picture: two of its members, side by side on the diagonal. */
export function GroupFace({ users, size }: { users: UserLite[]; size: number }) {
  if (users.length < 2) return users[0] ? <UserBadge user={users[0]} size={size} /> : null;
  const s = Math.round(size * 0.59);
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <UserBadge user={users[1]!} size={s} style={styles.back} />
      <UserBadge user={users[0]!} size={s} style={styles.front} />
    </View>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', top: 0, right: 0 },
  front: { position: 'absolute', bottom: 0, left: 0 },
});

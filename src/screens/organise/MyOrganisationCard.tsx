import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { inMyAccount } from '@/organise/rules';
import { LinkCard } from '@/screens/account/ExpandCard';
import { organise } from '@/services/organise';
import { useOnNotification } from '@/services/notifyCenter';
import { useOrganiseSession } from './kit';

/** My Account: opens My Organisation. Nothing at all for anyone without an organisation that Mera Maidaan has verified. */
export function MyOrganisationCard() {
  const { me } = useOrganiseSession();
  const [info, setInfo] = useState<{ names: string[]; tournaments: number; waiting: number } | null>(null);
  const meId = me?.id ?? null;
  const load = useCallback(() => {
    if (!meId) return;
    (async () => {
      const orgs = (await organise.myOrganisations()).filter(inMyAccount);
      if (!orgs.length) return setInfo(null);
      const stats = await Promise.all(orgs.map((o) => organise.orgDashboard(o.id)));
      setInfo({ names: orgs.map((o) => o.name), tournaments: stats.reduce((n, d) => n + d.total, 0), waiting: stats.reduce((n, d) => n + d.pendingEntries, 0) });
    })().catch(() => {}); // Offline: keep what is shown.
  }, [meId]);
  useFocusEffect(load);
  // The card appears as soon as Mera Maidaan verifies the organisation.
  useOnNotification(load);

  if (!meId || !info) return null;
  const { names, tournaments, waiting } = info;
  return (
    <LinkCard
      icon="business-outline"
      title={names.length > 1 ? 'My Organisations' : 'My Organisation'}
      sub={[
        waiting ? `${waiting} to approve` : `${tournaments} ${tournaments === 1 ? 'tournament' : 'tournaments'}`,
        names.length > 1 ? `${names.length} organisations` : names[0],
      ].join(' · ')}
      onPress={() => router.push('/profile/organisation')}
    />
  );
}

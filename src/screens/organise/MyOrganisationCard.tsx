import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { inMyAccount } from '@/organise/rules';
import { NavyLinkCard } from '@/screens/account/StatCards';
import { organise } from '@/services/organise';
import { useOnNotification } from '@/services/notifyCenter';
import { useOrganiseSession } from './kit';

const BUILDING =
  'M4.5 20.5V4.8c0-.7.6-1.3 1.3-1.3h6.4c.7 0 1.3.6 1.3 1.3v15.7M13.5 9.5h4.7c.7 0 1.3.6 1.3 1.3v9.7M2.5 20.5h19M7.6 7.5h2.8M7.6 11.3h2.8M7.6 15.1h2.8M16.5 13.3v.01M16.5 16.8v.01';

/** My Account: opens My Organisation. Nothing at all for anyone without an organisation that Mera Maidaan has verified. */
export function MyOrganisationCard() {
  const { me } = useOrganiseSession();
  const [info, setInfo] = useState<{ several: boolean; tournaments: number; waiting: number } | null>(null);
  const meId = me?.id ?? null;
  const load = useCallback(() => {
    if (!meId) return;
    (async () => {
      const orgs = (await organise.myOrganisations()).filter(inMyAccount);
      if (!orgs.length) return setInfo(null);
      const stats = await Promise.all(orgs.map((o) => organise.orgDashboard(o.id)));
      setInfo({ several: orgs.length > 1, tournaments: stats.reduce((n, d) => n + d.total, 0), waiting: stats.reduce((n, d) => n + d.pendingEntries, 0) });
    })().catch(() => {}); // Offline: keep what is shown.
  }, [meId]);
  useFocusEffect(load);
  // The card appears as soon as Mera Maidaan verifies the organisation.
  useOnNotification(load);

  if (!meId || !info) return null;
  const { several, tournaments, waiting } = info;
  return (
    <NavyLinkCard
      icon={BUILDING}
      name={several ? 'My Organisations' : 'My Organisation'}
      label={waiting ? 'To approve' : tournaments === 1 ? 'Tournament' : 'Tournaments'}
      value={waiting || tournaments}
      onPress={() => router.push('/profile/organisation')}
    />
  );
}

import { useLocalSearchParams, router } from 'expo-router';
import { groupOf, invitesOf } from '@/services/challengeInbox';
import { HistoryTab, InvitationsTab, MyTab, useMyRows } from './ManageTabs';
import { Page, Seg } from './ui';

type Tab = 'my' | 'invitations' | 'history';

/** /challenge/mine: every challenge of the player, invitations received and sent, and results. `?tab=` opens a part. */
export function ManageScreen() {
  const { tab: asked } = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = asked === 'invitations' || asked === 'history' ? asked : 'my';
  const d = useMyRows();
  const rows = d.rows ?? [];
  const waiting = invitesOf(rows, d.fitness.challenges, d.meId, () => '').filter((i) => i.way === 'received' && i.state === 'pending').length;
  return (
    <Page title="My challenges" sub="All types in one place">
      <Seg<Tab>
        label="Challenge sections"
        value={tab}
        onChange={(t) => router.setParams({ tab: t })}
        items={[
          { key: 'my', label: 'All', count: rows.filter((r) => groupOf(r) === 'needs').length },
          { key: 'invitations', label: 'Invitations', count: waiting },
          { key: 'history', label: 'History' },
        ]}
      />
      {tab === 'my' && <MyTab d={d} />}
      {tab === 'invitations' && <InvitationsTab d={d} />}
      {tab === 'history' && <HistoryTab d={d} />}
    </Page>
  );
}

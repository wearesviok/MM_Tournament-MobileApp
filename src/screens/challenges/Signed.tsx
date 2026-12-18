import type { ReactNode } from 'react';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { Empty, Page } from './ui';

/** Challenge pages are for signed-in players. A guest who opens one by link is asked to sign in, then lands back here. */
export function Signed({ title, children }: { title: string; children: ReactNode }) {
  const { isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  if (!isGuest) return children;
  return (
    <Page title={title}>
      <Empty icon="lock-closed-outline" title="Sign in to continue" text="Challenges are for registered players." action="Sign in" onAction={() => requireAuth('sendChallenge')} />
    </Page>
  );
}

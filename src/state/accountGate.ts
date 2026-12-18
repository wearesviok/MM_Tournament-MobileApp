import type { GateAction } from './loginGate';

type Ask = (action: GateAction, run: () => void) => void;

/** Set by <LoginGateProvider>. */
let ask: Ask | null = null;
export const setAccountGate = (f: Ask | null) => {
  ask = f;
};

/**
 * Guests can look at the pages and lists; opening anything inside (a match, player, team, video…) asks them to sign in
 * first, and it opens once they have. For functions outside components; inside one, useLoginGate() does the same.
 */
export const withAccount: Ask = (action, run) => (ask ? ask(action, run) : run());

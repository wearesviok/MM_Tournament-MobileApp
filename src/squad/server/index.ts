import { messaging } from '@/messaging';
import { createSquadServer } from './server';
import { seedSquads } from './seed';
import { seedChats } from './seedChats';

/** The in-app Squad backend instance (mock mode). Seeded once, lazily. */
export const squadServer = createSquadServer({ messaging });
let seeded: Promise<void> | null = null;
export const squadServerReady = () => (seeded ??= seedSquads(squadServer).then(() => seedChats(squadServer)));

export { createSquadServer, type Ctx, type SquadServer } from './server';
export { SquadError, isSquadError, type SquadErrorCode } from './errors';

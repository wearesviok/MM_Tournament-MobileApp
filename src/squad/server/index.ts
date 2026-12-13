import { messaging } from '@/messaging';
import { createSquadServer } from './server';
import { seedSquads } from './seed';

/** The in-app Squad backend instance (mock mode). Seeded once, lazily. */
export const squadServer = createSquadServer({ messaging });
let seeded: Promise<void> | null = null;
export const squadServerReady = () => (seeded ??= seedSquads(squadServer));

export { createSquadServer, type Ctx, type SquadServer } from './server';
export { SquadError, isSquadError, type SquadErrorCode } from './errors';

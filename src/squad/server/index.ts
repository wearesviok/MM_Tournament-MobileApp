import { messaging } from '@/messaging';
import { createSquadServer } from './server';

/** The in-app Squad backend instance. Starts empty; holds only what the player adds in this session. */
export const squadServer = createSquadServer({ messaging });

export { createSquadServer, type Ctx, type SquadServer } from './server';
export { SquadError, isSquadError, type SquadErrorCode } from './errors';

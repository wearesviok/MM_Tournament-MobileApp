import { createInAppMessages } from './inAppMessages';
import type { MessagingPort } from './port';

/** The app's single Messages port. Swap for the shared Messages service adapter here; nothing else changes. */
export const messaging: MessagingPort & { reset?: () => void } = createInAppMessages();

export * from './port';

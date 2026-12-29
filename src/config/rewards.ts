/**
 * Rewards configuration (design phase). Amounts here are the *offer* shown
 * on Home, never a user's balance. TODO(api): read from the rewards service.
 */
export const REFERRAL_BONUS_POINTS = 200;

/** Where a friend gets the app: goes into the invite message. Null until the app is in the stores, and then the message has only the code. */
export const APP_LINK: string | null = null;

/**
 * What a guest can open (owner's rule, Dec 2026): Home, the Tournaments list and the sign-in pages. Everything inside
 * asks them to sign in first, also from a shared link.
 */
const GUEST_PAGES = ['index', 'onboarding', '(tabs)', 'profile/index', 'support/index', '+not-found', '_sitemap'];
const GUEST_TABS = ['index', 'tournaments', 'passport'];

/** `route` is a file name under src/app (or src/app/(tabs) for a tab). Profile, Support and Passport show guests their own sign-in page. */
export const guestCanOpen = (route: string) => GUEST_PAGES.includes(route);
export const guestCanOpenTab = (route: string) => GUEST_TABS.includes(route);

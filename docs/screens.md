# Mera Maidaan: Screen Inventory (Design Phase 1)

Reference for **Phase 2 (backend)**. It lists every screen, its route, the states it must support, and which actions guests can take versus which need login.

- **Data**: screens read only from `data` (`src/data/index.ts`), which implements the `DataService` interface in `src/data/DataService.ts`. Phase 2 swaps `mockDataService` for a real implementation. Screens stay unchanged.
- **Login gate**: every login-required action goes through `useLoginGate().requireAuth(action, onAllowed)` (`src/state/loginGate.tsx`). Its copy lives in i18n under `gate.<action>`.
- **States**: every data screen uses `useAsync` and renders **loading** (skeletons), **empty**, **error** (retry) and **offline** (banner + retry).
  - Preview any state with `?state=loading|empty|error|offline` on web, or with Profile → *Preview states* on a device.
- **Strings**: all UI text lives in `src/i18n/en.ts`. **English only for now.** Malayalam was descoped and can be added later as `src/i18n/ml.ts` with the same shape, without changing the screens.

Status legend: ✅ designed · 🟡 placeholder route (next batch)

---

## Global guest rules (enforce server-side in phase 2)

| Rule | Phase 1 implementation | Phase 2 must |
|---|---|---|
| Guests never see phone numbers, emails, addresses, medical info | Public types (`PublicPlayer`, `Ground.landmark`) have no such fields | Strip them in API/RLS, never just in the UI |
| Private videos / unapproved clips hidden | `mockDataService.listHighlights` filters `approved && visibility==='public'` (2 seeded clips are filtered out) | Same filter server-side |
| Private profiles hidden | `getPlayer` filters `visibility==='public'` | Same |
| Children: first name + last initial, no photo unless the parent allowed it, no contact/messaging | Mock minors use "Arjun M." and `showPhoto:false`. Crests use initials, not photos | Store the full name privately and serve `displayName` reduced. Gate the photo on parental consent |
| Guests cannot message anyone | No messaging UI exists for guests | No messaging endpoints for anon role |

**Login-required actions** (all open the contextual sheet, screen 7): Sports Passport, AI Talent ID, join a game, tournament registration, ground booking, team creation, live scoring, personal dashboard, follow, save, like.

---

## 0 · Splash ✅
- **Route**: `/` (`src/app/index.tsx`) → `src/screens/SplashScreen.tsx`
- **Native splash**: `#071B49` with `assets/splash-logo.png` at 140 px (`app.json` → `expo-splash-screen`). It is hidden in the animated splash's `onLayout`, so there's no white flash.
- **Timeline**: `src/screens/splash/timeline.ts`. One UI-thread clock drives everything, and the streaks use sine ease-in-out:
  - boundary streaks 0–1.8 s
  - penalty-box flash 1.8–3.0 s
  - halfway streaks 1.9–2.9 s
  - circle streak 2.9–4.2 s
  - logo pulse 3.3–4.0 s
  - trails fade over 0.8 s
- **Athlete loader**: `src/screens/splash/athletePoses.ts` + `AthleteLoader.tsx`.
  - A joint skeleton (head, shoulders, elbows, hands, hips, knees, feet) loops cricket bowling → football kick → badminton jump smash → cycling.
  - Each action takes 1.1–1.2 s and uses keyframes with per-segment easing (anticipation, then follow-through).
  - Between sports, the joints morph over 350 ms (ease-in-out), and the props (ball, football, racket + shuttle, bike) fade and scale.
- **States**
  - *Normal*: plays the animation. The 300 ms white fade starts when the circle streak lands on the ring (4.2 s), then goes to `/welcome` on first launch, otherwise to `/(tabs)`.
  - *Still loading at 4.2 s* (fonts or saved session): holds the final frame with the athlete looping.
  - *Hard cap*: continues at **6 s** regardless (offline-safe).
  - *Reduce Motion*: shows a still frame (cricket delivery pose) for 3.5 s, then the same white fade.
  - *Design preview*: `/?splashHold` on web simulates a slow load to see the whole loop.
- **Actions**: none.

## 1 · Welcome / Onboarding ✅
- **Route**: `/welcome` → `src/screens/WelcomeScreen.tsx`
- **Content**: 3 swipeable slides (Play tournaments · Follow live scores · Build your Sports Passport) and page dots (44 pt targets).
- **States**: static content, so no loading/empty/error states are needed.

| Action | Guest | Notes |
|---|---|---|
| Create Account | ✅ | → `/auth/create?returnTo=/(tabs)` |
| Sign In | ✅ | → `/auth/sign-in?returnTo=/(tabs)` |
| Continue as Guest | ✅ | sets `hasOnboarded`, guest mode → `/(tabs)` |

## 2 · Home ✅ (tournament-first)
- **Route**: `/(tabs)` (index) → `src/screens/HomeScreen.tsx`
- **Data**:
  - `data.getHomeFeed(area)` → `live`, `upcomingTournaments`
  - `data.listGroups(area)` → clubs. **No endpoint yet:** in `__DEV__` it returns flagged `isSample` records, shown with a "Sample" tag. Production returns `[]`.
- **Layout**
  - **Navy top:**
    - Header: avatar, "Hello Guest" or the user's first name, and an area picker. Search and Notifications buttons on the right.
    - Hero: "Find your game" plus a subtitle.
    - Sport chips: All, Cricket, Football, Badminton, Pickleball, Basketball, Cycling, then "All sports" → `/sports`.
    - **Live now**: a peeking carousel of 150 pt cards (85% width) with dots.
  - **Grey sheet:**
    - Four action cards
    - Upcoming tournaments (max 3)
    - Clubs and communities (max 3)
- **Sport chips** filter Live now and Upcoming tournaments.
- **Live now**
  - Hidden when nothing is live. It falls back to a "Starting soon" carousel of upcoming tournaments, and hides entirely if that is empty too.
  - Loading shows 1 skeleton card; an error shows a compact retry row.
- **States**
  - Upcoming tournaments: skeletons, empty ("No upcoming tournaments near {area} yet" + gated "Organise one"), and retry.
  - Clubs: skeletons, empty (lime "Explore clubs and communities" banner), and retry.
  - Preview with `?state=nolive` (Starting soon), `loading`, `empty`, `error` or `offline`.

| Action | Guest | Login-required | Goes to |
|---|---|---|---|
| Change area | ✅ | | area sheet |
| Search / Notifications | ✅ | | `/search`, `/notifications` 🟡 |
| Sport chip / All sports | ✅ | | filter / `/sports` 🟡 |
| Live card | ✅ | | `/match/[id]` |
| Join tournament card | ✅ | | Tournaments tab |
| Challenge card | | 🔒 `sendChallenge` | `/challenges` 🟡 |
| Find players card | ✅ | | `/players` 🟡 |
| Organise tournament card / "Organise one" | | 🔒 `createTournament` | `/organise` 🟡 |
| Tournament row / See all | ✅ | | `/tournament/[id]` / Tournaments tab |
| Club row / See all | ✅ | | `/groups/[id]` / `/groups` 🟡 |
| Join club | | 🔒 `joinGroup` | `/groups/[id]` |

**Resume after login**: `requireAuth(action, onAllowed)` keeps `onAllowed` as the pending intent. After sign-in, the user returns to the original screen and the intent runs. For example, Organise → sign in → lands on `/organise`.

## Tabs (floating pill): Home ✅ · Tournaments 🟡 · Highlights 🟡 · Teams 🟡 · Passport ✅ (guest)
- **Routes**: `/(tabs)/index`, `/(tabs)/tournaments`, `/(tabs)/highlights`, `/(tabs)/teams`, `/(tabs)/passport`
- **Bar**: 64 pt navy pill with 16 pt side margins, sitting above the bottom safe area. Tab screens pad their content with `useTabBarSpace()`.
- **Passport**
  - Guest: the "Build your Sports Passport" prompt.
  - Signed in: links to **Profile and settings** (`/profile`). There is no Profile tab.

## 3 · Live Scores 🟡 · Match Centre 🟡
- **Routes**: `/live`, `/match/[id]`
- **Planned states**: loading/empty/error/offline. Filters: sport × Live/Today/Results. Match centre: Navy scoreboard, timeline, public line-ups, "last updated".
- **Login-required**: `follow`, `liveScoring`.

## 4 · Tournament Discovery 🟡
- **Route**: `/(tabs)/tournaments`
- **Planned**: search; filters (sport, date, area, fee, team/solo, age group); list/map toggle.
- **Login-required**: `save`.

## 5 · Match Highlights 🟡
- **Route**: `/highlights?start=<clipId>`
- **Planned**: vertical feed, Goal of the Week, Best Performance. Share works for guests.
- **Login-required**: `like`, `save`.

## 6 · Tournament Details 🟡
- **Route**: `/tournament/[id]`
- **Planned**: tabs Overview · Fixtures · Standings · Results · Teams, plus a sticky **Join Tournament** CTA.
- **Login-required**: `joinTournament` (opens screen 7), `follow`, `save`, `createTeam`.

## 7 · Login Required sheet ✅ (component) / 🟡 (polish + return flow)
- **Where**: `src/state/loginGate.tsx`, provided at the root.
- **Copy variants**: `joinTournament`, `follow`, `save`, `like`, `bookGround`, `createTeam`, `passport`, `joinGame`, `talentId`, `liveScoring`, `dashboard`.
- **Buttons**: Create Account (lime), Sign In, "Not ready? Continue exploring as Guest". The sheet passes `returnTo=<current path>` so fake sign-in returns to the same screen.

## 8 · Profile (registered) 🟡 · Create Account flow 🟡
- **Routes**: `/(tabs)/profile`, `/auth/create`, `/auth/sign-in`. These are currently a temporary **DESIGN PREVIEW** fake sign-in (demo user "Arun T.").
- **Planned flow**:
  1. phone
  2. OTP
  3. name + photo
  4. date of birth → if under 18: parent/guardian phone + OTP + consent
  5. role
  6. sports
  7. consents

---

## Phase 2 notes
- `groundById` / `tournamentById` are synchronous mock lookups used by cards. Phase 2 should denormalise `groundName`/`area` onto `Tournament` and `Match` responses (or prefetch reference data).
- Mock dates are relative to "now" (`src/mocks/time.ts`).
- `previewScenario` (`src/data/previewScenario.ts`) and `AuthPreviewScreen` are **design-only**. Remove them in phase 2.

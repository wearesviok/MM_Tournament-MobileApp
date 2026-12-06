# Mera Maidaan: Screen Inventory (Design Phase 1)

Reference for **Phase 2 (backend)**. It lists every screen, its route, the states it must support, and which actions guests can take versus which need login.

- **Data**: screens read only from `data` (`src/data/index.ts`), which implements the `DataService` interface in `src/data/DataService.ts`. `data` is `mockDataService` when `EXPO_PUBLIC_USE_MOCKS=1`, and otherwise `apiDataService` (the tournament backend). Screens stay unchanged.
  - **Home in API mode** hides every section that has no API (`data.features`, `homeSections()`). Today that means Clubs & communities. Live, promos, upcoming tournaments, the action cards and the corporate banner stay.
  - The join, challenge and auth services (`src/services/*.ts`) switch between mock and API the same way.
- **Login gate**: every login-required action goes through `useLoginGate().requireAuth(action, onAllowed)` (`src/state/loginGate.tsx`). Its copy lives in i18n under `gate.<action>`.
- **States**: every data screen uses `useAsync` and renders **loading** (skeletons), **empty**, **error** (retry) and **offline** (banner + retry).
  - Preview any state with `?state=loading|empty|error|offline` on web, or with Profile → *Preview states* on a device (mock mode only).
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

## 2 · Home ✅ (v2: Maidaan Blue)
- **Route**: `/(tabs)` (index) → `src/screens/HomeScreen.tsx`. 390 pt base.
- **Colours**: v2 tokens in `src/theme/colors.ts`: `blue`, `blueDeep`, `lime`, `coolWhite`, `ink`, `muted`, `line`, `blueTint` and their opacities. No hex or rgba literals in the Home or dock components (grep-audited).
- **Fonts**: headings use Barlow 800/900 (wide, matching the mockup), score digits use Barlow Condensed 900, and body text uses Barlow. These stand in for Montserrat and Inter.
- **Hero** (`HeroBanner`, `ProfileHeader`)
  - Header: ringed avatar (guest → sign-in sheet; signed in → Passport), "Hello Guest", location, Search, Notifications (lime unread dot).
  - Two lime bands at −35° that pass below the headline (so the lime "HERE." never sits on lime).
  - A Deep Blue arch with a dashed outline: a **placeholder** for the athlete photo (pass `athlete` to `HeroBanner` once the asset exists).
  - "THE / GAME / STARTS / HERE."
- **Cool White sheet** (overlaps the hero by 24 pt)
  - 4 `ActionCard`s (184 pt), each with:
    - a heavy title and short description
    - a lime count pill ("From ₹500", "25+ teams", "160+ players", "8 this month"), hidden without data
    - a lime arrow pill
    - its own line illustration (`components/home/ActionArt.tsx`)
  - **Explore sports** (`SportTile`): light rounded-square boxes with navy icons, then a lime "More sports" (•••). They filter Live, Upcoming and Clubs.
  - **Live now**: photo banners (`LiveMatchCard`), each with:
    - a "● LIVE · stage" tag
    - the tournament title
    - a score line (overs once)
    - a lime "Match centre" label and the key status
    - page dots below
    - hidden entirely when nothing is live
  - **Upcoming tournaments**: a horizontal swipe row of photo cards (`TournamentCard`), each with:
    - a sport chip and status pill
    - an eyebrow line, title, dates and venue
    - an Entry | Prize | spots-filled panel
    - page dots below
  - **Clubs & communities** (`ClubRow`).
  - Photos: `assets/photos/` (Unsplash, credits in `CREDITS.md`). Phase 2 should use API photo URLs.
  - DEV sample data stays flagged `isSample` internally but is **not labelled in the UI** (owner request).
- **Data**:
  - `getHomeFeed`
  - `getHomeStats`: unread count, DEV sample.
  - `listGroups`: **stub**, DEV-only `isSample` clubs with a "Sample" tag.
- **States**
  - Live: skeleton, retry row, or hidden.
  - Clubs and tournaments: skeletons, empty states ("Explore clubs near you" card; "No upcoming tournaments near {area} yet" + "Organise one"), and retry.
  - Preview with `?state=loading|nolive|error|empty|offline`.

| Action | Guest | Login-required | Goes to |
|---|---|---|---|
| Avatar | | 🔒 `account` sheet | Passport |
| Location / Search / Notifications | ✅ | | area sheet, `/search`, `/notifications` 🟡 |
| Explore Tournaments | ✅ | | Tournaments tab |
| Challenge | | 🔒 `sendChallenge` | `/challenges` 🟡 |
| Find Players | ✅ | | `/players` 🟡 |
| Organise / "Organise one" | | 🔒 `createTournament` | `/organise` 🟡 |
| Live card / See all | ✅ | | `/match/[id]` / `/live` 🟡 |
| Sport tile / View 40+ | ✅ | | filter / `/sports` 🟡 |
| Club row / View / See all | ✅ | | `/groups/[id]` / `/groups` 🟡 |
| Join club | | 🔒 `joinGroup` | `/groups/[id]` |
| Tournament card / View all | ✅ | | `/tournament/[id]` / Tournaments tab |

**Resume after login**: verified that Organise → `/organise` and Challenge → `/challenges`.

## Tabs: Floating Dock ✅ · Home ✅ · Tournaments 🟡 · Highlights 🟡 · Teams 🟡 · Passport ✅ (guest)
- **Component**: `FloatingDockTabBar` (`src/components/ui/TabBar.tsx`), the custom `tabBar` of the existing Tabs navigator.
- **Shape**: Deep Blue 66 pt capsule, 16 pt side margins, 10 pt above the safe area, lime border at 35%. The active tab is a 52 pt lime pill.
- **Active tab**: a lime pill (icon + label in a row) that slides and resizes with a Reanimated spring (≈250 ms) while the icons cross-fade.
- **Inactive tabs**: icon + 8.5 pt label, or icon-only at ≤ 360 pt (the accessibility label keeps the full name).
- Haptic selection feedback on native.
- Tab screens pad their content with `useTabBarSpace()` (dock + inset + gap + 24).
- **Passport**: guest prompt; signed in → Profile and settings (`/profile`).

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

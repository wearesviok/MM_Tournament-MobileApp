# Tournament backend + mm-users: design

Date: 2026-12-06. Status: approved by the owner on 2026-12-06 ("Proceed with all").

## 1. Intent

Mera Maidaan will have two apps with **one shared account per person**:

- **Tournament app**: `MM_Tournament-MobileApp` (Expo SDK 58), backed by **`mera-maidaan-backend`** (Django).
- **Sports app**: a separate app and backend, built later. It is out of scope here.

Three things are true today:

- The Tournament mobile app has **no backend**. All its data is mock and login is fake.
- `mera-maidaan-backend` already contains a working tournament engine. It also contains many features that are not tournaments.
- `mm-user-profiling` computes player scores but receives no real data yet.

The goal is that a player can sign in on the phone, find a tournament, register and pay, play, and get an MM Score from the results. The same account must later work in the Sports app.

## 2. Decisions already made by the owner

1. **One account across both apps.** The apps look different but share users.
2. **Separate backends.** Tournaments live in `mera-maidaan-backend`; Sports gets its own backend later. There is **no shared database** between them.
3. **A separate users service, built now.** This is a new repo, **`mm-users`**, that owns login and profiles. Both backends trust its tokens.
4. **`mm-user-profiling` is only for scoring.**
5. **The tournament backend exposes only the APIs the mobile app needs.** Everything is cross-checked against `MM_Tournament-MobileApp`.
6. **Local URLs for now.** Public URLs will be set later through configuration only.
7. **`mera-maidaan-mobile` is the future Sports app.** The code in this backend that isn't about tournaments is the starting point for the Sports backend. It is copied out, not deleted (see §5.2). There are **no real users** on any live server yet.
8. **Registration: pay straight away.**
   - First come, first served.
   - When the tournament is full, new entries are waitlisted.
   - When a spot opens, the next waitlisted entry is notified and gets a time window to pay.
   - The organiser can still reject an entry. A rejection is a full refund, including the platform fee.
9. **Challenges: both sides confirm the result, and it does not change the MM Score this round.**
10. **A safety commit of the backend's current state is approved**, on branch `vishal`, local only and not pushed.
11. **Four backend repos.**
    - `mm-users`: login, registration and profiles.
    - `mm-tournaments-backend`: tournaments.
    - `mm-sports-backend`: sports.
    - `mm-user-profiling`: scoring.

    The first three are clones of `mera-maidaan-backend` at `6ecc7f4`. **Everything this spec says about "the tournament backend" or "`mera-maidaan-backend`" as the tournament backend now applies to `mm-tournaments-backend`.** `mera-maidaan-backend` stays as the untouched original.

## 3. Goals, non-goals, anti-goals

**Goals**

- A working end-to-end flow on localhost:
  - phone OTP login, then profile and sports with skill levels;
  - browse tournaments, register (team, solo, singles or doubles), quote, pay with the test gateway, and see the ticket;
  - My Tournaments, with upcoming entries and results;
  - challenges between teams;
  - live and completed match data;
  - verified results flow to `mm-user-profiling`, which updates scores.
- Every API call the mobile app makes is real. Mock mode stays available behind a flag, for design work only.
- A security pass, with each finding fixed or written down.

**Non-goals (this round)**

- The Sports backend, and the old Supabase web project (`MeraMaidaan_Tournament`).
- Google and Apple sign-in. The buttons stay but are disabled in API mode.
- Real push notifications. Device tokens are stored, but nothing is sent yet.
- Real Razorpay checkout in the app. It needs a native module that Expo Go doesn't have, so this round uses the test gateway.
- Organiser screens in the mobile app. Those screens are "coming soon" today.
- Highlights, coaches, clubs and communities, venues and grounds booking, messaging, wallet, and training.

**Anti-goals (a failure even if it "works")**

- Two copies of user data that drift apart, such as a name changed in one place but not the other.
- Phone numbers, dates of birth or other private data reaching other players or guests.
- A fee computed on the phone. Fees are always decided by the server.
- Losing uncommitted work in `mera-maidaan-backend` while trimming it.

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | One database shared by all apps and backends | Simple at first, but every change couples every app, and one breach exposes everything | Rejected |
| B | Login stays inside the tournament backend for now, and moves out later | Fastest start, but moving live users later is risky and blocks the Sports backend | Rejected |
| **C** | **New `mm-users` service; each backend has its own database and trusts `mm-users` tokens** | A few more days now; one id per person everywhere; each backend is independent | **Chosen by the owner** |

**Shaping the tournament API (builder's approach, agreed in principle):**

- The existing `apps/sports` engine stays the only source of tournaments, fixtures and scoring.
- Endpoints are added or reshaped where the mobile app needs them.
- The mobile app gets a real data layer that maps API responses to its screen types.
- We will not build a second, parallel tournament model.

## 5. Architecture

```
MM_Tournament-MobileApp
   │  login, profile, sports and skill levels, player search
   ├──────────────► mm-users            :8001   DB: mm_users
   │                  │ signs RS256 JWTs and publishes JWKS
   │                  │ outbox: profile and level changes ─────┐
   │  everything tournament                                     │
   └──────────────► mera-maidaan-backend :8000  DB: meramaidaan │
                      │ verifies JWTs with mm-users' public key │
                      │ outbox: verified match results ─────────┤
                      ▼                                         ▼
                                              mm-user-profiling :3000 (scores)
```

**Ports:** Windows already runs a local Postgres on 5432, so Docker databases use other host ports (5433 is already used by profiling). The builder picks the ports and lists them in each README.

### 5.1 `mm-users` (new repo, at `MeraMaidaan/mm-users`)

**Stack:** Django 5.2, DRF and SimpleJWT, the same stack as the tournament backend. It is built by **moving** `apps/accounts` (User, OTP, MSG91, tokens) and `apps/interests` (the sports catalogue and per-sport skill level) out of `mera-maidaan-backend`, including their tests. These two apps no longer exist in the tournament backend.

**Owns:**

- User (`usr_…` id, phone, full name, date of birth, gender, avatar, city or area);
- user sports with skill level;
- the sports catalogue;
- OTP, refresh tokens and their blacklist;
- the staff flag.

**Tokens:**

- **RS256.** The private key lives only in mm-users. The public key is published at `GET /.well-known/jwks.json`.
- **Claims:**
  - `iss=mm-users`, `aud=mm-apps`;
  - `sub` and `user_id` (the `usr_…` id);
  - `name`: the **public** display name. Minors get first name plus last initial, so caching it can never leak a full name. Backends refresh their cached copy whenever a token arrives with a different name. Access tokens last one hour, so a renamed player shows the new name within about an hour of using the app. That delay is accepted.
  - `roles` (`["admin"]` when the user is staff);
  - `token_type`, `exp`, `iat`, `jti`.
- **No phone number in the token.** Private data stays in mm-users.
- **Access token lifetime is 1 hour** (it is 24 h today), refresh is 30 days with rotation and blacklist. The mobile app refreshes silently, so a short access token costs the user nothing.

**API (`/v1`), only what the app uses:**

| Endpoint | Used by (mobile) |
|---|---|
| `POST /auth/otp/send`, `POST /auth/otp/resend`, `POST /auth/otp/verify` | onboarding/phone, otp |
| `POST /auth/token/refresh`, `POST /auth/logout` | session |
| `GET /me`, `PATCH /me` (name, dob, gender) | about step, profile |
| `GET /me/sports`, `PUT /me/sports` (sport + level list) | sports step, register screen, challenges skill level |
| `GET /sports` (catalogue) | sports step. The app keeps its local copy as a fallback |
| `GET /users/search?q=` (name only, public fields, signed-in callers, rate-limited) | doubles partner search, find players |
| `GET /users/{id}/public` | partner and opponent names |
| `GET /.well-known/jwks.json` | backends |
| `GET /v1/internal/users/{id}` (service API key) | tournament backend, for organiser contact details. See §7 |

**Public profile fields** are id, display name (minors show first name and last initial), initials, area, sports with levels, and verified. Phone, date of birth and exact location are **never** public.

**Outbox to profiling:**

- When a profile or sport level changes, a row is written to an outbox table in the same transaction.
- `python manage.py run_outbox` delivers it to `mm-user-profiling` (age bracket, declared level per sport) and retries with backoff.
- Without this, profiling would seed every player as a beginner.

### 5.2 `mera-maidaan-backend` (tournament backend)

**Identity:**

- `AUTH_USER_MODEL` stays, but becomes a **thin local user**: `id` is the mm-users id, plus a cached `display_name` and `is_staff`. There is no phone and no password.
- A DRF authentication class verifies the RS256 JWT against cached JWKS, then **creates or updates** the local row (name and staff flag from the claims).
- Existing foreign keys (organiser, registrations, payments, notifications) keep working unchanged.
- The old OTP and token code is deleted from this repo.

**Apps after trimming:**

| Keep | Change | Remove from this repo |
|---|---|---|
| core, sports, payments, notifications, realtime | accounts (thin user, JWT auth class); activities (`Promo` only, moved into a small `home` module) | interests and accounts code (moved to mm-users), messaging, wallet, bookings, community, training; activities' venues, games, events, experts, favourites (except tournament favourites), reports; locations, unless the tournament code depends on it |

**The Sports backend's starting point:**

- Before trimming, the safety-commit state of this repo is cloned to `MeraMaidaan/mm-sports-backend`.
- That copy is left **untouched** this round, so `mera-maidaan-mobile` can still run against it locally.
- Moving it to mm-users happens when the Sports work starts.

**API (`/v1`), cross-checked against the mobile app:**

| Endpoint | Mobile screen or function today |
|---|---|
| `GET /home?lat&lng&area` | Home: `getHomeFeed`, `getHomeStats` (live matches, promos, upcoming tournaments, counts). Highlights, coaches, groups and grounds are not served; the app hides those sections in API mode |
| `GET /tournaments?lat&lng&rangeKm&dateFrom&dateTo&sport&q&filters&sort&page` | TournamentList, TournamentMap. Distance is computed **on the server** |
| `GET /tournaments/{id}` | TournamentDetail, Registered |
| `GET /tournaments/{id}/quote?mode=` | Register: entry fee + platform fee (the platform fee is a setting, default ₹50) |
| `PUT` and `DELETE /me/favourites/tournaments/{id}` | the Save button |
| `GET /me/teams?sport`, `POST /teams` | Register, team mode; challenge-as-team |
| `GET /teams/invites/{code}`, `POST /teams/invites/{code}/accept` | the WhatsApp invite link (`https://meramaidaan.app/…` deep link) |
| `POST /registrations` | Register. Holds a slot (row lock, no overbooking) and returns a payment order |
| `POST /registrations/{id}/confirm` | after checkout; verifies the gateway signature |
| `POST /registrations/{id}/cancel` | My Tournaments; refund rules per policy |
| `GET /me/registrations?status=upcoming\|completed&page` | My Tournaments, the "Up next" strip, results |
| `POST /payments/razorpay/webhook` | server-to-server; already exists |
| `GET /challenges?q&sport&level&from&to&status` | Challenges search |
| `GET /me/challenges?status`, `GET /me/challenges/recent?limit` | My Challenges, recent history |
| `GET /teams/recommended?sports&levels&lat&lng` | Explore teams |
| `POST /challenges` (with optional `rematchOf`) | NewChallenge, Rematch |
| `POST /challenges/{id}/accept`, `POST /challenges/{id}/decline` | needed so a "pending" challenge can become "upcoming". There is no accept UI yet, so the builder adds a minimal accept/decline row on My Challenges (**builder's call**) |
| `POST /challenges/{id}/result` | each side reports the result; it counts when both agree (shown in My Challenges history) |
| `GET /matches?status&tournamentId`, `GET /matches/{id}`, `ws/matches/{id}` | live cards, score cards, `getMatch` |
| `GET /me/notifications`, `POST /me/notifications/read`, `POST /me/devices` | header unread dot; devices for later push |
| `GET /players/{id}/score?sport` | proxy to profiling. No screen yet; ready for Passport (**builder's call**) |

**Kept for organisers and staff, with no mobile screens yet**, because results must be entered somehow:

- create and update a tournament, phase changes, fixtures;
- registration decisions, mark-paid;
- match events, undo and verify;
- staff access through Django admin.

The referee marketplace and clubs routes are **unmounted**. Their models stay, so no risky migrations are needed.

**Teams and rosters linked to real users:**

- A tournament `Entrant` roster today is names only (JSON). This changes:
  - a new `Team` model (captain, sport, name, colour, unguessable invite code);
  - `TeamMember` rows hold real user ids.
- A registration's entrant takes the team's members at registration time. Members who join through the invite link afterwards are **added** to the entrant, which is how `squad-short` becomes `confirmed`.
- Solo and singles entries are the registrant. Doubles entries are the registrant plus a partner, with status `partner-pending` until the partner accepts.
- The `Entrant` is created when payment is confirmed. The fixtures only ever see paid entries.

**Who played (lineups), the builder's call:**

- A match gets `lineups`: the user ids per side who actually played.
- Singles and doubles fill it automatically.
- For team sports it defaults to the entrant's roster, and the organiser or scorer can edit it before verifying.
- Only lineup players are sent to profiling, so squad members who didn't play aren't rated.

**Registration statuses (owner decision 8):**

- Statuses are `payment_pending`, `confirmed`, `squad-short`, `partner-pending`, `waitlisted`, `rejected` and `cancelled`.
- The old organiser approval step (`pending` → approve) is removed from the player flow. `registrations/{id}/decision` now means **reject** only (with a refund).
- When a spot opens, the oldest waitlisted entry gets `payment_pending`, a notification, and **2 hours** to pay (builder's call). Otherwise the offer moves to the next entry.

**Score sync:**

- When a match is **verified**, an outbox row is written in the same transaction.
- `run_outbox` posts it to profiling `POST /v1/matches`:
  - `kind: TOURNAMENT`;
  - sides with players as `users:<id>`;
  - an idempotent external match id;
  - corrections post a new revision.
- If profiling is down, the row retries. Nothing in the tournament flow waits on it.

**Payments:**

- Tournament fees go through the existing `payments.Payment` with the purpose "registration".
- The amount is **always** computed on the server from the quote.
- Confirmation needs a valid signature from the gateway.
- The webhook is idempotent.
- On localhost, the **test gateway** is used, and the mobile app shows a simple "Pay (test)" step.
- **Refunds** follow the app's policy text and are recorded gateway refunds, not just a status change:

  | Who cancels, and when | Entry fee | ₹50 platform fee |
  |---|---|---|
  | Player, 48 h or more before the start | refunded | **not** refunded (builder's call) |
  | Player, under 48 h | not refunded | not refunded |
  | Organiser cancels, or rejects the entry | refunded | refunded |

  "Transfer your spot" is **out of scope** this round. The app's policy text stays, but there is no transfer endpoint yet.

**Challenges (owner decision 9):**

- A new `Challenge` model. Each side is a **team or a single player**; the app shows both.
- Any sport in the catalogue is allowed, because challenges don't use the scoring engine.
- "Open" challenges have no opponent yet, and any eligible team or player can accept one.
- **Results:** `POST /challenges/{id}/result` from each side (win, loss or draw, plus an optional score text). A result counts when both sides agree. If they disagree, the status becomes `disputed`, which is only visible to the two sides.
- Results are **not** sent to `mm-user-profiling` this round.
- The app's "blockedMe" state is not in scope, so it is always false.
- Endpoint: `POST /challenges/{id}/result`, listed in the API table above.

### 5.3 `mm-user-profiling` changes

- **Trust mm-users tokens:**
  - add issuer `mm-users` (RS256 via JWKS URL);
  - add identity source `USERS` (a new `SourceApp` value);
  - `users:<id>` becomes a valid player reference.
  - Phone-hash linking stays for the Supabase issuer but is not used by these apps.
- **The tournament backend uses the existing service client id `mm-tournament`.** Profiling already allows `kind: TOURNAMENT` only from that id (`src/matches/matches.module.ts`). Its scopes are `matches:write`, `profiles:write` and `profiles:read`. Match players are sent as `users:<id>`, from the lineups only.
- **New service client `mm-users`**, with scope `profiles:write`.
- Docs (`SIMPLE_GUIDE.md`, `INTEGRATION.md`, `ASSUMPTIONS.md`) are updated to match.

### 5.4 `MM_Tournament-MobileApp` changes

- **`src/api/client.ts`:** a typed fetch client.
  - Base URLs come from `EXPO_PUBLIC_USERS_API_URL` and `EXPO_PUBLIC_API_URL`.
  - **Default for development:** the host Expo's dev server runs on (`Constants.expoConfig.hostUri`) with ports 8001 and 8000. A phone running Expo Go cannot reach `localhost`, but it can reach the PC's LAN IP. On web, it falls back to `localhost`.
  - It handles the backend's `{data}` and `{error}` envelopes and does a single-flight token refresh on 401.
- **Tokens:**
  - `expo-secure-store` on device, installed with `npx expo install`. It ships in Expo Go.
  - Memory plus `sessionStorage` on web.
  - Never AsyncStorage.
- Replace the mock bodies of `services/auth.ts`, `services/tournaments.ts`, `services/challenges.ts` and an API implementation of `DataService`. Screens stay the same, except:
  - Home hides sections that have no API;
  - Google and Apple are disabled;
  - payment uses the test step;
  - a minimal challenge accept/decline.
- **Ids:** the backend's ids win. The two mock layers' different tournament and team ids stop mattering in API mode.
- **Mock mode:** `EXPO_PUBLIC_USE_MOCKS=1` keeps today's behaviour for design work. The default is API mode.
- **Sessions:** `session.tsx` keeps hasOnboarded, language and area in AsyncStorage, but the user comes from `GET /me`.
- Lint, typecheck and the existing jest tests must pass. The missing `jest` and `@types/jest` packages get installed.

## 6. Data flows

**Sign-in**

1. `sendOtp`: mm-users sends the code (console in dev; dev code 1234 only when DEBUG is on).
2. `verify`: returns tokens. A new user lands on About, then Sports, which calls `PATCH /me` and `PUT /me/sports`. That puts a profile-sync row in mm-users' outbox, delivered to profiling.

**Register for a tournament**

1. `GET /quote`.
2. `POST /registrations`:
   - the tournament row is locked;
   - capacity is checked (409 `slot_taken` if full);
   - the registration is created as `payment_pending`, and a payment order is created.
3. The test checkout.
4. `POST /confirm`: the signature is verified and the status becomes `confirmed`, or `squad-short` or `partner-pending`. A notification is created.
5. An unpaid hold expires after 15 minutes (**builder's call**), which frees the slot.

**Results**

1. The organiser or scorer enters events; the match is completed; the organiser verifies it.
2. Outbox → profiling `POST /v1/matches` → the score is recalculated in the background.
3. `GET /players/{id}/score` reads it through the tournament backend.

## 7. Security requirements

Each item is fixed in this round and covered by a test where it can be.

1. **RS256 tokens.** No backend ever holds a signing secret it doesn't need, and OTP hashing has its own key (`OTP_HASH_KEY`), not the token key.
2. **No PII in public payloads.**
   - Remove the organiser phone number from tournament responses. Only a registered entrant or staff sees organiser contact details, fetched from mm-users internally.
   - Player search returns public fields only, matches on names only (never phone), and is limited to signed-in users at 30 requests a minute.
3. **Global throttling** (anonymous and per user) on both backends, plus the existing OTP limits. Per-user limits use the shared Redis cache when it is set.
4. **Authorisation by default.** New views default to `IsAuthenticated`. Public read views are explicitly `AllowAny` and have no write methods. Write checks (organiser, captain, registrant) are in permission classes, not hand-written in each view. There is an IDOR test per object endpoint.
5. **Payments.** Server-side amounts, signature verification with `compare_digest`, an idempotent webhook, and the test gateway refused when `APP_ENV=prod`. This already exists; keep it and test it.
6. **Invite codes.** 128-bit random. Acceptance requires sign-in and is limited by squad size.
7. **WebSockets.** Prefer a short-lived ticket (`POST /realtime/ticket` → 60 s single-use) over passing the JWT in the query string. The `?token=` option is removed.
8. **Minors.** In public views, under-18s show first name plus last initial and no photo. The data is kept privately in mm-users.
9. **Secrets and config.** Every backend refuses to start in prod with DEBUG on, the console SMS backend, a dev OTP code, the test gateway, or default keys. Docker compose dev values are clearly marked dev-only.
10. **CORS and hosts.** Allowlists from env. Localhost and the dev LAN are allowed only when DEBUG is on.
11. **Dependencies.** Run `pip-audit` and `npm audit` (or `pnpm audit`). Fix highs, and list the rest.

## 8. Testing

- **mm-users:** the moved accounts and interests tests, plus JWKS and claims, search privacy, and the outbox.
- **Tournament backend:**
  - the existing sports engine and API tests are kept;
  - JWT auth class (valid, expired, wrong issuer, wrong key);
  - quote, registration capacity race, confirm signature, refund rules;
  - teams and invites, challenges, score outbox payload, throttles, IDOR.
  - Tests use a test RSA key pair, with no network calls to mm-users.
- **mm-user-profiling:** the existing 66 tests, plus the mm-users issuer and the `users:` reference.
- **Mobile:** API client unit tests (envelope, refresh single-flight), typecheck and lint.
- **One end-to-end smoke script** that runs all three services locally: sign in → register → pay (test) → verify a match → score updated.

## 9. Constraints and safety

- **`mera-maidaan-backend` has a lot of uncommitted and untracked work.** It is saved first in one safety commit on branch `vishal`, which the owner has approved. That commit is then cloned to `mm-sports-backend`. Nothing is moved or removed before both steps are done. Later commits happen only when the owner asks.
- There are no real users, so no user migration is needed. Seed data is recreated in mm-users.
- Each repo runs on its own with `docker compose up` plus seed commands. A top-level local-run note explains starting all three services.
- Expo SDK 58 rules from the app's `AGENTS.md`: install with `npx expo install`, and read the versioned Expo docs before using any Expo API.

## 10. Left to the builder

- Exact JSON field names. Match the mobile app's existing TypeScript types where possible, so that mapping stays thin.
- Port numbers, seed data contents, and the outbox retry schedule.
- The internal module layout inside each repo.
- Whether `locations` can be removed.

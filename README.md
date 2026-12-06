# Mera Maidaan

A mobile sports app for Ernakulam, Kerala: tournaments, live scores, highlights, grounds and a verified Sports Passport.

The app talks to two local servers:

| Server | What it does | Default address |
|---|---|---|
| **mm-users** | sign-in (OTP), your profile and sports, partner search | `http://<your PC>:8001/v1` |
| **Tournament backend** | tournaments, registration and payment, challenges, Home, notifications | `http://<your PC>:8000/v1` |

You can also run the app with no servers at all, using built-in sample data ("mock mode"; see below).

## Run against the local servers (API mode)

1. **Start both servers so your phone can reach them.** A server started the normal way only listens to the PC itself. Bind it to `0.0.0.0` so other devices on your Wi-Fi can connect:

   ```bash
   # in the mm-users folder
   python manage.py runserver 0.0.0.0:8001
   # in the tournament backend folder
   python manage.py runserver 0.0.0.0:8000
   ```

   If Windows asks whether to allow Python through the firewall, allow it on **private networks**.

2. **Start the app:**

   ```bash
   pnpm install
   pnpm dev          # = npx expo start
   ```

3. **Open it:**
   - **Phone (Expo Go):** put the phone on the **same Wi-Fi** as the PC and scan the QR code. You don't need to type any address: the app reads your PC's Wi-Fi address from Expo and calls the servers there.
   - **Web:** press `w`. The app then uses `localhost`.

**Signing in:** use your phone number and the OTP from mm-users. Google and Apple sign-in are shown but dimmed ("coming soon") in this mode.

### Settings (`EXPO_PUBLIC_*` variables)

Copy `.env.example` to `.env` only if you need to change something. Restart `pnpm dev` after editing it.

| Variable | Default | When to set it |
|---|---|---|
| `EXPO_PUBLIC_USERS_API_URL` | `http://<PC Wi-Fi address>:8001/v1` | mm-users runs somewhere else (another PC, a different port, a tunnel) |
| `EXPO_PUBLIC_API_URL` | `http://<PC Wi-Fi address>:8000/v1` | The tournament backend runs somewhere else |
| `EXPO_PUBLIC_USE_MOCKS` | `0` | Set to `1` for mock mode |

`<PC Wi-Fi address>` is taken from Expo automatically. It falls back to `localhost` when Expo has no address, for example on web. If you start Expo with `--tunnel`, the phone can't reach your PC directly, so set both URLs yourself.

### Troubleshooting

- **"No internet" on the phone while the PC is fine:** the server is probably bound to `127.0.0.1`. Restart it with `0.0.0.0:<port>`, check that the phone is on the same Wi-Fi, and check the firewall.
- **Signed out unexpectedly:** your login expired or was revoked on the server. Sign in again.

## Mock mode (no servers)

```bash
EXPO_PUBLIC_USE_MOCKS=1 pnpm dev
```

On Windows PowerShell, run `$env:EXPO_PUBLIC_USE_MOCKS='1'; pnpm dev` instead, or put the variable in `.env`.

Mock mode is the original design build. Its data is fake: any 4-digit OTP works except `0000`, payments always succeed, and every Home section is shown. These preview tools work only in mock mode:

- **Preview states (web):** add `?state=loading|empty|error|offline` to the URL.
- **Preview states (device):** Profile → Preview states.
- **Web layout:** press `w`, then open DevTools device mode at **iPhone 16 Pro Max (440 × 956)**.

### What differs in API mode

- **Home** hides the sections that have no server yet: Clubs & communities, plus highlights, grounds and near-you wherever they appear. Live matches, promos, upcoming tournaments, the action cards and the corporate banner stay.
- **Payments** use the server's test gateway. A "Pay (test)" sheet lets you pick success, failure or cancel, and no money moves. Cancelling or failing gives the held slot back.
- **Full tournaments** can be joined on a waitlist.

## Checks

`pnpm test` · `pnpm typecheck` (= `npx tsc --noEmit`) · `npx expo lint` · `pnpm doctor`.

## Security

Last `pnpm audit --prod` (2026-12-06): **no high or critical findings**. It found 2 moderate advisories, both in `minimatch`, which is pulled in through `expo › @expo/fingerprint` (a build-time tool that doesn't run inside the app):

- GHSA-g3hv-75wg-m249
- GHSA-c859-jr93-m5j4

Both will be fixed by an Expo SDK update.

Security rules this app follows:
- Login tokens are kept in the device's secure storage (web: only for the session), never in AsyncStorage.
- No other player's phone number is ever shown.
- Fees always come from the server.

## Stack
Expo SDK 58 · TypeScript (strict) · Expo Router (`src/app`) · react-native-reanimated 4 + react-native-svg (splash runs on the UI thread) · Barlow / Barlow Condensed.

## Layout

```
src/app/          routes (Expo Router)
src/screens/      screen components (SplashScreen, WelcomeScreen, HomeScreen, …)
src/components/   ui/ (Button, Card, Chip, Header, TabBar, LiveBadge, ScoreCard,
                  TournamentCard, BottomSheet, Skeleton, EmptyState, PreviewBanner, …)
                  brand/ (vector logo, generated sport & map art)
src/theme/        colour, type, spacing, radius, shadow, motion tokens
src/data/         DataService interface, mock + API implementations, refCache, useAsync
src/api/          HTTP client, token store, env config, mappers (API → app types)
src/services/     auth, tournaments, challenges: *.model / *.mock / *.api + facade
src/mocks/        typed Ernakulam mock data
src/i18n/         English strings (Malayalam can be added later)
src/state/        session (guest/registered, area; GET /me in API mode), login gate
docs/screens.md   screen inventory for phase 2
```

## Brand
White 60% · Dark Navy `#071B49` 30% · Neon Lime `#D7FF00` 10%. Lime is never used for text on white.
# MM_Tournament-MobileApp

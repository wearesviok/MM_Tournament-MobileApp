# Mera Maidaan

A mobile sports app for Ernakulam, Kerala: tournaments, live scores, highlights, grounds and a verified Sports Passport.

**This is the `sajin-test` branch: the latest app filled with sample data.** `main` has no mock data.

Log in as the sample player (squads, chats, organisations, match history) with **94470 55120**, code **123456**. It needs no server. Any other number uses the real login below.

| Area | Status |
|---|---|
| Login, profile, sports, sign out | Connected to `mm-users` |
| Organising a tournament, and the Tournaments page | Sample data on the phone. Set `EXPO_PUBLIC_ORGANISE_API_URL` to use the Organise server: `pnpm organise:server` (`docs/organise/API.md`) |
| Home, highlights, registration, payment, teams, challenges, clubs, Explore Venues | Sample data (`src/mocks/` and the services) |
| Listing your own ground, venue checks | Need the tournament backend |

## Run

```bash
pnpm install
pnpm dev          # = npx expo start
```

Login needs `mm-users` running on the same computer (its README has the setup): `python manage.py runserver 0.0.0.0:8001`. The app finds it through the Expo dev host, so a phone on the same Wi-Fi works without settings. To use another address, copy `.env.example` to `.env`. With `OTP_PROVIDER=mock` in `mm-users` (the local default) no SMS is sent and the code is 123456 for every number. The app talks only to mm-users: it has no Twilio keys and doesn't know which provider sends the code.

- **Phone**: scan the QR code with **Expo Go**.
- **Web**: press `w`, then open DevTools device mode at **iPhone 16 Pro Max (440 × 956)**.

Checks: `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm doctor`.

## Stack
Expo SDK 58 · TypeScript (strict) · Expo Router (`src/app`) · react-native-reanimated 4 + react-native-svg (splash runs on the UI thread) · Barlow / Barlow Condensed.

## Layout

```
src/app/          routes (Expo Router)
src/screens/      screen components (SplashScreen, WelcomeScreen, HomeScreen, …)
src/components/   ui/ (Button, Card, Chip, Header, TabBar, LiveBadge, ScoreCard,
                  TournamentCard, BottomSheet, Skeleton, EmptyState, …)
                  brand/ (vector logo, generated sport & map art)
src/theme/        colour, type, spacing, radius, shadow, motion tokens
src/api/          HTTP client (token refresh), config, token storage, wire types
src/services/     auth (connected), tournaments, challenges, team challenges
src/data/         DataService interface, sample (used here) and API implementations, useAsync
src/mocks/        sample data and the demo player
src/i18n/         English strings (Malayalam can be added later)
src/state/        session (signed-in player, area), onboarding, login gate
docs/screens.md   screen inventory for phase 2
```

## Brand
White 60% · Dark Navy `#071B49` 30% · Neon Lime `#D7FF00` 10%. Lime is never used for text on white.
# MM_Tournament-MobileApp

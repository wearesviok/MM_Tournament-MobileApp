# Mera Maidaan

A mobile sports app for Ernakulam, Kerala: tournaments, live scores, highlights, grounds and a verified Sports Passport.

**Phase 1: design.** The app has UI only, uses mock data, and its login is fake. It has no backend.

## Run

```bash
pnpm install
pnpm dev          # = npx expo start
```

- **Phone**: scan the QR code with **Expo Go**.
- **Web**: press `w`, then open DevTools device mode at **iPhone 16 Pro Max (440 × 956)**.
- **Preview states (web)**: add `?state=loading|empty|error|offline` to the URL.
- **Preview states (device)**: Profile → Preview states.

Checks: `pnpm typecheck` · `pnpm doctor`.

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
src/data/         DataService interface, mock implementation, useAsync
src/mocks/        typed Ernakulam mock data
src/i18n/         English strings (Malayalam can be added later)
src/state/        session (guest/registered, area), login gate
docs/screens.md   screen inventory for phase 2
```

## Brand
White 60% · Dark Navy `#071B49` 30% · Neon Lime `#D7FF00` 10%. Lime is never used for text on white.
# MM_Tournament-MobileApp

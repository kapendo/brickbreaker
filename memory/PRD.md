# Brick Breaker – PRD

## Original request (TR)
Android brick breaker game: levels 1-10 one ball, 11-25 two balls at different speeds, 26-50 three balls. 50 levels. Ads before every level after level 1 (20s; 30s from level 26). Brick count grows with level; bricks appear in a different area each time; 3 versions per level. Levels 11, 26 and 40-50 need a rewarded video watched fully. Ending: non-explicit cartoon blonde in red leather jacket blowing kisses (nudity was requested and declined). App language: English.

## User choices
Cartoon kiss finale • Real AdMob • Paddle dragged with a finger • Progress saved on the phone

## AdMob
- App ID (Android): ca-app-pub-7701610809377892~4705095284 (app.json). iOS still uses the test ID.
- Unit IDs in frontend/.env:
  - Sticky game banner: EXPO_PUBLIC_ADMOB_BANNER_ID = …/3218809139
  - Interstitial: EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID = …/7785060908
  - Rewarded: EXPO_PUBLIC_ADMOB_REWARDED_ID = …/7597037843
- The mapping of these IDs was inferred from the user's message.

## Architecture
Expo Router, frontend only.
- `src/game/levels.ts`: level rules and brick generation
- `src/game/GameBoard.tsx`: physics on the UI thread with Reanimated; power-ups (wide paddle 10s, slow ball 8s, 16% drop chance)
- `src/ads/*`: interstitial, rewarded and banner ads, loaded safely so Expo Go and web don't crash
- `src/components/AdBreak.tsx`: 20/30s ad break and the rewarded-video gate
- Screens: `/`, `/levels`, `/game?level=N`, `/final`

## Implemented
- Iteration 1 (Dec 2026): MVP 50 levels, ads, progress, finale
- Iteration 2 (Dec 2026): video for +1 life (once per attempt), power-ups, real AdMob IDs and sticky banner, English UI

- Iteration 3 (Dec 2026):
  - Locked levels can no longer be opened by link
  - Bigger "▶ AD" badges
  - Ball speed grows with level and with time; the time speed-up resets when a life is lost
  - Unlimited, stackable video lives
  - iOS AdMob app ID ~9589097165, with iOS unit IDs in .env (EXPO_PUBLIC_ADMOB_IOS_*): banner 7219577989, interstitial 4256558630, rewarded 1710607148

## Backlog
- P1: Real iOS AdMob app ID if releasing on iOS
- P1: Block locked levels when opened by direct link
- P2: Larger tags on level cells, sound effects, more power-up types

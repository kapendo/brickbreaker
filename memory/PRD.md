# Tuğla Kırıcı – PRD

## Original request (TR)
Android brick breaker game: levels 1-10 one ball, 11-25 two balls at different speeds, 26-50 three balls at different speeds. 50 levels in total. Ads before every level after level 1 (20s; 30s from level 26). Brick count grows with the level and bricks appear in a different area each time, with 3 versions per level. Extra request: levels 11, 26 and 40-50 cannot be played until a video ad has been watched to the end. Ending: the user asked for nudity. That was declined, and the ending is a non-explicit cartoon blonde girl in a red leather jacket blowing kisses.

## User choices
Ending: cartoon girl blowing kisses (non-explicit) • Ads: real AdMob • Paddle: drag with finger • Progress: saved on the phone

## Architecture
Expo Router, frontend only, no backend.
- `src/game/levels.ts`: level rules and brick generation (seeded variants, region is random on each play)
- `src/game/GameBoard.tsx`: physics run on the UI thread with Reanimated `useFrameCallback`. Paddle uses a pan gesture.
- `src/ads/index.ts`: AdMob interstitial and rewarded ads, loaded safely so Expo Go and web don't crash. `index.web.ts` contains no-op stubs.
- `src/components/AdBreak.tsx`: 20/30s ad-break countdown and the rewarded-video gate (15s demo video on Expo Go and web)
- `src/game/progress.ts`: unlocked level and stars saved locally
- Screens: `/`, `/levels`, `/game?level=N`, `/final`

## Implemented (Dec 2026)
- All of the above. Testing iteration 1 passed. Fixed: menu fallback when there is no back screen, 5-column levels grid, 50/50 progress counter.

## Backlog
- P1: Put the real AdMob app ID in app.json and set EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID / EXPO_PUBLIC_ADMOB_REWARDED_ID
- P1: Block locked levels when opened by direct link
- P2: Make empty stars and the tags on level cells easier to see; handle the empty lives HUD at 0 lives
- P2: Sound effects, power-ups

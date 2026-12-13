export const adsAvailable = false;

export function initAds() {}

export function showInterstitial(): Promise<void> {
  return Promise.resolve();
}

export type RewardResult = "earned" | "closed" | "failed";

export function showRewarded(): Promise<RewardResult> {
  return Promise.resolve("failed");
}

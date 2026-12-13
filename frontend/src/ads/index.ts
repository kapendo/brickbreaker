import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

// The AdMob native module only exists in real builds, never in Expo Go.
let mod: any = null;
if (Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
  try {
    mod = require("react-native-google-mobile-ads");
  } catch {
    mod = null;
  }
}

export const adsAvailable = !!mod;
export const adsModule = mod;
// Ad unit IDs are per platform; iOS uses test ads until its own unit IDs are set.
const isIOS = Platform.OS === "ios";
export const bannerId = (isIOS ? process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID : process.env.EXPO_PUBLIC_ADMOB_BANNER_ID) || mod?.TestIds?.ADAPTIVE_BANNER;

const interstitialId = (isIOS ? process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID : process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID) || mod?.TestIds?.INTERSTITIAL;
const rewardedId = (isIOS ? process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID : process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID) || mod?.TestIds?.REWARDED;

let initialized = false;
export function initAds() {
  if (!mod || initialized) return;
  initialized = true;
  mod.default().initialize().catch(() => {});
}

/** Shows an interstitial ad; resolves when closed, failed or not loaded in time. */
export function showInterstitial(): Promise<void> {
  if (!mod) return Promise.resolve();
  return new Promise((resolve) => {
    const ad = mod.InterstitialAd.createForAdRequest(interstitialId);
    const subs: (() => void)[] = [];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      subs.forEach((u) => u());
      resolve();
    };
    const timer = setTimeout(finish, 10000);
    subs.push(
      ad.addAdEventListener(mod.AdEventType.LOADED, () => {
        clearTimeout(timer);
        ad.show().catch(finish);
      }),
    );
    subs.push(ad.addAdEventListener(mod.AdEventType.CLOSED, finish));
    subs.push(ad.addAdEventListener(mod.AdEventType.ERROR, () => { clearTimeout(timer); finish(); }));
    ad.load();
  });
}

export type RewardResult = "earned" | "closed" | "failed";

/** Shows a rewarded video ad; "earned" only when watched to the end. */
export function showRewarded(): Promise<RewardResult> {
  if (!mod) return Promise.resolve("failed");
  return new Promise((resolve) => {
    const ad = mod.RewardedAd.createForAdRequest(rewardedId);
    const subs: (() => void)[] = [];
    let earned = false;
    let done = false;
    const finish = (r: RewardResult) => {
      if (done) return;
      done = true;
      subs.forEach((u) => u());
      resolve(r);
    };
    const timer = setTimeout(() => finish("failed"), 15000);
    subs.push(
      ad.addAdEventListener(mod.RewardedAdEventType.LOADED, () => {
        clearTimeout(timer);
        ad.show().catch(() => finish("failed"));
      }),
    );
    subs.push(ad.addAdEventListener(mod.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
    subs.push(ad.addAdEventListener(mod.AdEventType.CLOSED, () => finish(earned ? "earned" : "closed")));
    subs.push(ad.addAdEventListener(mod.AdEventType.ERROR, () => { clearTimeout(timer); finish("failed"); }));
    ad.load();
  });
}

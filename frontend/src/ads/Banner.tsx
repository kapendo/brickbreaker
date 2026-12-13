import { View } from "react-native";

import { adsModule, bannerId } from "./index";

/** Sticky AdMob banner; renders nothing where the native module is missing (Expo Go). */
export function Banner() {
  if (!adsModule) return null;
  const { BannerAd, BannerAdSize } = adsModule;
  return (
    <View testID="admob-banner" style={{ alignItems: "center" }}>
      <BannerAd unitId={bannerId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}

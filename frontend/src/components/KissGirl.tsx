import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

// Original stylised cartoon character drawn with shapes. Illustration colors stay
// identical in every theme, so they are literals here.
const HAIR = "#F7D154";
const HAIR_DARK = "#E2B53A";
const SKIN = "#F6C9A8";
const LIPS = "#E0123C";
const JACKET = "#C8102E";
const JACKET_DARK = "#8E0B21";
const EYE = "#2B1B17";
const TOP = "#1A1A1A";

export function KissGirl() {
  const kiss = useSharedValue(0);
  const blow = useSharedValue(0);

  useEffect(() => {
    kiss.value = withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 900 })), -1);
    blow.value = withRepeat(withTiming(1, { duration: 1400 }), -1);
  }, [kiss, blow]);

  const lipsStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - kiss.value * 0.35 }, { scaleY: 1 + kiss.value * 0.2 }] }));
  const kissMark = useAnimatedStyle(() => ({
    opacity: blow.value < 0.2 ? blow.value * 5 : 1 - blow.value,
    transform: [{ translateX: blow.value * 110 }, { translateY: -blow.value * 90 }, { scale: 0.6 + blow.value }, { rotate: "-15deg" }],
  }));

  return (
    <View testID="kiss-girl" style={s.wrap}>
      {/* back hair */}
      <View style={s.hairBack} />
      {/* jacket */}
      <View style={s.jacket}>
        <View style={s.top} />
        <View style={[s.lapel, { left: 30, transform: [{ rotate: "18deg" }] }]} />
        <View style={[s.lapel, { right: 30, transform: [{ rotate: "-18deg" }] }]} />
      </View>
      {/* neck */}
      <View style={s.neck} />
      {/* head */}
      <View style={s.head}>
        <View style={s.bangs} />
        <View style={[s.bangSide, { left: -6 }]} />
        <View style={[s.bangSide, { right: -6 }]} />
        {/* eyes: one open, one winking */}
        <View style={[s.eye, { left: 34 }]}>
          <View style={s.lash} />
        </View>
        <View style={[s.wink, { right: 34 }]} />
        <View style={[s.blush, { left: 22 }]} />
        <View style={[s.blush, { right: 22 }]} />
        <Animated.View style={[s.lips, lipsStyle]}>
          <View style={s.lipTop} />
          <View style={s.lipBottom} />
        </Animated.View>
      </View>
      {/* blown kiss */}
      <Animated.View style={[s.kissMark, kissMark]}>
        <View style={s.kissTop} />
        <View style={s.kissBottom} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: 260, height: 340, alignItems: "center" },
  hairBack: { position: "absolute", top: 10, width: 210, height: 250, borderTopLeftRadius: 110, borderTopRightRadius: 110, borderBottomLeftRadius: 60, borderBottomRightRadius: 60, backgroundColor: HAIR_DARK },
  jacket: { position: "absolute", bottom: 0, width: 250, height: 120, borderTopLeftRadius: 90, borderTopRightRadius: 90, backgroundColor: JACKET, overflow: "hidden", alignItems: "center" },
  top: { width: 70, height: 120, backgroundColor: TOP },
  lapel: { position: "absolute", top: -10, width: 46, height: 110, backgroundColor: JACKET_DARK, borderRadius: 10 },
  neck: { position: "absolute", bottom: 108, width: 44, height: 40, backgroundColor: SKIN },
  head: { position: "absolute", top: 34, width: 150, height: 170, borderRadius: 75, backgroundColor: SKIN },
  bangs: { position: "absolute", top: -14, left: 0, right: 0, height: 66, borderTopLeftRadius: 80, borderTopRightRadius: 80, borderBottomLeftRadius: 40, borderBottomRightRadius: 70, backgroundColor: HAIR },
  bangSide: { position: "absolute", top: 20, width: 34, height: 150, borderRadius: 20, backgroundColor: HAIR },
  eye: { position: "absolute", top: 78, width: 20, height: 22, borderRadius: 11, backgroundColor: EYE },
  lash: { position: "absolute", top: -4, left: -4, width: 28, height: 5, borderRadius: 3, backgroundColor: EYE, transform: [{ rotate: "-8deg" }] },
  wink: { position: "absolute", top: 88, width: 24, height: 5, borderRadius: 3, backgroundColor: EYE },
  blush: { position: "absolute", top: 108, width: 22, height: 12, borderRadius: 6, backgroundColor: "#F49BAA", opacity: 0.7 },
  lips: { position: "absolute", top: 124, left: 49, width: 52, height: 30, alignItems: "center" },
  lipTop: { width: 50, height: 14, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: LIPS },
  lipBottom: { width: 44, height: 15, marginTop: 1, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: LIPS },
  kissMark: { position: "absolute", top: 150, left: 150, width: 34, height: 22, alignItems: "center" },
  kissTop: { width: 32, height: 10, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: LIPS },
  kissBottom: { width: 28, height: 10, marginTop: 1, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, backgroundColor: LIPS },
});

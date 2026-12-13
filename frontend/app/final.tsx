import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KissGirl } from "@/src/components/KissGirl";
import { makeStyles, useTheme } from "@/src/theme";

function FloatingHeart({ delay, x, size }: { delay: number; x: number; size: number }) {
  const { colors } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.1 ? t.value * 10 : 1 - t.value,
    transform: [{ translateY: -t.value * 320 }, { translateX: Math.sin(t.value * 6) * 18 }, { scale: 0.6 + t.value * 0.8 }],
  }));
  return (
    <Animated.Text style={[{ position: "absolute", left: x, bottom: 0, fontSize: size, color: colors.brandPrimary }, style]}>♥</Animated.Text>
  );
}

export default function FinalScreen() {
  const router = useRouter();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const glow = useSharedValue(0.6);

  useEffect(() => {
    glow.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0.6, { duration: 900 })), -1);
  }, [glow]);
  const titleStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.95 + glow.value * 0.08 }] }));

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]} testID="final-screen">
      <Animated.Text testID="final-title" style={[styles.title, titleStyle]}>TEBRİKLER!</Animated.Text>
      <Text style={styles.sub}>50 bölümün hepsini bitirdin, şampiyon!</Text>

      <View style={styles.stage}>
        <KissGirl />
        <View pointerEvents="none" style={styles.hearts}>
          {[0, 400, 800, 1200, 1600, 2000, 300, 1100].map((d, i) => (
            <FloatingHeart key={i} delay={d} x={40 + ((i * 47) % 260)} size={18 + (i % 3) * 10} />
          ))}
        </View>
      </View>

      <Pressable testID="final-menu-button" onPress={() => router.replace("/")} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
        <Text style={styles.btnText}>ANA MENÜYE DÖN</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface, paddingHorizontal: 24, alignItems: "center" },
  title: { color: c.brandTertiary, fontSize: 48, fontWeight: "900", letterSpacing: 3 },
  sub: { color: c.onSurfaceSecondary, fontSize: 16, textAlign: "center", marginTop: 4 },
  stage: { flex: 1, width: "100%", alignItems: "center", justifyContent: "center" },
  hearts: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  btn: { minHeight: 56, alignSelf: "stretch", borderRadius: 999, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnText: { color: c.onBrandPrimary, fontSize: 18, fontWeight: "900", letterSpacing: 2 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
}));

import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TOTAL_LEVELS } from "@/src/game/levels";
import { loadProgress } from "@/src/game/progress";
import { makeStyles, useTheme } from "@/src/theme";

export default function Home() {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [unlocked, setUnlocked] = useState(1);
  const pulse = useSharedValue(1);

  useFocusEffect(
    useCallback(() => {
      loadProgress().then((p) => setUnlocked(p.unlocked));
    }, []),
  );

  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1.06, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <View style={styles.root}>
      <LinearGradient colors={[colors.surfaceSecondary, colors.surface]} style={styles.fill} />
      <View style={[styles.deco, { top: insets.top + 120 }]} pointerEvents="none">
        {Array.from({ length: 24 }, (_, i) => (
          <View key={i} style={[styles.decoBrick, { backgroundColor: colors.brickColors[i % 6], opacity: 0.18 + ((i * 7) % 5) * 0.12 }]} />
        ))}
      </View>

      <View style={[styles.top, { paddingTop: insets.top + 48 }]}>
        <Text style={styles.kicker}>50 LEVELS • 3 BALLS</Text>
        <Text testID="home-title" style={styles.title}>BRICK{"\n"}BREAKER</Text>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <Text testID="home-progress" style={styles.progress}>Level {unlocked} / {TOTAL_LEVELS}</Text>
        <Animated.View style={pulseStyle}>
          <Pressable
            testID="play-button"
            onPress={() => router.push({ pathname: "/game", params: { level: String(unlocked) } })}
            style={({ pressed }) => [styles.play, pressed && styles.pressed]}
          >
            <Text style={styles.playText}>{unlocked > 1 ? "CONTINUE" : "PLAY"}</Text>
          </Pressable>
        </Animated.View>
        <Pressable testID="levels-button" onPress={() => router.push("/levels")} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
          <Text style={styles.secondaryText}>LEVELS</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface, justifyContent: "space-between" },
  fill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  deco: { position: "absolute", left: 16, right: 16, flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 120 },
  decoBrick: { width: "14.9%", height: 18, borderRadius: 4 },
  top: { paddingHorizontal: 24 },
  kicker: { color: c.brandSecondary, fontSize: 14, fontWeight: "800", letterSpacing: 3 },
  title: { color: c.onSurface, fontSize: 54, lineHeight: 58, fontWeight: "900", letterSpacing: 2, marginTop: 8 },
  bottom: { paddingHorizontal: 24, gap: 12 },
  progress: { color: c.muted, fontSize: 14, fontWeight: "700", letterSpacing: 1 },
  play: { minHeight: 60, borderRadius: 999, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playText: { color: c.onBrandPrimary, fontSize: 22, fontWeight: "900", letterSpacing: 3 },
  secondary: { minHeight: 52, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: c.onSurface, fontSize: 16, fontWeight: "800", letterSpacing: 2 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
}));

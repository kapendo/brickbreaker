import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TOTAL_LEVELS, ballCount, needsRewardedAd } from "@/src/game/levels";
import { Progress, loadProgress } from "@/src/game/progress";
import { makeStyles } from "@/src/theme";

export default function LevelsScreen() {
  const router = useRouter();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [progress, setProgress] = useState<Progress | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadProgress().then(setProgress);
    }, []),
  );

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="levels-back-button" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={styles.back} hitSlop={8}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>LEVELS</Text>
        <Text testID="levels-progress" style={styles.sub}>{progress ? `${progress.stars.filter((x) => x > 0).length}/${TOTAL_LEVELS}` : ""}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 24 }]}>
        {Array.from({ length: TOTAL_LEVELS }, (_, i) => {
          const n = i + 1;
          const locked = !progress || n > progress.unlocked;
          const stars = progress?.stars[i] ?? 0;
          return (
            <Pressable
              key={n}
              testID={`level-cell-${n}`}
              disabled={locked}
              onPress={() => router.push({ pathname: "/game", params: { level: String(n) } })}
              style={({ pressed }) => [styles.cell, locked && styles.cellLocked, pressed && styles.pressed]}
            >
              <Text style={[styles.num, locked && styles.numLocked]}>{n}</Text>
              {!locked && (
                <Text style={styles.stars}>
                  {"★".repeat(stars)}
                  <Text style={styles.starsOff}>{"★".repeat(3 - stars)}</Text>
                </Text>
              )}
              <Text style={styles.tag}>{"●".repeat(ballCount(n))}</Text>
              {needsRewardedAd(n) && (
                <View style={styles.videoBadge} testID={`level-video-badge-${n}`}>
                  <Text style={styles.videoBadgeText}>▶ AD</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: c.surface },
  back: { minHeight: 44, minWidth: 64, justifyContent: "center" },
  backText: { color: c.brandSecondary, fontSize: 16, fontWeight: "700" },
  title: { color: c.onSurface, fontSize: 24, fontWeight: "900", letterSpacing: 2 },
  sub: { color: c.muted, fontSize: 14, minWidth: 64, textAlign: "right" },
  grid: { flexDirection: "row", flexWrap: "wrap", padding: 16, rowGap: 12, justifyContent: "space-between" },
  cell: { width: "18%", aspectRatio: 1, borderRadius: 12, backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  cellLocked: { opacity: 0.45 },
  num: { color: c.onSurface, fontSize: 20, fontWeight: "900" },
  numLocked: { color: c.muted, fontSize: 14 },
  stars: { color: c.brandTertiary, fontSize: 9, letterSpacing: 1 },
  starsOff: { color: c.surfaceTertiary },
  tag: { position: "absolute", top: 4, right: 6, color: c.brandSecondary, fontSize: 10, letterSpacing: 1 },
  videoBadge: { position: "absolute", top: -6, left: -4, backgroundColor: c.brandPrimary, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 },
  videoBadgeText: { color: c.onBrandPrimary, fontSize: 10, fontWeight: "900" },
  pressed: { opacity: 0.8, transform: [{ scale: 0.95 }] },
}));

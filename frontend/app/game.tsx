import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Banner } from "@/src/ads/Banner";
import { AdBreak } from "@/src/components/AdBreak";
import { GameBoard } from "@/src/game/GameBoard";
import { TOTAL_LEVELS, adSeconds, needsRewardedAd } from "@/src/game/levels";
import { saveWin } from "@/src/game/progress";
import { makeStyles } from "@/src/theme";

type Result = { win: boolean; score: number; stars: number; revive?: () => void } | null;

export default function GameScreen() {
  const params = useLocalSearchParams<{ level: string }>();
  const router = useRouter();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const [level, setLevel] = useState(() => Math.min(TOTAL_LEVELS, Math.max(1, Number(params.level) || 1)));
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"ad" | "play">(() =>
    needsRewardedAd(level) || adSeconds(level) > 0 ? "ad" : "play",
  );
  const [result, setResult] = useState<Result>(null);
  const [revived, setRevived] = useState(false);
  const [reviving, setReviving] = useState(false);

  const startLevel = (n: number) => {
    setResult(null);
    setLevel(n);
    setAttempt((a) => a + 1);
    setRevived(false);
    setPhase(needsRewardedAd(n) || adSeconds(n) > 0 ? "ad" : "play");
  };

  const onWin = useCallback(
    (score: number, stars: number) => {
      saveWin(level, stars);
      setResult({ win: true, score, stars });
    },
    [level],
  );
  const onLose = useCallback((score: number, revive: () => void) => setResult({ win: false, score, stars: 0, revive }), []);

  const onReviveDone = () => {
    result?.revive?.();
    setRevived(true);
    setReviving(false);
    setResult(null);
  };
  const onAdDone = useCallback(() => setPhase("play"), []);

  const next = () => {
    if (level >= TOTAL_LEVELS) router.replace("/final");
    else startLevel(level + 1);
  };

  const goMenu = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const replay = () => {
    setResult(null);
    setRevived(false);
    setAttempt((a) => a + 1);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {phase === "ad" ? (
        <AdBreak key={`ad-${level}-${attempt}`} level={level} seconds={adSeconds(level)} rewarded={needsRewardedAd(level)} onDone={onAdDone} />
      ) : (
        <GameBoard key={`game-${level}-${attempt}`} level={level} onWin={onWin} onLose={onLose} onMenu={goMenu} />
      )}
      <Banner />

      {result && (
        <View style={styles.scrim} testID="result-modal">
          <View style={styles.card}>
            <Text testID="result-title" style={[styles.title, !result.win && styles.titleLose]}>
              {result.win ? "LEVEL CLEAR!" : "GAME OVER"}
            </Text>
            {result.win && (
              <Text testID="result-stars" style={styles.stars}>
                {"★".repeat(result.stars)}
                <Text style={styles.starsOff}>{"★".repeat(3 - result.stars)}</Text>
              </Text>
            )}
            <Text testID="result-score" style={styles.score}>Score: {result.score}</Text>
            {result.win && (
              <Pressable testID="next-level-button" onPress={next} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
                <Text style={styles.btnText}>{level >= TOTAL_LEVELS ? "SEE FINALE" : "NEXT LEVEL"}</Text>
              </Pressable>
            )}
            {!result.win && !revived && result.revive && (
              <Pressable testID="revive-video-button" onPress={() => setReviving(true)} style={({ pressed }) => [styles.btnOk, pressed && styles.pressed]}>
                <Text style={styles.btnOkText}>▶  WATCH VIDEO, +1 LIFE</Text>
              </Pressable>
            )}
            <Pressable testID="replay-button" onPress={replay} style={({ pressed }) => [result.win ? styles.btnGhost : styles.btn, pressed && styles.pressed]}>
              <Text style={result.win ? styles.btnGhostText : styles.btnText}>PLAY AGAIN</Text>
            </Pressable>
            <Pressable testID="menu-button" onPress={goMenu} style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}>
              <Text style={styles.btnGhostText}>MENU</Text>
            </Pressable>
          </View>
        </View>
      )}

      {reviving && (
        <View style={styles.fullOverlay}>
          <AdBreak
            level={level}
            seconds={0}
            rewarded
            title="Get +1 Life"
            body="Watch the video to the end to continue with 1 life."
            doneLabel="CONTINUE"
            onDone={onReviveDone}
            onCancel={() => setReviving(false)}
          />
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  scrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.scrim, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  card: { width: "100%", maxWidth: 380, backgroundColor: c.surfaceSecondary, borderRadius: 20, borderWidth: 1, borderColor: c.border, padding: 24, gap: 12, alignItems: "center" },
  title: { color: c.success, fontSize: 32, fontWeight: "900", letterSpacing: 1 },
  titleLose: { color: c.error },
  stars: { color: c.brandTertiary, fontSize: 40, letterSpacing: 6 },
  starsOff: { color: c.surfaceTertiary },
  score: { color: c.onSurfaceSecondary, fontSize: 18, fontWeight: "700", marginBottom: 8 },
  btn: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnText: { color: c.onBrandPrimary, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  btnOk: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, backgroundColor: c.success, alignItems: "center", justifyContent: "center" },
  btnOkText: { color: c.onSuccess, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  fullOverlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  btnGhost: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center" },
  btnGhostText: { color: c.onSurface, fontSize: 16, fontWeight: "800", letterSpacing: 1 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
}));

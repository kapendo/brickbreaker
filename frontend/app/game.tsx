import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Banner } from "@/src/ads/Banner";
import { AdBreak } from "@/src/components/AdBreak";
import { GameBoard } from "@/src/game/GameBoard";
import { TOTAL_LEVELS, adSeconds, needsRewardedAd } from "@/src/game/levels";
import { loadProgress, saveWin } from "@/src/game/progress";
import { makeStyles, useTheme } from "@/src/theme";

type Result = { win: boolean; score: number; stars: number; revive?: (lives: number) => void } | null;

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
  const [reviving, setReviving] = useState(false);
  const [earnedLives, setEarnedLives] = useState(0);
  const [access, setAccess] = useState<"checking" | "ok" | "locked">("checking");
  const { colors } = useTheme();

  // Block locked levels opened via a direct link.
  useEffect(() => {
    loadProgress().then((p) => setAccess(level <= p.unlocked ? "ok" : "locked"));
    // only the level from the link is checked; next levels unlock by winning
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startLevel = (n: number) => {
    setResult(null);
    setLevel(n);
    setAttempt((a) => a + 1);
    setPhase(needsRewardedAd(n) || adSeconds(n) > 0 ? "ad" : "play");
  };

  const onWin = useCallback(
    (score: number, stars: number) => {
      saveWin(level, stars);
      setResult({ win: true, score, stars });
    },
    [level],
  );
  const onLose = useCallback((score: number, revive: (lives: number) => void) => setResult({ win: false, score, stars: 0, revive }), []);

  const openRevive = () => {
    setEarnedLives(0);
    setReviving(true);
  };

  const onReviveDone = () => {
    result?.revive?.(earnedLives);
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
    setAttempt((a) => a + 1);
  };

  if (access !== "ok") {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top, paddingBottom: insets.bottom }]} testID="game-access-screen">
        {access === "checking" ? (
          <ActivityIndicator color={colors.brandPrimary} size="large" />
        ) : (
          <View style={styles.card} testID="level-locked-message">
            <Text style={[styles.title, styles.titleLose]}>LOCKED</Text>
            <Text style={styles.score}>Level {level} is locked. Beat the previous levels first.</Text>
            <Pressable testID="locked-levels-button" onPress={() => router.replace("/levels")} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
              <Text style={styles.btnText}>GO TO LEVELS</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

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
            {!result.win && result.revive && (
              <Pressable testID="revive-video-button" onPress={openRevive} style={({ pressed }) => [styles.btnOk, pressed && styles.pressed]}>
                <Text style={styles.btnOkText}>▶  WATCH VIDEOS FOR LIVES</Text>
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
            title="Get Extra Lives"
            body={
              earnedLives === 0
                ? "Each video watched to the end gives you +1 life. Watch as many as you like!"
                : `You earned ${earnedLives} ${earnedLives === 1 ? "life" : "lives"}. Watch another video for +1 more!`
            }
            doneLabel={`CONTINUE WITH ${earnedLives} ${earnedLives === 1 ? "LIFE" : "LIVES"}`}
            repeatable
            onEarn={() => setEarnedLives((n) => n + 1)}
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
  center: { alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  scrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.scrim, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  card: { width: "100%", maxWidth: 380, backgroundColor: c.surfaceSecondary, borderRadius: 20, borderWidth: 1, borderColor: c.border, padding: 24, gap: 12, alignItems: "center" },
  title: { color: c.success, fontSize: 32, fontWeight: "900", letterSpacing: 1 },
  titleLose: { color: c.error },
  stars: { color: c.brandTertiary, fontSize: 40, letterSpacing: 6 },
  starsOff: { color: c.surfaceTertiary },
  score: { color: c.onSurfaceSecondary, fontSize: 18, fontWeight: "700", marginBottom: 8, textAlign: "center" },
  btn: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnText: { color: c.onBrandPrimary, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  btnOk: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, backgroundColor: c.success, alignItems: "center", justifyContent: "center" },
  btnOkText: { color: c.onSuccess, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  fullOverlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  btnGhost: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center" },
  btnGhostText: { color: c.onSurface, fontSize: 16, fontWeight: "800", letterSpacing: 1 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
}));

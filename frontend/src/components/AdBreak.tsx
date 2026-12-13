import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { adsAvailable, showInterstitial, showRewarded } from "@/src/ads";
import { makeStyles, useTheme } from "@/src/theme";

type Props = {
  level: number;
  seconds: number;
  rewarded: boolean;
  onDone: () => void;
  title?: string;
  body?: string;
  doneLabel?: string;
  onCancel?: () => void;
  /** Lets the player watch more videos after earning (each calls onEarn). */
  repeatable?: boolean;
  onEarn?: () => void;
};

// Simulated video length used where real ads cannot run (Expo Go / web preview).
const DEMO_VIDEO_SECONDS = 15;

export function AdBreak({ level, seconds, rewarded, onDone, title, body, doneLabel, onCancel, repeatable, onEarn }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // Interstitial break: countdown + real ad on top.
  const [left, setLeft] = useState(seconds);
  const adClosed = useRef(!(!rewarded && seconds > 0));

  // Rewarded gate state.
  const [stage, setStage] = useState<"intro" | "loading" | "watching" | "earned" | "closed" | "failed">(
    rewarded ? "intro" : "earned",
  );
  const [demoLeft, setDemoLeft] = useState(DEMO_VIDEO_SECONDS);

  useEffect(() => {
    if (rewarded || seconds <= 0) return;
    showInterstitial().then(() => {
      adClosed.current = true;
    });
  }, [rewarded, seconds]);

  useEffect(() => {
    if (rewarded || seconds <= 0) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [rewarded, seconds]);

  useEffect(() => {
    if (!rewarded && left === 0 && seconds > 0) {
      const t = setInterval(() => {
        if (adClosed.current) {
          clearInterval(t);
          onDone();
        }
      }, 300);
      return () => clearInterval(t);
    }
  }, [left, rewarded, seconds, onDone]);

  // Demo video countdown (only without the native ad module).
  useEffect(() => {
    if (stage !== "watching" || adsAvailable) return;
    if (demoLeft <= 0) {
      setStage("earned");
      onEarn?.();
      return;
    }
    const t = setTimeout(() => setDemoLeft((d) => d - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, demoLeft]);

  const watch = async () => {
    if (!adsAvailable) {
      setDemoLeft(DEMO_VIDEO_SECONDS);
      setStage("watching");
      return;
    }
    setStage("loading");
    const res = await showRewarded();
    setStage(res);
    if (res === "earned") onEarn?.();
  };

  if (!rewarded) {
    return (
      <View testID="ad-break-screen" style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text style={styles.kicker}>LEVEL {level}</Text>
        <Text style={styles.title}>Ad Break...</Text>
        <Text testID="ad-break-countdown" style={styles.count}>{left}</Text>
        <Text style={styles.note}>
          {adsAvailable ? "Your level starts soon" : "Real ads appear in the published app"}
        </Text>
      </View>
    );
  }

  return (
    <View testID="rewarded-gate-screen" style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Text style={styles.kicker}>LEVEL {level}</Text>
      <Text style={styles.title}>{title ?? "Unlock Level"}</Text>
      <Text style={styles.body}>{body ?? "Watch the video ad to the end to play this level."}</Text>

      {stage === "watching" && (
        <View style={styles.videoBox} testID="rewarded-demo-video">
          <Text style={styles.videoLabel}>VIDEO AD</Text>
          <Text testID="rewarded-demo-countdown" style={styles.count}>{demoLeft}</Text>
          <Text style={styles.note}>Sample video — the published app plays a real ad</Text>
        </View>
      )}
      {stage === "loading" && <ActivityIndicator color={colors.brandPrimary} size="large" />}

      {stage === "closed" && (
        <Text testID="rewarded-warning" style={styles.warn}>The video was closed early. Watch it again to continue.</Text>
      )}
      {stage === "failed" && adsAvailable && (
        <Text testID="rewarded-warning" style={styles.warn}>Ad failed to load. Check your connection and try again.</Text>
      )}

      {(stage === "intro" || stage === "closed" || stage === "failed") && (
        <Pressable testID="watch-rewarded-ad-button" onPress={watch} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
          <Text style={styles.btnText}>▶  WATCH VIDEO</Text>
        </Pressable>
      )}
      {stage === "earned" && repeatable && (
        <Pressable testID="watch-another-video-button" onPress={watch} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
          <Text style={styles.btnText}>▶  +1 MORE LIFE</Text>
        </Pressable>
      )}
      {stage === "earned" && (
        <Pressable testID="rewarded-continue-button" onPress={onDone} style={({ pressed }) => [styles.btn, styles.btnOk, pressed && styles.pressed]}>
          <Text style={styles.btnOkText}>{doneLabel ?? "START LEVEL"}</Text>
        </Pressable>
      )}
      {onCancel && stage !== "earned" && stage !== "watching" && stage !== "loading" && (
        <Pressable testID="rewarded-cancel-button" onPress={onCancel} style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}>
          <Text style={styles.btnGhostText}>CANCEL</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 16 },
  kicker: { color: c.brandSecondary, fontSize: 14, fontWeight: "800", letterSpacing: 3 },
  title: { color: c.onSurface, fontSize: 32, fontWeight: "900", letterSpacing: 1 },
  body: { color: c.onSurfaceSecondary, fontSize: 16, textAlign: "center", lineHeight: 22 },
  count: { color: c.brandPrimary, fontSize: 96, fontWeight: "900" },
  note: { color: c.muted, fontSize: 12, textAlign: "center" },
  warn: { color: c.warning, fontSize: 14, textAlign: "center" },
  videoBox: { width: "100%", backgroundColor: c.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: c.border, alignItems: "center", padding: 16 },
  videoLabel: { color: c.brandTertiary, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  btn: { minHeight: 52, paddingHorizontal: 32, borderRadius: 999, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center", alignSelf: "stretch" },
  btnText: { color: c.onBrandPrimary, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  btnOk: { backgroundColor: c.success },
  btnOkText: { color: c.onSuccess, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  btnGhost: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center" },
  btnGhostText: { color: c.onSurface, fontSize: 16, fontWeight: "800", letterSpacing: 1 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
}));

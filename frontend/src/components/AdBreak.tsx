import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { adsAvailable, showInterstitial, showRewarded } from "@/src/ads";
import { makeStyles, useTheme } from "@/src/theme";

type Props = { level: number; seconds: number; rewarded: boolean; onDone: () => void };

// Simulated video length used where real ads cannot run (Expo Go / web preview).
const DEMO_VIDEO_SECONDS = 15;

export function AdBreak({ level, seconds, rewarded, onDone }: Props) {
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
      return;
    }
    const t = setTimeout(() => setDemoLeft((d) => d - 1), 1000);
    return () => clearTimeout(t);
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
  };

  if (!rewarded) {
    return (
      <View testID="ad-break-screen" style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text style={styles.kicker}>BÖLÜM {level}</Text>
        <Text style={styles.title}>Reklam Arası...</Text>
        <Text testID="ad-break-countdown" style={styles.count}>{left}</Text>
        <Text style={styles.note}>
          {adsAvailable ? "Bölüm birazdan başlıyor" : "Gerçek reklamlar yayınlanan uygulamada gösterilir"}
        </Text>
      </View>
    );
  }

  return (
    <View testID="rewarded-gate-screen" style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Text style={styles.kicker}>BÖLÜM {level}</Text>
      <Text style={styles.title}>Kilidi Aç</Text>
      <Text style={styles.body}>Bu bölüme geçmek için video reklamı sonuna kadar izlemelisin.</Text>

      {stage === "watching" && (
        <View style={styles.videoBox} testID="rewarded-demo-video">
          <Text style={styles.videoLabel}>VİDEO REKLAM</Text>
          <Text testID="rewarded-demo-countdown" style={styles.count}>{demoLeft}</Text>
          <Text style={styles.note}>Örnek video — yayınlanan uygulamada gerçek reklam oynar</Text>
        </View>
      )}
      {stage === "loading" && <ActivityIndicator color={colors.brandPrimary} size="large" />}

      {stage === "closed" && (
        <Text testID="rewarded-warning" style={styles.warn}>Video bitmeden kapatıldı. Devam etmek için tekrar izle.</Text>
      )}
      {stage === "failed" && adsAvailable && (
        <Text testID="rewarded-warning" style={styles.warn}>Reklam yüklenemedi. İnternetini kontrol edip tekrar dene.</Text>
      )}

      {(stage === "intro" || stage === "closed" || stage === "failed") && (
        <Pressable testID="watch-rewarded-ad-button" onPress={watch} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
          <Text style={styles.btnText}>▶  VİDEOYU İZLE</Text>
        </Pressable>
      )}
      {stage === "earned" && (
        <Pressable testID="rewarded-continue-button" onPress={onDone} style={({ pressed }) => [styles.btn, styles.btnOk, pressed && styles.pressed]}>
          <Text style={styles.btnOkText}>BÖLÜMÜ BAŞLAT</Text>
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
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
}));

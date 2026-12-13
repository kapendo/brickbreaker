import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, LayoutChangeEvent, Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { SharedValue, useAnimatedStyle, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { makeStyles, useTheme } from "@/src/theme";

import { BALL_ANGLES, BALL_SPEED_MULTS, COLS, ballCount, baseSpeed, generateLevel, paddleWidth } from "./levels";

type Ball = { x: number; y: number; vx: number; vy: number; active: boolean };
type Rect = { x: number; y: number; w: number; h: number };

const BALL_R = 7;
const PADDLE_H = 14;
const PADDLE_BOTTOM = 48;
const GAP = 4;
const PAD = 8;
const BRICK_H = 18;
const TOP = 8;

type Props = {
  level: number;
  onWin: (score: number, stars: number) => void;
  onLose: (score: number) => void;
  onMenu: () => void;
};

export function GameBoard({ level, onWin, onLose, onMenu }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [variant] = useState(() => Math.floor(Math.random() * 3));
  const bricks = useMemo(() => generateLevel(level, variant), [level, variant]);
  const nBalls = ballCount(level);
  const pw = paddleWidth(level);

  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [cd, setCd] = useState(3);
  const [paused, setPaused] = useState(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const endedRef = useRef(false);

  const W = useSharedValue(0);
  const H = useSharedValue(0);
  const geo = useSharedValue<Rect[]>([]);
  const hp = useSharedValue<number[]>([]);
  const alive = useSharedValue(0);
  const balls = useSharedValue<Ball[]>([]);
  const paddleX = useSharedValue(0);
  const paddleW = useSharedValue(pw);
  const running = useSharedValue(false);
  const attached = useSharedValue(true);

  const rects = useMemo<Rect[]>(() => {
    if (!size) return [];
    const bw = (size.w - PAD * 2 - GAP * (COLS - 1)) / COLS;
    return bricks.map((b) => ({ x: PAD + b.c * (bw + GAP), y: TOP + b.r * (BRICK_H + GAP), w: bw, h: BRICK_H }));
  }, [size, bricks]);

  const resetBalls = useCallback(() => {
    const speed = baseSpeed(level);
    balls.value = Array.from({ length: nBalls }, (_, i) => {
      const s = speed * BALL_SPEED_MULTS[i];
      const a = (BALL_ANGLES[i] * Math.PI) / 180;
      return { x: 0, y: 0, vx: s * Math.sin(a), vy: -s * Math.cos(a), active: true };
    });
    attached.value = true;
  }, [level, nBalls, balls, attached]);

  useEffect(() => {
    if (!size) return;
    W.value = size.w;
    H.value = size.h;
    paddleW.value = pw;
    paddleX.value = (size.w - pw) / 2;
    geo.value = rects;
    hp.value = bricks.map((b) => b.hp);
    alive.value = bricks.length;
    resetBalls();
    // only once per board size
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rects]);

  // 3-2-1 countdown, then launch.
  useEffect(() => {
    if (!size || paused || endedRef.current) return;
    if (cd > 0) {
      const t = setTimeout(() => setCd((c) => c - 1), 700);
      return () => clearTimeout(t);
    }
    attached.value = false;
    running.value = true;
  }, [cd, size, paused, attached, running]);

  const pause = useCallback(() => {
    if (endedRef.current) return;
    running.value = false;
    setPaused(true);
  }, [running]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") pause();
    });
    return () => sub.remove();
  }, [pause]);

  const resume = () => {
    setPaused(false);
    setCd(3);
  };

  const onBrickBroken = (remaining: number) => {
    scoreRef.current += 10;
    setScore(scoreRef.current);
    if (remaining <= 0 && !endedRef.current) {
      endedRef.current = true;
      onWin(scoreRef.current + livesRef.current * 100, livesRef.current);
    }
  };

  const onAllLost = () => {
    if (endedRef.current) return;
    const l = livesRef.current - 1;
    livesRef.current = l;
    setLives(l);
    if (l <= 0) {
      endedRef.current = true;
      onLose(scoreRef.current);
      return;
    }
    resetBalls();
    setCd(3);
  };

  useFrameCallback((f) => {
    "worklet";
    const w = W.value;
    const h = H.value;
    if (w === 0) return;
    const pwv = paddleW.value;
    const px = paddleX.value;
    const py = h - PADDLE_BOTTOM;

    if (!running.value) {
      if (attached.value) {
        const cur = balls.value;
        const n = cur.length;
        const cx = px + pwv / 2;
        balls.value = cur.map((b, i) => ({ ...b, x: cx + (i - (n - 1) / 2) * 16, y: py - BALL_R - 1 }));
      }
      return;
    }

    const dt = Math.min((f.timeSincePreviousFrame ?? 16) / 1000, 0.034);
    const bs = balls.value.map((b) => ({ ...b }));
    const rs = geo.value;
    let hpArr: number[] | null = null;
    let activeCount = 0;
    let cleared = false;

    for (let k = 0; k < bs.length; k++) {
      const b = bs[k];
      if (!b.active) continue;
      const dist = Math.hypot(b.vx, b.vy) * dt;
      const steps = Math.max(1, Math.ceil(dist / 4));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        if (b.x < BALL_R) {
          b.x = BALL_R;
          b.vx = Math.abs(b.vx);
        } else if (b.x > w - BALL_R) {
          b.x = w - BALL_R;
          b.vx = -Math.abs(b.vx);
        }
        if (b.y < BALL_R) {
          b.y = BALL_R;
          b.vy = Math.abs(b.vy);
        }
        if (b.vy > 0 && b.y + BALL_R >= py && b.y - BALL_R <= py + PADDLE_H && b.x >= px - BALL_R && b.x <= px + pwv + BALL_R) {
          const sp = Math.hypot(b.vx, b.vy);
          const rel = Math.max(-1, Math.min(1, (b.x - (px + pwv / 2)) / (pwv / 2)));
          const a = rel * 1.05;
          b.vx = sp * Math.sin(a);
          b.vy = -sp * Math.cos(a);
          b.y = py - BALL_R;
        }
        const cur: number[] = hpArr ?? hp.value;
        for (let i = 0; i < rs.length; i++) {
          if (cur[i] <= 0) continue;
          const r = rs[i];
          const nx = Math.max(r.x, Math.min(b.x, r.x + r.w));
          const ny = Math.max(r.y, Math.min(b.y, r.y + r.h));
          const dx = b.x - nx;
          const dy = b.y - ny;
          if (dx * dx + dy * dy < BALL_R * BALL_R) {
            const ox = Math.min(b.x + BALL_R - r.x, r.x + r.w - (b.x - BALL_R));
            const oy = Math.min(b.y + BALL_R - r.y, r.y + r.h - (b.y - BALL_R));
            if (ox < oy) b.vx = b.x < r.x + r.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx);
            else b.vy = b.y < r.y + r.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
            if (!hpArr) hpArr = cur.slice();
            hpArr[i] -= 1;
            if (hpArr[i] <= 0) {
              alive.value -= 1;
              if (alive.value <= 0) cleared = true;
              scheduleOnRN(onBrickBroken, alive.value);
            }
            break;
          }
        }
        if (b.y - BALL_R > h) {
          b.active = false;
          break;
        }
      }
      if (b.active) {
        activeCount++;
        const sp = Math.hypot(b.vx, b.vy);
        if (Math.abs(b.vy) < 0.3 * sp) {
          b.vy = (b.vy < 0 ? -1 : 1) * 0.3 * sp;
          b.vx = (b.vx < 0 ? -1 : 1) * Math.sqrt(sp * sp - b.vy * b.vy);
        }
      }
    }
    if (hpArr) hp.value = hpArr;
    balls.value = bs;
    if (cleared) {
      running.value = false;
      return;
    }
    if (activeCount === 0) {
      running.value = false;
      scheduleOnRN(onAllLost);
    }
  });

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      paddleX.value = Math.max(0, Math.min(W.value - paddleW.value, e.x - paddleW.value / 2));
    })
    .onUpdate((e) => {
      paddleX.value = Math.max(0, Math.min(W.value - paddleW.value, e.x - paddleW.value / 2));
    });

  const paddleStyle = useAnimatedStyle(() => ({
    width: paddleW.value,
    transform: [{ translateX: paddleX.value }, { translateY: H.value - PADDLE_BOTTOM }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size) setSize({ w: width, h: height });
  };

  return (
    <View style={styles.root}>
      <View style={styles.hud} testID="game-hud">
        <View>
          <Text style={styles.hudLabel}>BÖLÜM</Text>
          <Text testID="hud-level" style={styles.hudValue}>{level}</Text>
        </View>
        <View>
          <Text style={styles.hudLabel}>SKOR</Text>
          <Text testID="hud-score" style={[styles.hudValue, { color: colors.brandSecondary }]}>{score}</Text>
        </View>
        <View>
          <Text style={styles.hudLabel}>CAN</Text>
          <Text testID="hud-lives" style={[styles.hudValue, { color: colors.brandPrimary }]}>{"♥".repeat(Math.max(0, lives))}</Text>
        </View>
        <View>
          <Text style={styles.hudLabel}>TOP</Text>
          <Text testID="hud-balls" style={styles.hudValue}>{nBalls}</Text>
        </View>
        <Pressable testID="pause-button" onPress={pause} hitSlop={8} style={styles.pauseBtn}>
          <Text style={styles.pauseText}>II</Text>
        </Pressable>
      </View>

      <GestureDetector gesture={pan}>
        <View style={styles.board} onLayout={onLayout} testID="game-board">
          {rects.map((r, i) => (
            <BrickView key={i} index={i} rect={r} hp={hp} color={colors.brickColors[bricks[i].color]} />
          ))}
          {Array.from({ length: nBalls }, (_, i) => (
            <BallView key={i} index={i} balls={balls} />
          ))}
          <Animated.View style={[styles.paddle, paddleStyle]} testID="paddle" />
          <View pointerEvents="none" style={styles.dragHint}>
            <Text style={styles.dragHintText}>‹ parmağını kaydır ›</Text>
          </View>

          {size && cd > 0 && !paused && (
            <View pointerEvents="none" style={styles.overlay}>
              <Text testID="game-countdown" style={styles.cdText}>{cd}</Text>
            </View>
          )}
        </View>
      </GestureDetector>

      {paused && (
        <View style={styles.pauseOverlay} testID="pause-overlay">
          <Text style={styles.pauseTitle}>DURAKLATILDI</Text>
          <Pressable testID="resume-button" onPress={resume} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
            <Text style={styles.btnText}>DEVAM ET</Text>
          </Pressable>
          <Pressable testID="pause-menu-button" onPress={onMenu} style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}>
            <Text style={styles.btnGhostText}>MENÜ</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function BrickView({ index, rect, hp, color }: { index: number; rect: Rect; hp: SharedValue<number[]>; color: string }) {
  const style = useAnimatedStyle(() => {
    const v = hp.value[index] ?? 0;
    return {
      opacity: v > 0 ? 1 : 0,
      borderWidth: v >= 3 ? 3 : v === 2 ? 2 : 0,
      transform: [{ scale: v > 0 ? 1 : 0.2 }],
    };
  });
  return (
    <Animated.View
      style={[
        { position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: 4, backgroundColor: color, borderColor: "#FFFFFF" },
        style,
      ]}
    />
  );
}

function BallView({ index, balls }: { index: number; balls: SharedValue<Ball[]> }) {
  const style = useAnimatedStyle(() => {
    const b = balls.value[index];
    if (!b || !b.active) return { opacity: 0, transform: [{ translateX: -50 }, { translateY: -50 }] };
    return { opacity: 1, transform: [{ translateX: b.x - BALL_R }, { translateY: b.y - BALL_R }] };
  });
  return <Animated.View style={[ballBase, style]} />;
}

const ballBase = { position: "absolute" as const, left: 0, top: 0, width: BALL_R * 2, height: BALL_R * 2, borderRadius: BALL_R, backgroundColor: "#FFFFFF" };

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  hud: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border },
  hudLabel: { color: c.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  hudValue: { color: c.onSurface, fontSize: 20, fontWeight: "900" },
  pauseBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  pauseText: { color: c.onSurface, fontSize: 16, fontWeight: "900" },
  board: { flex: 1, overflow: "hidden", backgroundColor: c.surface },
  paddle: { position: "absolute", left: 0, top: 0, height: PADDLE_H, borderRadius: 999, backgroundColor: c.brandSecondary },
  dragHint: { position: "absolute", left: 0, right: 0, bottom: 8, alignItems: "center" },
  dragHintText: { color: c.muted, fontSize: 12 },
  overlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  cdText: { color: c.brandTertiary, fontSize: 120, fontWeight: "900" },
  pauseOverlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.scrim, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  pauseTitle: { color: c.onSurface, fontSize: 32, fontWeight: "900", letterSpacing: 2, marginBottom: 12 },
  btn: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnText: { color: c.onBrandPrimary, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  btnGhost: { minHeight: 52, alignSelf: "stretch", borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center" },
  btnGhostText: { color: c.onSurface, fontSize: 16, fontWeight: "800", letterSpacing: 1 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
}));

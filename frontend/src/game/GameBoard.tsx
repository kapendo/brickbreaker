import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, LayoutChangeEvent, Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { SharedValue, useAnimatedStyle, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { makeStyles, useTheme } from "@/src/theme";

import { BALL_ANGLES, BALL_SPEED_MULTS, COLS, ballCount, baseSpeed, generateLevel, paddleWidth } from "./levels";

type Ball = { x: number; y: number; vx: number; vy: number; active: boolean };
type Rect = { x: number; y: number; w: number; h: number };
type PowerUp = { x: number; y: number; t: number; active: boolean };

// 0 = wide paddle, 1 = slow balls
const POWER_LABELS = ["WIDE PADDLE", "SLOW BALL"];
const POWER_SIZE = 26;
const POWER_SLOTS = 3;
const POWER_CHANCE = 0.16;
const POWER_FALL = 150;
const WIDE_MS = 10000;
const SLOW_MS = 8000;
const emptyPowers = (): PowerUp[] => Array.from({ length: POWER_SLOTS }, () => ({ x: 0, y: 0, t: 0, active: false }));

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
  onLose: (score: number, revive: (lives: number) => void) => void;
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
  const speedMul = useSharedValue(1);
  // Balls speed up the longer a level lasts (+0.5%/s, capped at 1.6x).
  const elapsed = useSharedValue(0);
  const powers = useSharedValue<PowerUp[]>(emptyPowers());
  const [activePowers, setActivePowers] = useState<number[]>([]);
  const powerTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const timers = powerTimers.current;
    return () => Object.values(timers).forEach(clearTimeout);
  }, []);

  const endPower = useCallback(
    (t: number) => {
      if (t === 0) paddleW.value = pw;
      else speedMul.value = 1;
      delete powerTimers.current[t];
      setActivePowers((a) => a.filter((x) => x !== t));
    },
    [pw, paddleW, speedMul],
  );

  const onPowerUp = (t: number) => {
    if (t === 0) {
      const wide = pw * 1.5;
      paddleW.value = wide;
      paddleX.value = Math.max(0, Math.min(W.value - wide, paddleX.value - pw * 0.25));
    } else {
      speedMul.value = 0.6;
    }
    clearTimeout(powerTimers.current[t]);
    powerTimers.current[t] = setTimeout(() => endPower(t), t === 0 ? WIDE_MS : SLOW_MS);
    setActivePowers((a) => (a.includes(t) ? a : [...a, t]));
  };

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
    elapsed.value = 0;
    powers.value = emptyPowers();
  }, [level, nBalls, balls, attached, powers, elapsed]);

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

  // Continue after a watched video: +1 life.
  const revive = (n: number) => {
    endedRef.current = false;
    livesRef.current = n;
    setLives(n);
    resetBalls();
    setCd(3);
  };

  const onAllLost = () => {
    if (endedRef.current) return;
    const l = livesRef.current - 1;
    livesRef.current = l;
    setLives(l);
    if (l <= 0) {
      endedRef.current = true;
      onLose(scoreRef.current, revive);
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
    elapsed.value += dt;
    const sm = speedMul.value * Math.min(1.6, 1 + elapsed.value * 0.005);
    let pws: PowerUp[] | null = null;
    const bs = balls.value.map((b) => ({ ...b }));
    const rs = geo.value;
    let hpArr: number[] | null = null;
    let activeCount = 0;
    let cleared = false;

    for (let k = 0; k < bs.length; k++) {
      const b = bs[k];
      if (!b.active) continue;
      const dist = Math.hypot(b.vx, b.vy) * sm * dt;
      const steps = Math.max(1, Math.ceil(dist / 4));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        b.x += b.vx * sm * sdt;
        b.y += b.vy * sm * sdt;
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
              if (Math.random() < POWER_CHANCE) {
                if (!pws) pws = powers.value.map((p) => ({ ...p }));
                const slot = pws.findIndex((p) => !p.active);
                if (slot >= 0) pws[slot] = { x: r.x + r.w / 2, y: r.y + r.h / 2, t: Math.random() < 0.5 ? 0 : 1, active: true };
              }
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
    const ps = pws ?? powers.value.map((p) => ({ ...p }));
    let anyPower = !!pws;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!p.active) continue;
      anyPower = true;
      p.y += POWER_FALL * dt;
      const half = POWER_SIZE / 2;
      if (p.y + half >= py && p.y - half <= py + PADDLE_H && p.x + half >= px && p.x - half <= px + pwv) {
        p.active = false;
        scheduleOnRN(onPowerUp, p.t);
      } else if (p.y - half > h) {
        p.active = false;
      }
    }
    if (anyPower) powers.value = ps;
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
          <Text style={styles.hudLabel}>LEVEL</Text>
          <Text testID="hud-level" style={styles.hudValue}>{level}</Text>
        </View>
        <View>
          <Text style={styles.hudLabel}>SCORE</Text>
          <Text testID="hud-score" style={[styles.hudValue, { color: colors.brandSecondary }]}>{score}</Text>
        </View>
        <View>
          <Text style={styles.hudLabel}>LIVES</Text>
          <Text testID="hud-lives" style={[styles.hudValue, { color: colors.brandPrimary }]}>{lives > 5 ? `♥×${lives}` : "♥".repeat(Math.max(0, lives))}</Text>
        </View>
        <View>
          <Text style={styles.hudLabel}>BALLS</Text>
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
          {Array.from({ length: POWER_SLOTS }, (_, i) => (
            <PowerUpView key={`p${i}`} index={i} powers={powers} wideColor={colors.success} slowColor={colors.info} textColor={colors.onSuccess} />
          ))}
          <Animated.View style={[styles.paddle, paddleStyle]} testID="paddle" />
          <View pointerEvents="none" style={styles.dragHint}>
            <Text style={styles.dragHintText}>‹ drag to move ›</Text>
          </View>

          {activePowers.length > 0 && (
            <View pointerEvents="none" style={styles.powerBar} testID="active-powers">
              {activePowers.map((t) => (
                <Text key={t} testID={`active-power-${t === 0 ? "wide" : "slow"}`} style={[styles.powerChip, { backgroundColor: t === 0 ? colors.success : colors.info }]}>
                  {POWER_LABELS[t]}
                </Text>
              ))}
            </View>
          )}

          {size && cd > 0 && !paused && (
            <View pointerEvents="none" style={styles.overlay}>
              <Text testID="game-countdown" style={styles.cdText}>{cd}</Text>
            </View>
          )}
        </View>
      </GestureDetector>

      {paused && (
        <View style={styles.pauseOverlay} testID="pause-overlay">
          <Text style={styles.pauseTitle}>PAUSED</Text>
          <Pressable testID="resume-button" onPress={resume} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
            <Text style={styles.btnText}>RESUME</Text>
          </Pressable>
          <Pressable testID="pause-menu-button" onPress={onMenu} style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}>
            <Text style={styles.btnGhostText}>MENU</Text>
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

function PowerUpView({ index, powers, wideColor, slowColor, textColor }: { index: number; powers: SharedValue<PowerUp[]>; wideColor: string; slowColor: string; textColor: string }) {
  const boxStyle = useAnimatedStyle(() => {
    const p = powers.value[index];
    if (!p || !p.active) return { opacity: 0, transform: [{ translateX: -60 }, { translateY: -60 }] };
    return {
      opacity: 1,
      backgroundColor: p.t === 0 ? wideColor : slowColor,
      transform: [{ translateX: p.x - POWER_SIZE / 2 }, { translateY: p.y - POWER_SIZE / 2 }],
    };
  });
  const wideStyle = useAnimatedStyle(() => ({ opacity: powers.value[index]?.t === 0 ? 1 : 0 }));
  const slowStyle = useAnimatedStyle(() => ({ opacity: powers.value[index]?.t === 1 ? 1 : 0 }));
  return (
    <Animated.View style={[powerBase, boxStyle]}>
      <Animated.Text style={[powerGlyph, { color: textColor }, wideStyle]}>↔</Animated.Text>
      <Animated.Text style={[powerGlyph, { color: textColor }, slowStyle]}>S</Animated.Text>
    </Animated.View>
  );
}

const powerBase = { position: "absolute" as const, left: 0, top: 0, width: POWER_SIZE, height: POWER_SIZE, borderRadius: POWER_SIZE / 2, alignItems: "center" as const, justifyContent: "center" as const };
const powerGlyph = { position: "absolute" as const, fontSize: 15, fontWeight: "900" as const };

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
  powerBar: { position: "absolute", left: 8, top: 8 + 14 * (BRICK_H + GAP), flexDirection: "row", gap: 6 },
  powerChip: { color: c.onSuccess, fontSize: 11, fontWeight: "900", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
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

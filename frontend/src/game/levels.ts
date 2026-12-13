export const TOTAL_LEVELS = 50;
export const COLS = 8;
export const ROWS_MAX = 14;

export type Brick = { c: number; r: number; hp: number; color: number };

// Levels that cannot be played before a full rewarded video ad is watched.
const REWARDED_LEVELS = new Set([11, 26, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50]);

export function needsRewardedAd(level: number) {
  return REWARDED_LEVELS.has(level);
}

// Interstitial break length before each level (none for level 1).
export function adSeconds(level: number) {
  if (level <= 1) return 0;
  return level >= 26 ? 30 : 20;
}

export function ballCount(level: number) {
  if (level <= 10) return 1;
  if (level <= 25) return 2;
  return 3;
}

// Each ball moves at a different speed.
export const BALL_SPEED_MULTS = [1, 1.22, 1.45];
export const BALL_ANGLES = [-18, 22, -40];

export function baseSpeed(level: number) {
  return 260 + level * 4;
}

export function paddleWidth(level: number) {
  return Math.max(70, 104 - level * 0.6);
}

export function brickCount(level: number) {
  return Math.round(8 + ((level - 1) * 56) / (TOTAL_LEVELS - 1));
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 3 versions per level (variant 0: solid block, 1: checker, 2: scattered).
 * The region where bricks appear is randomised on every play.
 */
export function generateLevel(level: number, variant: number): Brick[] {
  const count = brickCount(level);
  const rand = mulberry32(level * 97 + variant * 13 + 1);

  let w = Math.min(COLS, Math.max(4, Math.ceil(Math.sqrt(count * 1.5))));
  let h = Math.ceil((count * (variant === 0 ? 1 : 1.5)) / w);
  if (h > ROWS_MAX) {
    w = COLS;
    h = Math.min(ROWS_MAX, Math.ceil((count * (variant === 0 ? 1 : 1.5)) / w));
  }
  if (w * h < count) h = Math.ceil(count / w);

  const startCol = Math.floor(Math.random() * (COLS - w + 1));
  const startRow = Math.floor(Math.random() * (ROWS_MAX - h + 1));

  const cells: { c: number; r: number; p: number }[] = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      let p: number;
      if (variant === 0) p = r * COLS + c;
      else if (variant === 1) p = ((r + c) % 2 === 0 ? 0 : 1000) + rand() * 100;
      else p = rand();
      cells.push({ c: startCol + c, r: startRow + r, p });
    }
  }
  cells.sort((a, b) => a.p - b.p);

  return cells.slice(0, count).map((cell, i) => {
    let hp = 1;
    if (level >= 35 && i % 5 === 0) hp = 3;
    else if (level >= 15 && i % 4 === 0) hp = 2;
    return { c: cell.c, r: cell.r, hp, color: (cell.r + level) % 6 };
  });
}

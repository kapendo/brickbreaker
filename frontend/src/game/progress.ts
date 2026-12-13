import { storage } from "@/src/utils/storage";

import { TOTAL_LEVELS } from "./levels";

const UNLOCKED_KEY = "brick_unlocked_level";
const STARS_KEY = "brick_stars";

export type Progress = { unlocked: number; stars: number[] };

export async function loadProgress(): Promise<Progress> {
  const unlocked = (await storage.getItem(UNLOCKED_KEY, 1)) ?? 1;
  const raw = (await storage.getItem(STARS_KEY, "")) ?? "";
  const stars = Array.from({ length: TOTAL_LEVELS }, (_, i) => Number(raw[i] ?? 0) || 0);
  return { unlocked: Number(unlocked) || 1, stars };
}

export async function saveWin(level: number, stars: number) {
  const p = await loadProgress();
  const unlocked = Math.min(TOTAL_LEVELS, Math.max(p.unlocked, level + 1));
  p.stars[level - 1] = Math.max(p.stars[level - 1], stars);
  await storage.setItem(UNLOCKED_KEY, unlocked);
  await storage.setItem(STARS_KEY, p.stars.join(""));
}

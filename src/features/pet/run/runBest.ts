// 장애물 달리기 최고 기록 (I-077 1단계): 이 브라우저에만 저장. 저장이 막혀도 놀이는 그대로.
import { STORAGE_KEYS } from "@/lib/storage";

export function readBest(): number {
  try {
    const value = Number(localStorage.getItem(STORAGE_KEYS.runBest));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

/** Keep `score` if it beats the best; true when it did (a new record). */
export function saveBest(score: number): boolean {
  if (score <= readBest()) return false;
  try {
    localStorage.setItem(STORAGE_KEYS.runBest, String(Math.floor(score)));
  } catch {
    // Private mode or storage off: the record shows only this once.
  }
  return true;
}

/** Signing out: the next account starts without this browser's record. */
export function clearBest() {
  try {
    localStorage.removeItem(STORAGE_KEYS.runBest);
  } catch {
    // Left behind, it only shows as an old best.
  }
}

// 댄스 스텝 (I-078) 이 브라우저에만 남기는 것: 곡마다 최고 점수와 최근에 춘 곡(다음 곡을
// 고를 때 최근 3판을 빼려고). 저장이 막혀도 놀이는 그대로. 로그아웃하면 지움.
import { STORAGE_KEYS } from "@/lib/storage";
import { RECENT_SONGS } from "./danceSongs";

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage off: it only lasts this once.
  }
}

function readBests(): Record<string, number> {
  const value = readJson(STORAGE_KEYS.danceBest);
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, score]) => Number.isSafeInteger(score) && (score as number) > 0,
    ),
  ) as Record<string, number>;
}

/** The best score for a song so far (0 before the first). */
export const readSongBest = (song: string) => readBests()[song] ?? 0;

/** Keep `score` if it beats the song's best; true when it did (a new record). */
export function saveSongBest(song: string, score: number): boolean {
  const bests = readBests();
  if (score <= (bests[song] ?? 0)) return false;
  writeJson(STORAGE_KEYS.danceBest, { ...bests, [song]: Math.floor(score) });
  return true;
}

/** The songs danced lately, oldest first. */
export function readRecentSongs(): string[] {
  const value = readJson(STORAGE_KEYS.danceRecent);
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
}

export function addRecentSong(song: string) {
  writeJson(
    STORAGE_KEYS.danceRecent,
    [...readRecentSongs(), song].slice(-RECENT_SONGS),
  );
}

/** Signing out: the next account starts without this browser's records. */
export function clearDanceMemory() {
  try {
    localStorage.removeItem(STORAGE_KEYS.danceBest);
    localStorage.removeItem(STORAGE_KEYS.danceRecent);
  } catch {
    // Left behind, it only shows as an old best.
  }
}

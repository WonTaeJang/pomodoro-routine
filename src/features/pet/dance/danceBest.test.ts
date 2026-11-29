import { beforeEach, describe, expect, it, vi } from "vitest";

// localStorage를 메모리로 흉내 냄
vi.hoisted(() => {
  const data = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
});

import { STORAGE_KEYS } from "@/lib/storage";
import {
  addRecentSong,
  clearDanceMemory,
  readRecentSongs,
  readSongBest,
  saveSongBest,
} from "./danceBest";

describe("댄스 스텝 최고 기록과 최근 곡", () => {
  beforeEach(() => localStorage.clear());

  it("곡마다 따로 최고 점수, 넘으면 신기록", () => {
    expect(readSongBest("cancan")).toBe(0);
    expect(saveSongBest("cancan", 1200)).toBe(true);
    expect(saveSongBest("cancan", 900)).toBe(false);
    expect(saveSongBest("fate", 500)).toBe(true);
    expect(readSongBest("cancan")).toBe(1200);
    expect(readSongBest("fate")).toBe(500);
  });

  it("최근 곡은 세 곡까지, 오래된 것부터", () => {
    for (const id of ["a", "b", "c", "d"]) addRecentSong(id);
    expect(readRecentSongs()).toEqual(["b", "c", "d"]);
  });

  it("망가진 값은 없는 것으로, 로그아웃하면 지움", () => {
    localStorage.setItem(STORAGE_KEYS.danceBest, "{oops");
    localStorage.setItem(STORAGE_KEYS.danceRecent, '[1, "cancan"]');
    expect(readSongBest("cancan")).toBe(0);
    expect(readRecentSongs()).toEqual(["cancan"]);
    clearDanceMemory();
    expect(localStorage.getItem(STORAGE_KEYS.danceRecent)).toBeNull();
  });
});

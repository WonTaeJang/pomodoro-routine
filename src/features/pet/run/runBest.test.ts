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

import { clearBest, readBest, saveBest } from "./runBest";

describe("장애물 달리기 최고 기록", () => {
  beforeEach(() => localStorage.clear());

  it("처음엔 0, 넘으면 신기록으로 저장", () => {
    expect(readBest()).toBe(0);
    expect(saveBest(120)).toBe(true);
    expect(readBest()).toBe(120);
    expect(saveBest(80)).toBe(false);
    expect(saveBest(120)).toBe(false);
    expect(readBest()).toBe(120);
    clearBest();
    expect(readBest()).toBe(0);
  });

  it("저장소를 못 써도 멈추지 않음", () => {
    const get = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readBest()).toBe(0);
    expect(saveBest(10)).toBe(true);
    get.mockRestore();
  });
});

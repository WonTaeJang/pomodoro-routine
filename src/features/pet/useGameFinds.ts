"use client";

import { useState } from "react";
import { pickItem, type ItemId, type WalkItemId } from "./items";
import { petStore } from "./store";

/**
 * What a walk game brings home (I-081, I-078): its own item when it starts
 * (the walk is used up then, so stopping or closing the tab still counts it),
 * and walk finds at the end (stars or health left), saved with the result.
 */
export function useGameFinds(item: ItemId) {
  const [out, setOut] = useState(false);
  const [bonus, setBonus] = useState<readonly WalkItemId[]>([]);
  return {
    /** The game's item, once it started. */
    item: out ? item : null,
    /** Walk finds the end brought. */
    bonus,
    /** Whether the game started (its item is home). */
    out,
    /** The game starts: the walk and its item are saved. */
    go() {
      setOut(true);
      void petStore.getState().recordWalk(item);
    },
    /** `count` walk finds at random, saved and kept for the result card. */
    bring(count: number): WalkItemId[] {
      const finds = Array.from({ length: count }, () => pickItem());
      setBonus(finds);
      if (finds.length > 0) void petStore.getState().recordFinds(finds);
      return finds;
    },
    reset() {
      setOut(false);
      setBonus([]);
    },
  };
}

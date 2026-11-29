"use client";

import { useState } from "react";
import { pickItem, STAR_PIECE, type ItemId, type WalkItemId } from "./items";
import { petStore } from "./store";
import type { PetLogEvent } from "./usePetLog";
import { useRunGame } from "./run/useRunGame";

/**
 * The obstacle run on the pet page (I-077), apart from the walk: Kkami stays
 * home in the care state and the room only waits under the run screen.
 *
 * The walk is used up on the first jump, and its find, a star piece (I-081),
 * is saved right then like a walk's (so quitting or closing the tab still
 * counts it). At the end each star collected brings one walk find more,
 * saved with the result; both show on the result card and in the log.
 */
export function usePetRun({
  addLog,
}: {
  addLog: (event: PetLogEvent) => void;
}) {
  const [out, setOut] = useState(false);
  const [bonus, setBonus] = useState<readonly WalkItemId[]>([]);
  const game = useRunGame({
    onGo: () => {
      setOut(true);
      void petStore.getState().recordWalk(STAR_PIECE);
      addLog({ kind: "runOut" });
    },
    onResult: ({ score, record, stars }) => {
      const finds = Array.from({ length: stars }, () => pickItem());
      setBonus(finds);
      if (finds.length > 0) void petStore.getState().recordFinds(finds);
      addLog({ kind: "run", score, record });
      if (out) addLog({ kind: "found", item: STAR_PIECE });
      if (finds.length > 0) addLog({ kind: "runBonus", stars, items: finds });
    },
  });
  const item: ItemId | null = out ? STAR_PIECE : null;
  return {
    ...game,
    active: game.round !== null,
    item,
    bonus,
    open: () => {
      setOut(false);
      setBonus([]);
      game.open();
    },
  };
}

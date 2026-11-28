"use client";

import { useState } from "react";
import { pickItem, type ItemId } from "./items";
import { petStore } from "./store";
import type { PetLogEvent } from "./usePetLog";
import { useRunGame } from "./run/useRunGame";

/**
 * The obstacle run on the pet page (I-077), apart from the walk: Kkami stays
 * home in the care state and the room only waits under the run screen.
 *
 * The walk is used up on the first jump, with its find saved right then like
 * a walk's (so quitting or closing the tab still counts it); the find is shown
 * on the result card and in the log at the end.
 */
export function usePetRun({
  addLog,
}: {
  addLog: (event: PetLogEvent) => void;
}) {
  const [item, setItem] = useState<ItemId | null>(null);
  const game = useRunGame({
    onGo: () => {
      const found = pickItem();
      setItem(found);
      void petStore.getState().recordWalk(found);
      addLog({ kind: "runOut" });
    },
    onResult: ({ score, record }) => {
      addLog({ kind: "run", score, record });
      if (item) addLog({ kind: "found", item });
    },
  });
  return {
    ...game,
    active: game.round !== null,
    item,
    open: () => {
      setItem(null);
      game.open();
    },
  };
}

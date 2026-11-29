"use client";

import { STAR_PIECE } from "./items";
import type { PetLogEvent } from "./usePetLog";
import { useGameFinds } from "./useGameFinds";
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
  const finds = useGameFinds(STAR_PIECE);
  const game = useRunGame({
    onGo: () => {
      finds.go();
      addLog({ kind: "runOut" });
    },
    onResult: ({ score, record, stars }) => {
      const items = finds.bring(stars);
      addLog({ kind: "run", score, record });
      if (finds.out) addLog({ kind: "found", item: STAR_PIECE });
      if (items.length > 0) addLog({ kind: "runBonus", stars, items });
    },
  });
  return {
    ...game,
    active: game.round !== null,
    item: finds.item,
    bonus: finds.bonus,
    open: () => {
      finds.reset();
      game.open();
    },
  };
}

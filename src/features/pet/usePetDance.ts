"use client";

import { NOTE } from "./items";
import type { PetLogEvent } from "./usePetLog";
import { useGameFinds } from "./useGameFinds";
import { useDanceGame } from "./dance/useDanceGame";

/**
 * The dance step on the pet page (I-078), apart from the walk, like the
 * obstacle run: Kkami stays home and the room waits under the dance screen.
 *
 * The walk is used up when the song starts, and its find, a note, is saved
 * right then (so stopping or closing the tab still counts it). Danced to the
 * end, health left brings walk finds too (one for every 20% begun, up to
 * five), saved with the result; both show on the result card and in the log.
 */
export function usePetDance({
  addLog,
}: {
  addLog: (event: PetLogEvent) => void;
}) {
  const finds = useGameFinds(NOTE);
  const game = useDanceGame({
    onGo: (song) => {
      finds.go();
      addLog({ kind: "danceOut", song: song.id });
    },
    onResult: ({ score, record, finds: count, health }) => {
      const items = finds.bring(count);
      addLog({ kind: "dance", score, record });
      if (finds.out) addLog({ kind: "found", item: NOTE });
      if (items.length > 0) addLog({ kind: "danceBonus", health, items });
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

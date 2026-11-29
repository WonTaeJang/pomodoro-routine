"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AFFINITY_PER_SNACK } from "./affinity";
import type { ItemId, WalkItemId } from "./items";
import type { EditionId, FurnitureId, LookId, SetId, Slot } from "./furniture";
import { petStore } from "./store";

export type PetLogEvent =
  | { kind: "enter" | "wake" | "walkOut" | "home" | "stamp" }
  | { kind: "edition"; edition: EditionId }
  /** A daily box opened: what it brought. */
  | { kind: "gift" | "snow"; count: number }
  | { kind: "pat"; points: number; total: number }
  | { kind: "snack"; points: number }
  | { kind: "found" | "skipped"; item: ItemId }
  | { kind: "level"; level: number }
  | { kind: "walkLimit" | "snackLimit"; count: number }
  /** The obstacle run (I-077): off, and how it went. */
  | { kind: "runOut" }
  | { kind: "run"; score: number; record: boolean }
  /** The walk finds its stars brought (I-081). */
  | { kind: "runBonus"; stars: number; items: readonly WalkItemId[] }
  /** The dance step (I-078): off with a song, how it went, what health left brought. */
  | { kind: "danceOut"; song: string }
  | { kind: "dance"; score: number; record: boolean }
  | { kind: "danceBonus"; health: number; items: readonly WalkItemId[] }
  | { kind: "craft"; furniture: FurnitureId }
  | { kind: "place"; slot: Slot; look: LookId }
  | { kind: "set"; set: SetId };
export type PetLogEntry = PetLogEvent & { id: number; at: number };

/** Enough for a long visit; older lines drop off. */
export const LOG_LIMIT = 30;
let nextId = 0;

/**
 * What happened since the page opened, newest first. Kept in memory only:
 * a reload starts a new log. Pats and treats come from saved records.
 */
export function usePetLog() {
  const [entries, setEntries] = useState<PetLogEntry[]>([]);
  const add = useCallback((event: PetLogEvent) => {
    const entry = { ...event, id: nextId++, at: Date.now() };
    setEntries((current) => [entry, ...current].slice(0, LOG_LIMIT));
  }, []);

  // The visit starts on the client: server rendering has no clock of its own.
  // Once per page, even when development mode runs effects twice.
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current) return;
    entered.current = true;
    queueMicrotask(() => add({ kind: "enter" }));
  }, [add]);

  useEffect(
    () =>
      petStore.subscribe(({ pet }, { pet: before }) => {
        if (!pet || !before || pet.id !== before.id) return;
        const snacks = pet.totalSnacks - before.totalSnacks;
        const pats = pet.totalPats - before.totalPats;
        const snackPoints = Math.max(0, snacks) * AFFINITY_PER_SNACK;
        const points = pet.affinity.points - before.affinity.points;
        if (pats > 0)
          add({
            kind: "pat",
            points: points - snackPoints,
            total: pet.totalPats,
          });
        if (snacks > 0) add({ kind: "snack", points: snackPoints });
      }),
    [add],
  );

  return { entries, add };
}

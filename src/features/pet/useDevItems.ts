"use client";

import { useEffect } from "react";
import { NOTE, STAR_PIECE, type ItemId } from "./items";
import { findsRoom } from "./profile";
import { petStore, usePetStore } from "./store";

const isDev = process.env.NODE_ENV !== "production";
/** At most this many of each at once. */
const MOST = 100;
/** The address words and what each gives. */
const DEV_ITEMS = [
  { param: "stars", item: STAR_PIECE, name: "별 조각" },
  { param: "notes", item: NOTE, name: "음표" },
] as const satisfies readonly { param: string; item: ItemId; name: string }[];

/**
 * 개발용 별 조각·음표 (I-082, I-083). 돌봄 주소에 ?stars=20 을 붙이면 별 조각 20개,
 * ?notes=20 이면 음표 20개를 받습니다(둘 다 붙여도 됨). 산책 횟수에 세지 않는 보너스로
 * 기록하므로(돌봄 기록 `bonus`) 오늘 산책·달리기·댄스는 그대로이고, 로그인했으면 계정에도
 * 남습니다. 기록을 다시 읽을 수 있는 만큼만 넣습니다(산책마다 5개까지, `findsRoom`, 둘이
 * 함께 씀). 배포(production)에서는 아무것도 하지 않습니다.
 */
export function useDevItems(ready: boolean) {
  const loaded = usePetStore((s) => s.pet !== null);
  useEffect(() => {
    if (!isDev || !ready || !loaded) return;
    const url = new URL(window.location.href);
    const asks = DEV_ITEMS.flatMap(({ param, item, name }) => {
      const value = url.searchParams.get(param);
      if (value === null) return [];
      // Take it off first: the effect runs twice in development.
      url.searchParams.delete(param);
      const asked = Math.min(MOST, Math.floor(Number(value)) || 0);
      return asked > 0 ? [{ item, name, asked }] : [];
    });
    if (url.href !== window.location.href)
      window.history.replaceState(null, "", url);
    const { pet, recordFinds } = petStore.getState();
    if (!pet || asks.length === 0) return;
    let room = findsRoom(pet);
    const items: ItemId[] = [];
    for (const { item, name, asked } of asks) {
      const count = Math.min(asked, room);
      room -= count;
      if (count < asked)
        console.warn(
          `[dev] ${name} ${asked}개 중 ${count}개만 넣었어요: 산책 1번마다 5개까지 읽을 수 있어요.`,
        );
      items.push(...Array<ItemId>(count).fill(item));
    }
    if (items.length > 0) void recordFinds(items);
  }, [ready, loaded]);
}

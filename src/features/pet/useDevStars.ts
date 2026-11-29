"use client";

import { useEffect } from "react";
import { STAR_PIECE } from "./items";
import { findsRoom } from "./profile";
import { petStore, usePetStore } from "./store";

const isDev = process.env.NODE_ENV !== "production";
/** At most this many at once. */
const MOST = 100;

/**
 * 개발용 별 조각 (I-082). 돌봄 주소에 ?stars=20 을 붙이면 별 조각 20개를 받습니다.
 * 산책 횟수에 세지 않는 별 보너스처럼 기록하므로(돌봄 기록 `bonus`) 오늘 산책·달리기는
 * 그대로이고, 로그인했으면 계정에도 남습니다. 기록을 다시 읽을 수 있는 만큼만
 * 넣습니다(산책마다 5개까지, `findsRoom`). 배포(production)에서는 아무것도 하지 않습니다.
 */
export function useDevStars(ready: boolean) {
  const loaded = usePetStore((s) => s.pet !== null);
  useEffect(() => {
    if (!isDev || !ready || !loaded) return;
    const url = new URL(window.location.href);
    const value = url.searchParams.get("stars");
    if (value === null) return;
    // Take it off first: the effect runs twice in development.
    url.searchParams.delete("stars");
    window.history.replaceState(null, "", url);
    const { pet, recordFinds } = petStore.getState();
    const asked = Math.min(MOST, Math.floor(Number(value)) || 0);
    if (!pet || asked <= 0) return;
    const count = Math.min(asked, findsRoom(pet));
    if (count < asked)
      console.warn(
        `[dev] 별 조각 ${asked}개 중 ${count}개만 넣었어요: 산책 1번마다 5개까지 읽을 수 있어요.`,
      );
    if (count > 0) void recordFinds(Array(count).fill(STAR_PIECE));
  }, [ready, loaded]);
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_STEP_MS } from "../pixel/usePixelCanvas";
import { readBest, saveBest } from "./runBest";
import { drawRun } from "./runDraw";
import {
  createRun,
  jump,
  meters,
  points,
  RUN,
  runFinished,
  stepRun,
  stopRun,
  type RunState,
} from "./runGame";

// 장애물 달리기 한 판을 화면에 돌림: 준비 → 달리기 ⇄ 잠깐 쉬기 → 멈춰 앉기 → 결과.
// 계산은 runGame, 그리기는 runDraw. 탭이 숨으면 쉬기로 바뀌고 돌아와도 건너뛰지 않음.

export type RunPhase = "ready" | "running" | "paused" | "ending" | "result";
export type RunResult = {
  score: number;
  meters: number;
  kibbles: number;
  best: number;
  record: boolean;
};
export type RunHud = { energy: number; score: number; hurt: boolean };

/** The bar and score update this often; finer would only re-render more. */
const HUD_MS = 100;
const START_HUD: RunHud = { energy: 1, score: 0, hurt: false };

type Events = {
  /** The first jump: the run starts (the walk is used up here). */
  onGo: () => void;
  onResult: (result: RunResult) => void;
};

export function useRunGame(events: Events) {
  const [round, setRound] = useState<number | null>(null);
  const [phase, setPhase] = useState<RunPhase>("ready");
  const [hud, setHud] = useState<RunHud>(START_HUD);
  const [result, setResult] = useState<RunResult | null>(null);
  const game = useRef<RunState | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const view = useRef({ width: 0, pixels: 1 });
  const handlers = useRef(events);
  useEffect(() => {
    handlers.current = events;
  });

  const paint = useCallback(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx && game.current && view.current.width > 0)
      drawRun(ctx, game.current, view.current);
  }, []);

  // The canvas fills its box: the height shows the whole run, the width as
  // much path as fits. Sized in device pixels so dots stay sharp.
  const fit = useCallback(() => {
    const el = canvas.current;
    if (!el) return;
    const { clientWidth, clientHeight } = el;
    if (clientWidth === 0 || clientHeight === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const scale = clientHeight / RUN.height;
    el.width = Math.round(clientWidth * dpr);
    el.height = Math.round(clientHeight * dpr);
    view.current = { width: clientWidth / scale, pixels: scale * dpr };
    paint();
  }, [paint]);

  const bindCanvas = useCallback(
    (el: HTMLCanvasElement | null) => {
      canvas.current = el;
      if (!el) return;
      fit();
      const observer = new ResizeObserver(fit);
      observer.observe(el);
      return () => observer.disconnect();
    },
    [fit],
  );

  function open() {
    game.current = createRun(Math.floor(Math.random() * 2 ** 31));
    setRound((value) => (value ?? 0) + 1);
    setPhase("ready");
    setHud(START_HUD);
    setResult(null);
  }
  function close() {
    game.current = null;
    setRound(null);
  }

  /** ✓, a tap, Space or ↑: start, jump, or carry on after a pause. */
  function press() {
    const state = game.current;
    if (!state) return;
    if (phase === "ready") {
      setPhase("running");
      handlers.current.onGo();
      jump(state);
    } else if (phase === "running") jump(state);
    else if (phase === "paused") setPhase("running");
  }
  /** ✕ or Esc: a pause, and from the pause, stop. */
  function pause() {
    const state = game.current;
    if (!state) return;
    if (phase === "running") setPhase("paused");
    else if (phase === "paused") {
      stopRun(state);
      setPhase("ending");
      paint();
    }
  }

  // Frames while running (and while Kkami slows down and sits).
  const moving = phase === "running" || phase === "ending";
  useEffect(() => {
    if (!moving) return;
    let frame = 0;
    let last: number | null = null;
    let shown = -1;
    let bumps = game.current?.bumps ?? 0;
    const tick = (now: number) => {
      const state = game.current;
      if (!state) return;
      const ms = last === null ? 0 : Math.min(now - last, MAX_STEP_MS);
      last = now;
      stepRun(state, ms / 1000);
      paint();
      // A bump shows on the bar in the same frame, not at the next update.
      if (
        Math.floor(state.t * (1000 / HUD_MS)) !== shown ||
        state.bumps !== bumps
      ) {
        shown = Math.floor(state.t * (1000 / HUD_MS));
        bumps = state.bumps;
        setHud({
          energy: state.energy,
          score: points(state),
          hurt: state.t - state.hitAt < 0.5,
        });
      }
      if (runFinished(state)) {
        const score = points(state);
        const before = readBest();
        const record = saveBest(score);
        const done: RunResult = {
          score,
          meters: meters(state),
          kibbles: state.kibbles,
          best: Math.max(before, score),
          record,
        };
        setResult(done);
        setPhase("result");
        handlers.current.onResult(done);
        return;
      }
      if (state.overAt !== null) setPhase("ending");
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Another tab or a closed lid: take a breather instead of running blind.
    const onHide = () => {
      if (document.hidden && game.current?.overAt === null) setPhase("paused");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [moving, paint]);

  /** Esc: a pause, and Esc again carries on (✕ is the way to stop). */
  function escape() {
    if (phase === "running") pause();
    else if (phase === "paused") press();
  }

  // Keys while the game is up. Buttons answer Space and Enter themselves.
  const keys = useRef({ press, escape });
  useEffect(() => {
    keys.current = { press, escape };
  });
  const isOpen = round !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const onButton = target?.closest("button") != null;
      if (event.code === "ArrowUp" || (event.code === "Space" && !onButton)) {
        event.preventDefault();
        keys.current.press();
      } else if (event.code === "Escape") {
        event.preventDefault();
        keys.current.escape();
      }
    };
    // Before the page shortcuts (Space starts the timer there).
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isOpen]);

  return {
    round,
    phase,
    hud,
    result,
    bindCanvas,
    open,
    close,
    press,
    pause,
  };
}

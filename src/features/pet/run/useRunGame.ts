"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_STEP_MS } from "../pixel/usePixelCanvas";
import { readBest, saveBest } from "./runBest";
import { drawRun, fitRunCanvas } from "./runDraw";
import {
  createRun,
  jump,
  meters,
  points,
  progress,
  runFinished,
  SLOW,
  stageId,
  stars,
  STAMPS_PER_STAGE,
  stepRun,
  stopRun,
  type RunState,
} from "./runGame";
import { STAGES, type StageId } from "./runStages";

// 장애물 달리기 한 판을 화면에 돌림: 준비 → 달리기 ⇄ 잠깐 쉬기 → 멈춰 앉기 → 결과.
// 계산은 runGame, 그리기는 runDraw. 탭이 숨으면 쉬기로 바뀌고 돌아와도 건너뛰지 않음.
// 단계(I-080)는 멈추지 않고 이어지고, 헤더에는 단계 이름·진행·발자국 도장이 보임.

export type RunPhase = "ready" | "running" | "paused" | "ending" | "result";
export type RunResult = {
  score: number;
  meters: number;
  kibbles: number;
  best: number;
  record: boolean;
  /** The stage reached, and whether Kkami got through the goal. */
  stage: StageId;
  cleared: boolean;
  stamps: number;
  stampsTotal: number;
  bumps: number;
  /** 0 to 3 (none without the goal). */
  stars: number;
};
export type RunHud = {
  energy: number;
  score: number;
  hurt: boolean;
  stage: StageId;
  /** Stages done so far, with the one under way as a fraction. */
  progress: number;
  /** Stamps found in this stage (of STAMPS_PER_STAGE). */
  stamps: number;
  /** The tomato timer's time left, 0 to 1 (0: not on). */
  slow: number;
  /** Wearing the soft scarf. */
  scarf: boolean;
};

/** The bar and score update this often; finer would only re-render more. */
const HUD_MS = 100;
const START_HUD: RunHud = {
  energy: 1,
  score: 0,
  hurt: false,
  stage: STAGES[0].id,
  progress: 0,
  stamps: 0,
  slow: 0,
  scarf: false,
};
const hudOf = (state: RunState): RunHud => ({
  energy: state.energy,
  score: points(state),
  hurt: state.t - state.hitAt < 0.5,
  stage: stageId(state),
  progress: progress(state),
  stamps: Math.min(STAMPS_PER_STAGE, state.stageStamps),
  slow: state.slow / SLOW.time,
  scarf: state.scarf,
});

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

  const fit = useCallback(() => {
    const next = canvas.current && fitRunCanvas(canvas.current);
    if (!next) return;
    view.current = next;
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
    let stage = game.current?.stage ?? 0;
    let scarf = game.current?.scarf ?? false;
    const tick = (now: number) => {
      const state = game.current;
      if (!state) return;
      const ms = last === null ? 0 : Math.min(now - last, MAX_STEP_MS);
      last = now;
      stepRun(state, ms / 1000);
      paint();
      // A bump or a new stage shows in the same frame, not at the next update.
      if (
        Math.floor(state.t * (1000 / HUD_MS)) !== shown ||
        state.bumps !== bumps ||
        state.stage !== stage ||
        state.scarf !== scarf
      ) {
        scarf = state.scarf;
        shown = Math.floor(state.t * (1000 / HUD_MS));
        bumps = state.bumps;
        stage = state.stage;
        setHud(hudOf(state));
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
          stage: stageId(state),
          cleared: state.cleared,
          stamps: state.stamps,
          stampsTotal: STAGES.length * STAMPS_PER_STAGE,
          bumps: state.bumps,
          stars: stars(state),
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

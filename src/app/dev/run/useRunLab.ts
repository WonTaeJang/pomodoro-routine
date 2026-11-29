"use client";

// 테스트 페이지의 게임 루프: 실제 놀이와 같은 계산·그림에 무적, 판정 보기, 자동 달리기,
// 느리게 보기, 한 프레임씩을 더함. 산책·재료·기록창·최고 기록은 건드리지 않음.
import { useCallback, useEffect, useRef, useState } from "react";
import { isObstacle } from "@/features/pet/run/runCourse";
import {
  drawRun,
  fitRunCanvas,
  type RunView,
} from "@/features/pet/run/runDraw";
import {
  createRun,
  jump,
  kkamiDots,
  kkamiPose,
  meters,
  obstacleDots,
  points,
  RUN,
  runFinished,
  stageId,
  stars,
  stepRun,
  thingBox,
  TUNING,
  type RunState,
  type RunTuning,
} from "@/features/pet/run/runGame";
import { STAGES, type StageId } from "@/features/pet/run/runStages";
import { pilot } from "@/features/pet/run/runPilot";
import { MAX_STEP_MS } from "@/features/pet/pixel/usePixelCanvas";

export type LabFlags = { god: boolean; hits: boolean; auto: boolean };
export type LabStage = "ready" | "running" | "paused" | "over";
export type LabStats = {
  speed: number;
  meters: number;
  t: number;
  energy: number;
  height: number;
  pose: string;
  score: number;
  bumps: number;
  kibbles: number;
  piece: string;
  stage: StageId;
  stamps: number;
  slow: number;
  cleared: boolean;
};

const STATS_MS = 100;
const FRAME = 1 / 60;
const LEVEL = { 1: "쉬움", 2: "보통", 3: "어려움" } as const;
const HIT_KKAMI = "rgb(208 56 58 / 55%)";
const HIT_THING = "rgb(40 110 220 / 50%)";
const HIT_TREAT = "rgb(40 110 220 / 80%)";

function statsOf(state: RunState): LabStats {
  const x = state.distance + RUN.kkamiX;
  const span = state.course.spans.find((s) => s.from <= x && x < s.to);
  return {
    speed: Math.round(state.speed),
    meters: meters(state),
    t: state.t,
    energy: state.energy,
    height: Math.round(-state.y),
    pose: kkamiPose(state),
    score: points(state),
    bumps: state.bumps,
    kibbles: state.kibbles,
    piece: span ? `${span.id} · ${LEVEL[span.level]}` : "출발선",
    stage: stageId(state),
    stamps: stars(state),
    slow: state.slow,
    cleared: state.cleared,
  };
}

/** The bump dots over the picture. */
function drawHits(
  ctx: CanvasRenderingContext2D,
  state: RunState,
  { width, pixels }: RunView,
) {
  const fill = (
    b: { x: number; y: number; width: number; height: number },
    color: string,
  ) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      (b.x - state.distance) * pixels,
      b.y * pixels,
      b.width * pixels,
      b.height * pixels,
    );
  };
  for (const thing of state.things) {
    const x = thing.x - state.distance;
    if (x > width + 20 || x < -80) continue;
    if (isObstacle(thing))
      for (const b of obstacleDots(thing)) fill(b, HIT_THING);
    else if (!thing.done) {
      const b = thingBox(thing);
      ctx.strokeStyle = HIT_TREAT;
      ctx.lineWidth = pixels;
      ctx.strokeRect(
        (b.x - state.distance) * pixels,
        b.y * pixels,
        b.width * pixels,
        b.height * pixels,
      );
    }
  }
  for (const b of kkamiDots(state)) fill(b, HIT_KKAMI);
}

export function useRunLab() {
  const [tune, setTune] = useState<RunTuning>(() => ({ ...TUNING }));
  const [seed, setSeed] = useState(7);
  const [flags, setFlags] = useState<LabFlags>({
    god: true,
    hits: false,
    auto: false,
  });
  const [rate, setRate] = useState(1);
  /** The stage a run starts in (index into STAGES): skip ahead to test one. */
  const [first, setFirst] = useState(0);
  const [stage, setStage] = useState<LabStage>("ready");
  const [stats, setStats] = useState<LabStats | null>(null);
  const game = useRef<RunState | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<RunView>({ width: 0, pixels: 1 });
  const live = useRef({ tune, flags, rate, seed, first });
  useEffect(() => {
    live.current = { tune, flags, rate, seed, first };
  });

  const ensure = useCallback(() => {
    game.current ??= createRun(
      live.current.seed,
      { ...live.current.tune },
      live.current.first,
    );
    return game.current;
  }, []);

  const paint = useCallback(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || view.current.width === 0) return;
    const state = ensure();
    drawRun(ctx, state, view.current);
    if (live.current.flags.hits) drawHits(ctx, state, view.current);
  }, [ensure]);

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
      setStats(statsOf(ensure()));
      const observer = new ResizeObserver(fit);
      observer.observe(el);
      return () => observer.disconnect();
    },
    [fit, ensure],
  );

  /** Move on by `dt` game seconds, flying and topping up as asked. */
  const advance = useCallback(
    (dt: number) => {
      const state = ensure();
      let left = dt;
      while (left > 1e-9) {
        const step = Math.min(RUN.step, left);
        if (live.current.flags.auto) pilot(state);
        stepRun(state, step);
        if (live.current.flags.god && state.overAt === null) state.energy = 1;
        left -= step;
      }
      return state;
    },
    [ensure],
  );

  // Turning a value changes the run right away.
  useEffect(() => {
    if (game.current) game.current.tune = { ...tune };
  }, [tune]);
  // Seeing the bump dots (or not) shows at once, paused or not.
  useEffect(() => {
    paint();
  }, [flags.hits, paint]);

  useEffect(() => {
    if (stage !== "running") return;
    let frame = 0;
    let last: number | null = null;
    let shown = -1;
    const tick = (now: number) => {
      const ms = last === null ? 0 : Math.min(now - last, MAX_STEP_MS);
      last = now;
      const state = advance((ms / 1000) * live.current.rate);
      paint();
      const slot = Math.floor(now / STATS_MS);
      if (slot !== shown) {
        shown = slot;
        setStats(statsOf(state));
      }
      if (runFinished(state)) {
        setStats(statsOf(state));
        setStage("over");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [stage, advance, paint]);

  const restart = useCallback(
    (next = live.current.seed, from = live.current.first) => {
      game.current = createRun(next, { ...live.current.tune }, from);
      setStage("ready");
      paint();
      setStats(statsOf(game.current));
    },
    [paint],
  );

  function press() {
    const state = ensure();
    if (stage === "over") return restart();
    if (stage !== "running") setStage("running");
    if (stage === "paused") return;
    jump(state);
  }
  function togglePause() {
    if (stage === "running") setStage("paused");
    else if (stage === "paused") setStage("running");
  }
  function stepFrame() {
    if (stage === "over") return;
    if (stage === "running") setStage("paused");
    else if (stage === "ready") setStage("paused");
    const state = advance(FRAME);
    paint();
    setStats(statsOf(state));
    if (runFinished(state)) setStage("over");
  }
  /** Start from another stage (right away, on the same seed). */
  function startAt(index: number) {
    setFirst(index);
    restart(live.current.seed, index);
  }
  /** A random seed, and the run on it. */
  function newCourse() {
    const next = Math.floor(Math.random() * 100000);
    setSeed(next);
    restart(next);
    return next;
  }

  // Space or ↑ jumps, Esc pauses, → steps a frame (not while typing or on a slider).
  const keys = useRef({ press, togglePause, stepFrame });
  useEffect(() => {
    keys.current = { press, togglePause, stepFrame };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          "input, textarea, select, [role=slider], [contenteditable]",
        )
      )
        return;
      const onButton = target?.closest("button") != null;
      if (event.code === "ArrowUp" || (event.code === "Space" && !onButton)) {
        event.preventDefault();
        keys.current.press();
      } else if (event.code === "Escape") {
        event.preventDefault();
        keys.current.togglePause();
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        keys.current.stepFrame();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return {
    tune,
    setTune,
    seed,
    setSeed,
    flags,
    setFlags,
    rate,
    setRate,
    stage,
    stats,
    bindCanvas,
    press,
    togglePause,
    stepFrame,
    restart,
    newCourse,
    first,
    startAt,
    stageCount: STAGES.length,
  };
}

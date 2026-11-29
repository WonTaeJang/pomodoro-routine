"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addRecentSong,
  readRecentSongs,
  readSongBest,
  saveSongBest,
} from "./danceBest";
import { drawDance, fitDanceCanvas } from "./danceDraw";
import {
  advance,
  createDance,
  danceOver,
  findsFor,
  HEALTH_MAX,
  press as pressLane,
  release as releaseLane,
  type DanceState,
} from "./danceGame";
import type { DanceSong, Lane } from "./danceSong";
import { pickSong } from "./danceSongs";
import { songClock, songVoices, type SongClock } from "./danceSynth";

// 댄스 스텝 한 판을 게임기 화면에 돌림 (I-078): 준비 → 춤추기 ⇄ 잠깐 쉬기 → (체력이 다
// 떨어지면 잠깐 멈춤) → 결과. 곡은 최근 3판을 빼고 무작위. 소리는 ✓를 누를 때 깨움.
// 계산은 danceGame, 그리기는 danceDraw, 소리와 시계는 danceSynth. 탭이 숨으면 쉬기.

export type DancePhase = "ready" | "playing" | "paused" | "ending" | "result";
export type DanceHud = { health: number; score: number };
export type DanceEnd = "done" | "failed" | "stopped";
export type DanceResult = {
  song: DanceSong;
  score: number;
  best: number;
  record: boolean;
  /** Health left, 0 to 100. */
  health: number;
  /** Walk finds it brings: by health left, only when danced to the end. */
  finds: number;
  maxCombo: number;
  end: DanceEnd;
};

/** Seconds of count-in ("준비", 3, 2, 1) before the first beat. */
const LEAD = 2;
/** The bar and score update this often; finer would only re-render more. */
const HUD_MS = 100;
/** Arrows rise this fast (px a second). */
const ARROW_SPEED = 180;
/** The music's loudness (there is no volume setting of its own yet). */
const VOLUME = 0.6;
/** How long the out-of-health screen shows before the result (ms). */
const FAIL_MS = 1400;
const START_HUD: DanceHud = { health: HEALTH_MAX, score: 0 };

const KEY_LANE: Record<string, Lane> = {
  ArrowLeft: 0,
  KeyA: 0,
  ArrowRight: 1,
  KeyD: 1,
  ArrowUp: 2,
  KeyW: 2,
  ArrowDown: 3,
  KeyS: 3,
};

type Events = {
  /** The song starts (the walk is used up here). */
  onGo: (song: DanceSong) => void;
  onResult: (result: DanceResult) => void;
};

let motionQuery: MediaQueryList | null = null;
/** The device asks for less motion (looked up once, read each frame). */
const reducedMotion = () => {
  if (typeof matchMedia !== "function") return false;
  motionQuery ??= matchMedia("(prefers-reduced-motion: reduce)");
  return motionQuery.matches;
};

export function useDanceGame(events: Events) {
  const [round, setRound] = useState<number | null>(null);
  const [phase, setPhase] = useState<DancePhase>("ready");
  const [song, setSong] = useState<DanceSong | null>(null);
  const [hud, setHud] = useState<DanceHud>(START_HUD);
  const [result, setResult] = useState<DanceResult | null>(null);
  const game = useRef<DanceState | null>(null);
  const clock = useRef<SongClock | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const handlers = useRef(events);
  useEffect(() => {
    handlers.current = events;
  });

  /** Song time now: the count-in before the song starts. */
  const now = () => clock.current?.time ?? -LEAD;

  const paint = useCallback(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    const state = game.current;
    if (!el || !ctx || !state) return;
    const size = fitDanceCanvas(el);
    if (size.width === 0) return;
    // No count-in on the ready screen; it plays once the song starts.
    drawDance(ctx, size, state, now(), {
      speed: ARROW_SPEED,
      still: reducedMotion(),
      countIn: clock.current !== null,
    });
  }, []);

  const bindCanvas = useCallback(
    (el: HTMLCanvasElement | null) => {
      canvas.current = el;
      if (!el) return;
      paint();
      const observer = new ResizeObserver(paint);
      observer.observe(el);
      return () => observer.disconnect();
    },
    [paint],
  );

  function stopSound() {
    clock.current?.stop();
    clock.current = null;
  }

  function open() {
    stopSound();
    const next = pickSong(readRecentSongs());
    game.current = createDance(next);
    setSong(next);
    setRound((value) => (value ?? 0) + 1);
    setPhase("ready");
    setHud(START_HUD);
    setResult(null);
  }
  function close() {
    stopSound();
    game.current = null;
    setRound(null);
  }

  /** ✓ on the ready screen: the music starts with a count-in. */
  function start() {
    const state = game.current;
    if (!state || phase !== "ready") return;
    addRecentSong(state.song.id);
    clock.current = songClock(songVoices(state.song), 1, VOLUME);
    clock.current.play(-LEAD, 0);
    setPhase("playing");
    handlers.current.onGo(state.song);
  }
  function pause() {
    if (phase !== "playing") return;
    clock.current?.pause();
    setPhase("paused");
    paint();
  }
  function resume() {
    if (phase !== "paused") return;
    clock.current?.play();
    setPhase("playing");
  }

  const finish = useCallback((end: DanceEnd) => {
    const state = game.current;
    if (!state) return;
    stopSound();
    const id = state.song.id;
    const before = readSongBest(id);
    const record = saveSongBest(id, state.score);
    const done: DanceResult = {
      song: state.song,
      score: state.score,
      best: Math.max(before, state.score),
      record,
      health: Math.round(state.health),
      finds: end === "done" ? findsFor(state.health) : 0,
      maxCombo: state.maxCombo,
      end,
    };
    setResult(done);
    setPhase("result");
    handlers.current.onResult(done);
  }, []);

  /** ✕ while taking a break: stop here (only the note comes home). */
  function stop() {
    if (phase === "paused") finish("stopped");
  }

  /** Input time in song seconds: when the key went down, not when it arrived. */
  const inputTime = (timeStamp: number) =>
    now() - (performance.now() - timeStamp) / 1000;
  function press(lane: Lane, timeStamp = performance.now()) {
    const state = game.current;
    if (!state || phase !== "playing") return;
    pressLane(state, lane, inputTime(timeStamp));
  }
  function release(lane: Lane, timeStamp = performance.now()) {
    const state = game.current;
    if (!state) return;
    // Let go during a break (or after): only the key comes up, nothing breaks.
    if (phase === "playing") releaseLane(state, lane, inputTime(timeStamp));
    else state.down[lane] = false;
  }

  // Frames while dancing.
  const playing = phase === "playing";
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let lastHud = 0;
    const tick = (at: number) => {
      const state = game.current;
      if (!state) return;
      const time = now();
      advance(state, time);
      paint();
      if (at - lastHud > HUD_MS || state.failed !== null) {
        lastHud = at;
        setHud({ health: state.health, score: state.score });
      }
      if (danceOver(state, time)) {
        if (state.failed === null) return finish("done");
        // Out of health: the music stops and the screen says so for a moment.
        clock.current?.pause();
        setPhase("ending");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Another tab or a closed lid: take a break instead of dancing blind.
    const onHide = () => {
      if (!document.hidden) return;
      clock.current?.pause();
      setPhase("paused");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [playing, paint, finish]);

  // Out of health: the result after a moment.
  const ending = phase === "ending";
  useEffect(() => {
    if (!ending) return;
    const timer = setTimeout(() => finish("failed"), FAIL_MS);
    return () => clearTimeout(timer);
  }, [ending, finish]);

  // Leaving the page stops the music.
  useEffect(() => () => clock.current?.stop(), []);

  // Keys while the game is up: arrows (or WASD) step, Space or Enter starts
  // or carries on, Esc takes a break and carries on.
  const keys = useRef({ press, release, start, pause, resume, phase });
  useEffect(() => {
    keys.current = { press, release, start, pause, resume, phase };
  });
  const isOpen = round !== null;
  useEffect(() => {
    if (!isOpen) return;
    const typing = (target: EventTarget | null) =>
      target instanceof Element &&
      target.closest("input, textarea, select, [contenteditable]") !== null;
    const onDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || typing(event.target)) return;
      const k = keys.current;
      const lane = KEY_LANE[event.code];
      if (lane !== undefined) {
        event.preventDefault();
        if (!event.repeat) k.press(lane, event.timeStamp);
        return;
      }
      if (event.repeat) return;
      const onButton =
        event.target instanceof Element &&
        event.target.closest("button") !== null;
      if ((event.code === "Space" || event.code === "Enter") && !onButton) {
        event.preventDefault();
        if (k.phase === "ready") k.start();
        else if (k.phase === "paused") k.resume();
      } else if (event.code === "Escape") {
        event.preventDefault();
        if (k.phase === "playing") k.pause();
        else if (k.phase === "paused") k.resume();
      }
    };
    const onUp = (event: KeyboardEvent) => {
      const lane = KEY_LANE[event.code];
      if (lane !== undefined) keys.current.release(lane, event.timeStamp);
    };
    // Before the page shortcuts (Space starts the timer there).
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [isOpen]);

  return {
    round,
    phase,
    song,
    hud,
    result,
    bindCanvas,
    open,
    close,
    start,
    pause,
    resume,
    stop,
    press,
    release,
  };
}

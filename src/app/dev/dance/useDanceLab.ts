"use client";

// 댄스 스텝 테스트 (I-078, 개발 전용)의 루프: 오디오 시계로 곡을 돌리고, 버튼·키보드 입력을
// 지연 보정해 판정하고, 자동 플레이·박자 맞추기(지연 측정)·체력 조절·무작위 곡을 함.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  accuracy,
  advance,
  createDance,
  danceOver,
  grade,
  poseAt,
  press,
  release,
  HEALTH,
  TUNING,
  type DanceState,
  type DanceTuning,
  type Judgement,
  type HealthRule,
} from "@/features/pet/dance/danceGame";
import { drawDance, fitDanceCanvas } from "@/features/pet/dance/danceDraw";
import { timeBeat, type Lane } from "@/features/pet/dance/danceSong";
import {
  DANCE_SONGS,
  pickSong,
  RECENT_SONGS,
} from "@/features/pet/dance/danceSongs";
import {
  clickVoices,
  songClock,
  songVoices,
  type SongClock,
} from "@/features/pet/dance/danceSynth";

export type LabPhase = "ready" | "playing" | "paused" | "over";
export type LabFlags = { auto: boolean; sound: boolean; windows: boolean };
export type LogEntry = {
  id: number;
  lane: Lane | null;
  judgement: Judgement | "hold";
  ms: number | null;
};
export type LabStats = {
  time: number;
  beat: number;
  score: number;
  combo: number;
  maxCombo: number;
  counts: Record<Judgement, number>;
  holds: { done: number; broken: number };
  accuracy: number;
  grade: string;
  fever: boolean;
  pose: string;
  left: number;
  total: number;
  /** Average of the hits: early (-) or late (+), ms. */
  mean: number | null;
  health: number;
  /** Health ran out (the run ended early). */
  failed: boolean;
};

/** Seconds of count-in before beat 0. */
const LEAD = 2;
const STATS_MS = 100;
const CALIBRATE = { bpm: 100, beats: 20, skip: 4 };

type Clock = SongClock;

export function useDanceLab() {
  const [songIndex, setSongIndex] = useState(0);
  const [rate, setRate] = useState(1);
  const [flags, setFlags] = useState<LabFlags>({
    auto: false,
    sound: true,
    windows: true,
  });
  const [offsetMs, setOffsetMs] = useState(0);
  const [speed, setSpeed] = useState(180);
  const [tune, setTune] = useState<DanceTuning>({ ...TUNING });
  const [health, setHealth] = useState<HealthRule>({ ...HEALTH });
  const [recent, setRecent] = useState<string[]>([]);
  const [phase, setPhase] = useState<LabPhase>("ready");
  const [stats, setStats] = useState<LabStats | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [calib, setCalib] = useState<{
    running: boolean;
    taps: number;
    result: number | null;
    beat: number;
  }>({
    running: false,
    taps: 0,
    result: null,
    beat: -1,
  });

  const song = DANCE_SONGS[songIndex];
  const state = useRef<DanceState>(createDance(song, tune));
  const healthRef = useRef(health);
  const clock = useRef<Clock | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const settings = useRef({ rate, flags, offsetMs, speed });
  const pilotUp = useRef<(number | null)[]>([null, null, null, null]);
  const logId = useRef(0);
  const calibTaps = useRef<number[]>([]);
  const calibClock = useRef<Clock | null>(null);
  const calibTimer = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    settings.current = { rate, flags, offsetMs, speed };
    clock.current?.setVolume(flags.sound ? 0.8 : 0);
  }, [rate, flags, offsetMs, speed]);

  const addLog = useCallback((entry: Omit<LogEntry, "id">) => {
    setLog((list) => [{ ...entry, id: logId.current++ }, ...list].slice(0, 14));
  }, []);

  const makeClock = useCallback(
    (voices: ReturnType<typeof songVoices>, r: number): Clock =>
      songClock(voices, r, settings.current.flags.sound ? 0.8 : 0),
    [],
  );

  /** A fresh run of the song (stopped at the count-in). */
  const reset = useCallback(
    (index = songIndex, nextTune = tune) => {
      clock.current?.stop();
      clock.current = null;
      state.current = createDance(
        DANCE_SONGS[index],
        nextTune,
        healthRef.current,
      );
      pilotUp.current = [null, null, null, null];
      setLog([]);
      setPhase("ready");
    },
    [songIndex, tune],
  );

  const start = useCallback(() => {
    if (phaseRef.current === "playing") return;
    if (phaseRef.current === "over") reset();
    if (!clock.current) {
      const { id } = state.current.song;
      setRecent((list) => [...list, id].slice(-RECENT_SONGS));
      clock.current = makeClock(
        songVoices(state.current.song),
        settings.current.rate,
      );
      clock.current.play(-LEAD, 0);
    } else clock.current.play();
    setPhase("playing");
  }, [makeClock, reset]);

  const pause = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    clock.current?.pause();
    setPhase("paused");
  }, []);

  const toggle = useCallback(() => {
    if (phaseRef.current === "playing") pause();
    else start();
  }, [pause, start]);

  /** Song time of an input event, less the delay setting. */
  const inputTime = (timeStamp: number) => {
    const now = clock.current?.time ?? 0;
    const { rate: r, offsetMs: off } = settings.current;
    return now - ((performance.now() - timeStamp) / 1000) * r - off / 1000;
  };

  const pressLane = useCallback(
    (lane: Lane, timeStamp = performance.now()) => {
      if (calibClock.current) {
        calibTaps.current.push(
          calibClock.current.time - (performance.now() - timeStamp) / 1000,
        );
        setCalib((c) => ({ ...c, taps: calibTaps.current.length }));
        return;
      }
      if (phaseRef.current !== "playing") {
        state.current.down[lane] = true;
        return;
      }
      const judgement = press(state.current, lane, inputTime(timeStamp));
      if (judgement) {
        const offset = state.current.last?.offset;
        addLog({
          lane,
          judgement,
          ms: offset == null ? null : Math.round(offset * 1000),
        });
      }
    },
    [addLog],
  );

  const releaseLane = useCallback(
    (lane: Lane, timeStamp = performance.now()) => {
      const s = state.current;
      const before = s.holds.broken;
      release(
        s,
        lane,
        phaseRef.current === "playing" ? inputTime(timeStamp) : Infinity,
      );
      if (s.holds.broken > before)
        addLog({ lane, judgement: "hold", ms: null });
    },
    [addLog],
  );

  // The frame loop
  useEffect(() => {
    let raf = 0;
    let lastStats = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      const s = state.current;
      const t = clock.current?.time ?? -LEAD;
      if (phaseRef.current === "playing") {
        if (settings.current.flags.auto) {
          for (
            let i = s.next;
            i < s.notes.length && s.notes[i].time <= t;
            i++
          ) {
            const note = s.notes[i];
            if (s.marks[i].judgement) continue;
            press(s, note.lane, note.time);
            addLog({ lane: note.lane, judgement: "perfect", ms: 0 });
            pilotUp.current[note.lane] = note.end ?? note.time + 0.08;
          }
          pilotUp.current.forEach((up, lane) => {
            if (up !== null && t >= up) {
              release(s, lane as Lane, up);
              pilotUp.current[lane] = null;
            }
          });
        }
        advance(s, t);
        if (danceOver(s, t)) {
          clock.current?.pause();
          setPhase("over");
        }
      }
      if (el && ctx) {
        const size = fitDanceCanvas(el);
        drawDance(ctx, size, s, t, {
          speed: settings.current.speed,
          windows: settings.current.flags.windows,
        });
      }
      if (now - lastStats > STATS_MS) {
        lastStats = now;
        const hits = s.marks.filter((m) => m.offset !== null);
        setStats({
          time: t,
          beat: timeBeat(s.song.tempo, Math.max(0, t)),
          score: s.score,
          combo: s.combo,
          maxCombo: s.maxCombo,
          counts: { ...s.counts },
          holds: { ...s.holds },
          accuracy: accuracy(s),
          grade: grade(s),
          fever: s.fever,
          pose: poseAt(s, t).pose,
          left: s.notes.length - s.next,
          total: s.notes.length,
          mean: hits.length
            ? Math.round(
                (hits.reduce((a, m) => a + (m.offset ?? 0), 0) / hits.length) *
                  1000,
              )
            : null,
          health: s.health,
          failed: s.failed !== null,
        });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [addLog]);

  // Leaving the tab pauses; leaving the page stops the sound.
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      clock.current?.stop();
      calibClock.current?.stop();
      if (calibTimer.current !== null) window.clearInterval(calibTimer.current);
    };
  }, [pause]);

  const chooseSong = useCallback(
    (index: number) => {
      setSongIndex(index);
      reset(index);
    },
    [reset],
  );
  /** A song at random, not one of the last few started (as the game will pick). */
  const randomSong = useCallback(() => {
    const next = pickSong(recent);
    chooseSong(DANCE_SONGS.indexOf(next));
  }, [chooseSong, recent]);
  const changeRate = useCallback((next: number) => {
    setRate(next);
    settings.current.rate = next;
    clock.current?.setRate(next);
  }, []);
  const changeHealth = useCallback((next: HealthRule) => {
    setHealth(next);
    healthRef.current = next;
    state.current.healthRule = next;
  }, []);
  const changeTune = useCallback((next: DanceTuning) => {
    setTune(next);
    state.current.tune = next;
  }, []);

  /** Delay check: click along with 20 beats; the average gap is the delay. */
  const calibrate = useCallback(() => {
    pause();
    calibClock.current?.stop();
    if (calibTimer.current !== null) window.clearInterval(calibTimer.current);
    calibTaps.current = [];
    const voices = clickVoices(CALIBRATE.beats, CALIBRATE.bpm);
    const c = makeClock(voices, 1);
    c.setVolume(0.8);
    c.play(-1, 0);
    calibClock.current = c;
    setCalib({ running: true, taps: 0, result: null, beat: -1 });
    const span = 60 / CALIBRATE.bpm;
    calibTimer.current = window.setInterval(() => {
      const t = c.time;
      setCalib((cal) => ({ ...cal, beat: t >= 0 ? Math.floor(t / span) : -1 }));
      if (t < CALIBRATE.beats * span + 0.5) return;
      if (calibTimer.current !== null) window.clearInterval(calibTimer.current);
      calibTimer.current = null;
      c.stop();
      calibClock.current = null;
      const gaps = calibTaps.current
        .map((tap) => tap - Math.round(tap / span) * span)
        .filter(
          (_, i, all) => all.length - i <= CALIBRATE.beats - CALIBRATE.skip,
        );
      const result =
        gaps.length >= 4
          ? Math.round((gaps.reduce((a, g) => a + g, 0) / gaps.length) * 1000)
          : null;
      if (result !== null) setOffsetMs(result);
      setCalib({
        running: false,
        taps: calibTaps.current.length,
        result,
        beat: -1,
      });
    }, 50);
  }, [makeClock, pause]);

  const restart = useCallback(() => reset(), [reset]);
  const bindCanvas = useCallback((el: HTMLCanvasElement | null) => {
    canvas.current = el;
  }, []);

  return {
    song,
    songIndex,
    chooseSong,
    randomSong,
    recent,
    rate,
    changeRate,
    flags,
    setFlags,
    offsetMs,
    setOffsetMs,
    speed,
    setSpeed,
    tune,
    changeTune,
    health,
    changeHealth,
    phase,
    stats,
    log,
    calib,
    calibrate,
    start,
    toggle,
    restart,
    pressLane,
    releaseLane,
    bindCanvas,
  };
}

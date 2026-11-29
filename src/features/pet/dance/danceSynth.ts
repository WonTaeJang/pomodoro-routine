// 댄스 스텝 (I-078)의 소리: 곡의 음 데이터를 Web Audio로 그 자리에서 연주함(음악 파일 없음).
// 멜로디는 25% 사각파, 베이스는 삼각파, 엇박 화음은 50% 사각파, 드럼은 잡음.
// 조금씩 앞을 내다보며 예약하고(lookahead), 멈추면 예약한 소리를 끄고 그 자리부터 다시 예약함.
// 빠르기를 바꾸면(연습 속도) 아직 안 울린 예약만 지우고 새 빠르기로 다시 예약함.
// 시계는 오디오 시계: 탭이 숨어도 느려지지 않고, 화면의 화살표도 이 시계를 따라 움직임.

import { unlockAudio } from "@/lib/audio";
import { beatTime, type DanceSong, type DrumKind } from "./danceSong";

const LOOKAHEAD = 0.3; // s scheduled ahead
const TICK_MS = 60;
const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

type Voice = {
  time: number;
  play: (
    out: AudioNode,
    at: number,
    length: number,
  ) => AudioScheduledSourceNode[];
  length: number;
};

const waves = new WeakMap<BaseAudioContext, Record<string, PeriodicWave>>();
/** A pulse wave with this share of each cycle high (0.25 or 0.5), built once per context. */
function pulse(ctx: BaseAudioContext, duty: number) {
  const key = String(duty);
  const made = waves.get(ctx) ?? {};
  if (!made[key]) {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      real[k] = (2 / (k * Math.PI)) * Math.sin(2 * Math.PI * k * duty);
      imag[k] = (2 / (k * Math.PI)) * (1 - Math.cos(2 * Math.PI * k * duty));
    }
    made[key] = ctx.createPeriodicWave(real, imag);
    waves.set(ctx, made);
  }
  return made[key];
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext) {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // A fixed pattern: the same hiss every time.
    let seed = 1;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    noises.set(ctx, buffer);
  }
  return buffer;
}

/** A gain that rises fast, settles to `sustain`, and fades at the end. */
function envelope(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  length: number,
  peak: number,
  decay: number,
  sustain: number,
) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + 0.005);
  gain.gain.setTargetAtTime(peak * sustain, at + 0.005, decay);
  gain.gain.setTargetAtTime(0, at + length, 0.015);
  gain.connect(out);
  return gain;
}

function tone(
  type: "lead" | "bass" | "chord",
  pitches: readonly number[],
): Voice["play"] {
  return (out, at, length) => {
    const ctx = out.context;
    const sources: AudioScheduledSourceNode[] = [];
    const [peak, decay, sustain] =
      type === "lead"
        ? [0.16, 0.16, 0.55]
        : type === "bass"
          ? [0.3, 0.1, 0.45]
          : [(0.06 / pitches.length) * 3, 0.05, 0.2];
    const gain = envelope(ctx, out, at, length, peak, decay, sustain);
    for (const pitch of pitches) {
      const osc = ctx.createOscillator();
      if (type === "bass") osc.type = "triangle";
      else osc.setPeriodicWave(pulse(ctx, type === "lead" ? 0.25 : 0.5));
      osc.frequency.setValueAtTime(hz(pitch), at);
      osc.connect(gain);
      osc.start(at);
      osc.stop(at + length + 0.1);
      sources.push(osc);
    }
    return sources;
  };
}

function drum(kind: DrumKind): Voice["play"] {
  return (out, at) => {
    const ctx = out.context;
    if (kind === "kick") {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(140, at);
      osc.frequency.exponentialRampToValueAtTime(50, at + 0.12);
      const gain = envelope(ctx, out, at, 0.12, 0.8, 0.05, 0);
      osc.connect(gain);
      osc.start(at);
      osc.stop(at + 0.25);
      return [osc];
    }
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = kind === "hat" ? 7000 : 1200;
    const length = kind === "hat" ? 0.03 : 0.1;
    const gain = envelope(
      ctx,
      out,
      at,
      length,
      kind === "hat" ? 0.12 : 0.3,
      kind === "hat" ? 0.01 : 0.04,
      0,
    );
    src.connect(filter).connect(gain);
    src.start(at, Math.random() * 0.5);
    src.stop(at + length + 0.05);
    return [src];
  };
}

/** Every sound of a song, with its start and length in seconds, in time order. */
export function songVoices(song: DanceSong): Voice[] {
  const t = (beat: number) => beatTime(song.tempo, beat);
  const len = (beat: number, beats: number) =>
    (t(beat + beats) - t(beat)) * 0.9;
  const { lead, bass, chords, drums } = song.music;
  return [
    ...lead.map(([b, n, p]) => ({
      time: t(b),
      length: len(b, n),
      play: tone("lead", [p]),
    })),
    ...bass.map(([b, n, p]) => ({
      time: t(b),
      length: len(b, n),
      play: tone("bass", [p]),
    })),
    ...chords.map(([b, n, ps]) => ({
      time: t(b),
      length: len(b, n),
      play: tone("chord", ps),
    })),
    ...drums.map(([b, kind]) => ({
      time: t(b),
      length: 0.1,
      play: drum(kind),
    })),
  ].sort((a, b) => a.time - b.time);
}

/** A short click on each beat, for the delay check. */
export function clickVoices(beats: number, bpm: number): Voice[] {
  return Array.from({ length: beats }, (_, i) => ({
    time: (i * 60) / bpm,
    length: 0.05,
    play: tone("lead", [i % 4 === 0 ? 84 : 79]),
  }));
}

/**
 * Plays voices on an audio context against a song clock. `rate` slows the
 * whole song (and the clock) for practice; the pitch stays the same.
 */
export class DancePlayer {
  private out: GainNode;
  /** Sounds scheduled or playing, with their start (audio time). */
  private live = new Map<AudioScheduledSourceNode, number>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  /** Audio time at song time 0. */
  private zero = 0;
  private playing = false;
  private paused = 0;

  constructor(
    private ctx: AudioContext,
    private voices: Voice[],
    private speed = 1,
    volume = 0.8,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = volume;
    this.out.connect(ctx.destination);
  }

  setVolume(volume: number) {
    this.out.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.02);
  }

  /** The song clock (s): negative during the lead-in. */
  get time() {
    return this.playing
      ? (this.ctx.currentTime - this.zero) * this.speed
      : this.paused;
  }

  /** Song seconds a real second. */
  get rate() {
    return this.speed;
  }

  /** Play faster or slower from here on (the pitch stays the same). */
  setRate(rate: number) {
    if (rate === this.speed) return;
    if (!this.playing) {
      this.speed = rate;
      return;
    }
    const at = this.time;
    this.speed = rate;
    this.zero = this.ctx.currentTime - at / rate;
    // Sounds already playing finish; ones not started yet are timed again.
    const now = this.ctx.currentTime;
    for (const [source, start] of this.live)
      if (start > now) {
        source.stop();
        this.live.delete(source);
      }
    this.next = this.firstFrom(at);
    this.tick();
  }

  private firstFrom(time: number) {
    const i = this.voices.findIndex((v) => v.time >= time - 0.001);
    return i < 0 ? this.voices.length : i;
  }

  /** Start (or carry on) from song time `from`, after `lead` seconds of lead-in. */
  play(from = this.paused, lead = 0) {
    this.stopSounds();
    this.zero = this.ctx.currentTime + lead - from / this.speed;
    this.next = this.firstFrom(from);
    this.playing = true;
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  pause() {
    if (!this.playing) return;
    this.paused = this.time;
    this.playing = false;
    this.stopSounds();
  }

  stop() {
    this.pause();
    this.paused = 0;
    this.out.disconnect();
  }

  private tick() {
    const until = this.ctx.currentTime + LOOKAHEAD;
    while (this.next < this.voices.length) {
      const voice = this.voices[this.next];
      const at = this.zero + voice.time / this.speed;
      if (at > until) break;
      if (at >= this.ctx.currentTime - 0.01) {
        const start = Math.max(at, this.ctx.currentTime);
        for (const source of voice.play(
          this.out,
          start,
          voice.length / this.speed,
        )) {
          this.live.set(source, start);
          source.onended = () => this.live.delete(source);
        }
      }
      this.next++;
    }
  }

  private stopSounds() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const source of this.live.keys()) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    this.live.clear();
  }
}

/** A clock that runs on the page's timer when there is no audio (no sound). */
class TimerClock {
  private zero = 0;
  private stopped: number | null = 0;
  constructor(public rate: number) {}
  get time() {
    return this.stopped ?? ((performance.now() - this.zero) / 1000) * this.rate;
  }
  setRate(rate: number) {
    const at = this.time;
    this.rate = rate;
    if (this.stopped === null) this.play(at);
  }
  play(from = this.time, lead = 0) {
    this.zero = performance.now() + lead * 1000 - (from / this.rate) * 1000;
    this.stopped = null;
  }
  pause() {
    this.stopped = this.time;
  }
  stop() {
    this.stopped = 0;
  }
  setVolume() {}
}

/** What a song's clock can do, with sound or without. */
export type SongClock = Pick<
  DancePlayer,
  "time" | "rate" | "setRate" | "play" | "pause" | "stop" | "setVolume"
>;

/**
 * A clock that plays `voices`; call it from a click or key press, which lets
 * the browser make sound. Without audio it keeps time silently.
 */
export function songClock(
  voices: readonly Voice[],
  rate = 1,
  volume = 0.8,
): SongClock {
  const ctx = unlockAudio();
  return ctx
    ? new DancePlayer(ctx, [...voices], rate, volume)
    : new TimerClock(rate);
}

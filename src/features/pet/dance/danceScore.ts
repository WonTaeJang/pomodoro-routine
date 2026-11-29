// 댄스 스텝 (I-078) 곡 만들기: 짧은 악보 글(멜로디 "C5:4 D5:1 …", 마디마다 화음 이름)과 반주 형식으로
// 곡 전체(멜로디·베이스·화음·드럼)와 화살표 악보를 만듦. 곡 데이터가 작고(곡마다 몇 줄),
// 고치기 쉬움. 화살표는 멜로디를 따라 자동으로 놓고(높아지면 ▶·▲, 낮아지면 ◀·▼),
// 곡 앞부분은 한 박마다, 뒤로 갈수록 반 박마다·두 개 동시까지 촘촘해짐.

import {
  beatTime,
  type ChartNote,
  type DanceSong,
  type DrumHit,
  type Lane,
  type MusicChord,
  type MusicNote,
  type TempoChange,
} from "./danceSong";

/** Bass root and chord tones (MIDI) by name. */
const CHORDS: Record<string, readonly [number, readonly number[]]> = {
  C: [36, [60, 64, 67]],
  Cm: [36, [60, 63, 67]],
  "C#": [37, [61, 65, 68]],
  D: [38, [62, 66, 69]],
  E: [40, [59, 64, 68]],
  F: [41, [60, 65, 69]],
  Fm: [41, [60, 65, 68]],
  "F#": [42, [61, 66, 70]],
  "F#m": [42, [61, 66, 69]],
  G: [43, [59, 62, 67]],
  G7: [43, [59, 62, 65]],
  Ab: [44, [60, 63, 68]],
  A: [45, [61, 64, 69]],
  A7: [45, [61, 64, 67]],
  /** A7 with the B on top (도나우의 B). */
  A9: [45, [61, 64, 67, 71]],
  "A#": [46, [58, 62, 65]],
  Am: [45, [60, 64, 69]],
  B: [47, [59, 63, 66]],
  Bm: [47, [62, 66, 71]],
};

/**
 * galop: kick on every beat, snare on every off-beat (캉캉·윌리엄 텔)
 * march: kick on every beat, snare on beat 2 · pop: kick on 1 and 3, snare on 2 and 4
 * waltz: bass and kick on 1, chord on 2 and 3
 */
export type BandStyle = "galop" | "march" | "pop" | "waltz";

export type ScoreSection = {
  /** Melody: "C5:4 D5:1 -:2 …", note (or - for a rest) and length in units. */
  notes: string;
  /**
   * A chord name a bar, repeated if shorter than the section; "G7|C" splits
   * the bar in half (the second half from the middle beat on; not in a waltz).
   */
  chords: string;
};

export type Score = {
  id: string;
  title: string;
  composer: string;
  bpm: number;
  /** Speeds up evenly to this by the end (산왕의 궁전에서). */
  bpmEnd?: number;
  /** Beats a bar. */
  meter: 2 | 3 | 4;
  /** Beats a melody unit (0.25 = sixteenths). */
  unit: number;
  style: BandStyle;
  /** Lead played this many octaves up (the arrows follow the written notes). */
  leadOctave?: number;
  /** The bass doubles the melody two octaves down instead of the oom-pah. */
  bassMelody?: boolean;
  /** Arrows at least this far apart (s). */
  minGap?: number;
  sections: Record<string, ScoreSection>;
  /** Section names in playing order. */
  form: string;
  /** A hand-made chart instead of the automatic one (박자 연습). */
  chart?: readonly ChartNote[];
};

const NOTE_NAMES: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  "E#": 5,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

/** "C#5" → 73; "-" (a rest) → null. */
function pitchOf(name: string): number | null {
  if (name === "-") return null;
  const step = NOTE_NAMES[name.slice(0, -1)];
  const octave = Number(name.slice(-1));
  if (step === undefined || Number.isNaN(octave))
    throw new Error(`Unknown note ${name}`);
  return 12 * (octave + 1) + step;
}

type Written = { pitch: number | null; units: number };
function parseNotes(text: string): Written[] {
  return text
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [name, units] = token.split(":");
      return { pitch: pitchOf(name), units: Number(units) };
    });
}

/** A melody note in beats, as written (before the lead octave). */
type Tune = { beat: number; beats: number; pitch: number };

/** The minimum gap (s) between arrows on the normal level. */
const MIN_GAP = 0.24;
/** Share of the song with an arrow a beat at most (the warm-up). */
const WARM_UP = 0.2;
/** From this share of the song, some arrows come two at once. */
const DOUBLES_FROM = 0.45;

/** Lane for a melody step: a leap up ▲, a step up ▶, a step down ◀, a leap down ▼, the same note the same arrow. */
function laneFor(step: number, lastLane: Lane, run: number): Lane {
  if (step === 0) return lastLane;
  let lane: Lane = step >= 3 ? 2 : step > 0 ? 1 : step > -3 ? 0 : 3;
  // The same arrow again for a moving tune swaps sides (▶ ↔ ▲, ◀ ↔ ▼), so scales move about.
  if (lane === lastLane && run >= 1) lane = SWAP[lane];
  return lane;
}
const SWAP: Record<Lane, Lane> = { 0: 3, 1: 2, 2: 1, 3: 0 };

/** The other arrow for two at once: ◀▶ together or ▲▼ together. */
const PARTNER: Record<Lane, Lane> = { 0: 1, 1: 0, 2: 3, 3: 2 };

/** Arrows along the melody (see the top of the file). */
function autoChart(
  tune: readonly Tune[],
  tempo: readonly TempoChange[],
  meter: number,
  end: number,
  minGap = MIN_GAP,
): ChartNote[] {
  const chart: ChartNote[] = [];
  const time = (beat: number) => beatTime(tempo, beat);
  let lastPitch: number | null = null;
  let lastLane: Lane = 1;
  let run = 0;
  let lastBeat = -Infinity;
  let busyUntil = -Infinity;
  let lastDoubleBar = -Infinity;
  for (const note of tune) {
    const share = note.beat / end;
    const grid = share < WARM_UP ? 1 : 0.5;
    if (note.beat < busyUntil - 1e-6) continue;
    if (Math.abs(note.beat / grid - Math.round(note.beat / grid)) > 1e-6)
      continue;
    if (time(note.beat) - time(lastBeat) < minGap - 1e-6) continue;
    const lane: Lane =
      lastPitch === null ? 1 : laneFor(note.pitch - lastPitch, lastLane, run);
    run = lane === lastLane ? run + 1 : 0;
    lastLane = lane;
    lastPitch = note.pitch;
    lastBeat = note.beat;
    const seconds = time(note.beat + note.beats) - time(note.beat);
    const hold =
      note.beats >= 1.5 && seconds >= 0.6
        ? Math.floor((note.beats - 0.5) * 2) / 2
        : undefined;
    chart.push(
      hold ? { beat: note.beat, lane, hold } : { beat: note.beat, lane },
    );
    busyUntil = hold ? note.beat + hold + 0.5 : note.beat;
    // Two at once on a bar line, at most every other bar, later in the song.
    const bar = note.beat / meter;
    if (
      !hold &&
      share >= DOUBLES_FROM &&
      Number.isInteger(bar) &&
      bar - lastDoubleBar >= 2
    ) {
      chart.push({ beat: note.beat, lane: PARTNER[lane] });
      lastDoubleBar = bar;
    }
  }
  return chart;
}

/** The whole song from a score: one bar of band before the tune, one closing hit after. */
export function buildSong(score: Score): DanceSong {
  const { meter, unit } = score;
  const tune: Tune[] = [];
  const words = (text: string) => text.trim().split(/\s+/);
  const form = words(score.form).map((key) => {
    const section = score.sections[key];
    if (!section) throw new Error(`${score.id}: no section ${key}`);
    return [key, section] as const;
  });
  const chordOf = (name: string) => {
    const chord = CHORDS[name];
    if (!chord) throw new Error(`${score.id}: no chord ${name}`);
    return chord;
  };
  /** Each bar's chord for its first and second half. */
  const barChords: [string, string][] = [];
  const split = (token: string): [string, string] => {
    const [first, second = first] = token.split("|");
    return [first, second];
  };
  let beat = meter; // a bar of band first, on the first chord
  barChords.push(split(words(form[0][1].chords)[0]));
  for (const [key, section] of form) {
    let at = beat;
    for (const { pitch, units } of parseNotes(section.notes)) {
      if (pitch !== null) tune.push({ beat: at, beats: units * unit, pitch });
      at += units * unit;
    }
    const bars = (at - beat) / meter;
    if (Math.abs(bars - Math.round(bars)) > 1e-6)
      throw new Error(`${score.id}: section ${key} is not whole bars`);
    const names = words(section.chords);
    for (let i = 0; i < bars; i++)
      barChords.push(split(names[i % names.length]));
    beat += bars * meter;
  }
  const end = beat; // where the closing hit falls
  const length = end + meter;

  // Tempo: steady, or a change every bar for a speed-up.
  const tempo: TempoChange[] = [];
  const totalBars = length / meter;
  for (let bar = 0; bar < (score.bpmEnd ? totalBars : 1); bar++)
    tempo.push({
      beat: bar * meter,
      bpm: score.bpmEnd
        ? Math.round(
            score.bpm + ((score.bpmEnd - score.bpm) * bar) / (totalBars - 1),
          )
        : score.bpm,
    });

  const octave = 12 * (score.leadOctave ?? 0);
  const lead: MusicNote[] = tune.map((n) => [
    n.beat,
    n.beats,
    n.pitch + octave,
  ]);
  const bass: MusicNote[] = [];
  const chords: MusicChord[] = [];
  const drums: DrumHit[] = [];
  if (score.bassMelody)
    for (const n of tune) bass.push([n.beat, n.beats, n.pitch - 24]);
  barChords.forEach((halves, bar) => {
    const b0 = bar * meter;
    if (score.style === "waltz") {
      const [root, tones] = chordOf(halves[0]);
      for (let k = 0; k < meter; k++) {
        drums.push([b0 + k, "hat"]);
        if (k === 0) {
          drums.push([b0, "kick"]);
          if (!score.bassMelody) bass.push([b0, 1, root]);
        } else chords.push([b0 + k, 0.5, tones]);
      }
      return;
    }
    for (let k = 0; k < meter * 2; k++) {
      const at = b0 + k / 2;
      const off = k % 2 === 1;
      const [root, tones] = chordOf(halves[k < meter ? 0 : 1]);
      if (!score.bassMelody) bass.push([at, 0.5, root + (off ? 7 : 0)]);
      if (off) chords.push([at, 0.35, tones]);
      drums.push([at, "hat"]);
      const kick = score.style === "pop" ? k % 4 === 0 : !off;
      const snare = score.style === "galop" ? off : k % 4 === 2;
      if (kick) drums.push([at, "kick"]);
      if (snare) drums.push([at, "snare"]);
    }
  });
  // The closing hit, on the home chord (the first bar's), the lead on its root
  const [root, tones] = chordOf(barChords[0][0]);
  bass.push([end, 1.5, root]);
  chords.push([end, 1.5, tones]);
  drums.push([end, "kick"]);
  const near = (tune.at(-1)?.pitch ?? 72) + octave;
  lead.push([end, 1.5, near - ((((near - root) % 12) + 18) % 12) + 6]);

  return {
    id: score.id,
    title: score.title,
    composer: score.composer,
    meter,
    tempo,
    length,
    music: { lead, bass, chords, drums },
    chart: score.chart ?? autoChart(tune, tempo, meter, end, score.minGap),
  };
}

const UPPER_STEP: Record<number, number> = {
  0: 2,
  2: 2,
  4: 1,
  5: 2,
  7: 2,
  9: 2,
  11: 1,
};
const SHARP_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
const nameOf = (pitch: number) =>
  `${SHARP_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

/**
 * A sixteenth-note variation (모차르트 변주처럼): each note of `beatUnits`
 * becomes note · the step above (in C major) · note · the half step below,
 * and a longer note keeps its tail.
 */
export function turnVariation(text: string, beatUnits: number): string {
  const q = beatUnits / 4;
  return parseNotes(text)
    .map(({ pitch, units }) => {
      if (pitch === null || units < beatUnits)
        return `${pitch === null ? "-" : nameOf(pitch)}:${units}`;
      const up = nameOf(pitch + (UPPER_STEP[pitch % 12] ?? 1));
      const down = nameOf(pitch - 1);
      const me = nameOf(pitch);
      const turn = `${me}:${q} ${up}:${q} ${me}:${q} ${down}:${q}`;
      return units > beatUnits ? `${turn} ${me}:${units - beatUnits}` : turn;
    })
    .join(" ");
}

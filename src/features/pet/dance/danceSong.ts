// 댄스 스텝 (I-078) 곡 형식: 박자표(빠르기가 바뀌어도 됨), 음 데이터(앱이 Web Audio로 연주),
// 화살표 악보. 시간은 모두 박(beat) 단위로 쓰고, 초는 박자표로 바꿈.

/** The four arrows ◀ ▶ ▲ ▼, left to right, the same order and colours as the device's pads. */
export type Lane = 0 | 1 | 2 | 3;

/** From `beat` on, this many beats a minute (until the next change). */
export type TempoChange = { beat: number; bpm: number };

/** An arrow: its beat and lane; a hold lasts `hold` beats. */
export type ChartNote = { beat: number; lane: Lane; hold?: number };

/** A note: start beat, length in beats, MIDI pitch. */
export type MusicNote = readonly [beat: number, beats: number, pitch: number];
/** Chord tones struck together. */
export type MusicChord = readonly [
  beat: number,
  beats: number,
  pitches: readonly number[],
];
export type DrumKind = "kick" | "snare" | "hat";
export type DrumHit = readonly [beat: number, kind: DrumKind];
export type Music = {
  /** Square lead, 25% pulse. */
  lead: readonly MusicNote[];
  /** Triangle bass. */
  bass: readonly MusicNote[];
  /** Short off-beat stabs, 50% pulse. */
  chords: readonly MusicChord[];
  drums: readonly DrumHit[];
};

export type DanceSong = {
  id: string;
  title: string;
  composer?: string;
  /** Beats a bar. */
  meter: number;
  tempo: readonly TempoChange[];
  /** Where the song ends, in beats. */
  length: number;
  music: Music;
  chart: readonly ChartNote[];
};

/** Seconds at a beat, by the tempo map (changes sorted by beat, the first at 0). */
export function beatTime(tempo: readonly TempoChange[], beat: number) {
  let time = 0;
  for (let i = 0; i < tempo.length; i++) {
    const { beat: from, bpm } = tempo[i];
    const to = tempo[i + 1]?.beat ?? Infinity;
    if (beat <= from) break;
    time += ((Math.min(beat, to) - from) * 60) / bpm;
  }
  return time;
}

/** The beat at a time (seconds), the other way round from beatTime. */
export function timeBeat(tempo: readonly TempoChange[], time: number) {
  let at = 0;
  for (let i = 0; i < tempo.length; i++) {
    const { beat: from, bpm } = tempo[i];
    const to = tempo[i + 1]?.beat;
    const span = to === undefined ? Infinity : ((to - from) * 60) / bpm;
    if (time - at <= span) return from + ((time - at) * bpm) / 60;
    at += span;
  }
  return 0;
}

/** An arrow with its times in seconds. */
export type TimedNote = ChartNote & { time: number; end: number | null };

/** The chart in time order, with seconds worked out. */
export function timedChart(song: DanceSong): TimedNote[] {
  return [...song.chart]
    .sort((a, b) => a.beat - b.beat || a.lane - b.lane)
    .map((note) => ({
      ...note,
      time: beatTime(song.tempo, note.beat),
      end: note.hold ? beatTime(song.tempo, note.beat + note.hold) : null,
    }));
}

// 댄스 스텝 (I-078) 곡: 저작권이 끝난(퍼블릭 도메인) 클래식 10곡을 8비트로 직접 편곡.
// 원곡의 이름난 선율을 반복·변주해 곡마다 35~45초. 한 판마다 무작위(최근 3판에 나온 곡 빼고).
// 악보 글 형식은 danceScore.ts. 멜로디 단위(unit)는 박 단위: 0.25 = 16분음표, 0.5 = 8분음표.

import { buildSong, turnVariation, type Score } from "./danceScore";
import type { ChartNote, DanceSong, Lane } from "./danceSong";

const TWINKLE_A =
  "C5:4 C5:4 G5:4 G5:4 A5:4 A5:4 G5:8 F5:4 F5:4 E5:4 E5:4 D5:4 D5:4 C5:8";
const TWINKLE_B = "G5:4 G5:4 F5:4 F5:4 E5:4 E5:4 D5:8";
const TURCA =
  "C5:2 -:2 D5:1 C5:1 B4:1 C5:1 E5:2 -:2 F5:1 E5:1 D#5:1 E5:1 B5:1 A5:1 G#5:1 A5:1 B5:1 A5:1 G#5:1 A5:1 C6:4 A5:2 C6:2 B5:2 G#5:2 E5:2 G#5:2";
const SPRING =
  "G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1 G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1 G#5:2 A5:2 B5:2 A5:2 G#5:2 F#5:2 D#5:2 B4:2 E5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6 B5:1 A5:1 G#5:2 A5:2 B5:2 A5:2 G#5:2 F#5:2";
const DANUBE_HEAD = "D4:1 D4:1 F#4:1 A4:3 -:1 A5:1 A5:1 -:1";
const DANUBE_TURN = "C#4:1 C#4:1 E4:1 B4:3 -:1 B5:1 B5:1 -:1";

const SCORES: Score[] = [
  {
    id: "cancan",
    title: "캉캉",
    composer: "오펜바흐",
    bpm: 140,
    meter: 2,
    unit: 0.25,
    style: "galop",
    sections: {
      A: {
        notes:
          "C5:4 D5:1 F5:1 E5:1 D5:1 G5:2 G5:2 G5:1 A5:1 E5:1 F5:1 D5:2 D5:2 D5:1 F5:1 E5:1 D5:1 C5:1 C6:1 B5:1 A5:1 G5:1 F5:1 E5:1 D5:1",
        chords: "C G G C",
      },
      B: {
        notes:
          "C5:4 D5:1 F5:1 E5:1 D5:1 G5:2 G5:2 G5:1 A5:1 E5:1 F5:1 D5:2 D5:2 D5:1 F5:1 E5:1 D5:1 C5:1 G5:1 E5:1 D5:1 C5:4",
        chords: "C G G C",
      },
    },
    form: "A B A B A B A B A B",
  },
  {
    id: "turca",
    title: "터키 행진곡",
    composer: "모차르트",
    bpm: 120,
    meter: 2,
    unit: 0.25,
    style: "march",
    // The pickup (B A G# A) ends each phrase, so the next one starts on the bar line.
    sections: {
      in: { notes: "-:4 B4:1 A4:1 G#4:1 A4:1", chords: "Am" },
      A: {
        notes: `${TURCA} A5:4 B4:1 A4:1 G#4:1 A4:1`,
        chords: "Am Am E Am E Am",
      },
      end: { notes: `${TURCA} A5:4 -:4`, chords: "Am Am E Am E Am" },
    },
    form: "in A A A A A end",
  },
  {
    id: "mountainKing",
    title: "산왕의 궁전에서",
    composer: "그리그",
    bpm: 115,
    bpmEnd: 200,
    meter: 4,
    unit: 0.5,
    style: "march",
    leadOctave: 1,
    bassMelody: true,
    sections: {
      A: {
        notes:
          "B3:1 C#4:1 D4:1 E4:1 F#4:1 D4:1 F#4:2 E#4:1 C#4:1 E#4:2 E4:1 C4:1 E4:2 B3:1 C#4:1 D4:1 E4:1 F#4:1 D4:1 F#4:1 B4:1 A4:1 F#4:1 D4:1 F#4:1 A4:4",
        chords: "Bm C#|C Bm D",
      },
      B: {
        notes:
          "F#4:1 G#4:1 A#4:1 B4:1 C#5:1 A#4:1 C#5:2 D5:1 A#4:1 D5:2 C#5:1 A#4:1 C#5:2 F#4:1 G#4:1 A#4:1 B4:1 C#5:1 A#4:1 C#5:2 D5:1 A#4:1 D5:2 C#5:4",
        chords: "F# A#|F#",
      },
    },
    form: "A B A B A B",
  },
  {
    id: "williamTell",
    title: "윌리엄 텔 서곡",
    composer: "로시니",
    bpm: 150,
    meter: 2,
    unit: 0.25,
    style: "galop",
    leadOctave: 1,
    sections: {
      A: {
        notes:
          "G4:1 G4:1 G4:2 G4:1 G4:1 G4:2 G4:1 G4:1 C5:2 D5:2 E5:2 G4:1 G4:1 G4:2 G4:1 G4:1 G4:2 C5:2 E5:2 D5:2 B4:1 G4:1",
        chords: "C C C C|G",
      },
      B: {
        notes:
          "G4:1 G4:1 G4:2 G4:1 G4:1 G4:2 G4:1 G4:1 C5:2 D5:2 E5:2 C5:1 E5:1 G5:2 G5:2 F5:1 E5:1 D5:2 G4:2 C5:4",
        chords: "C C C G|C",
      },
    },
    form: "A B A B A B A B A B",
  },
  {
    id: "odeToJoy",
    title: "환희의 송가",
    composer: "베토벤",
    bpm: 150,
    meter: 4,
    unit: 0.5,
    style: "pop",
    sections: {
      A: {
        notes:
          "E5:2 E5:2 F5:2 G5:2 G5:2 F5:2 E5:2 D5:2 C5:2 C5:2 D5:2 E5:2 E5:3 D5:1 D5:4",
        chords: "C|G7 G7|C C|G C|G",
      },
      A2: {
        notes:
          "E5:2 E5:2 F5:2 G5:2 G5:2 F5:2 E5:2 D5:2 C5:2 C5:2 D5:2 E5:2 D5:3 C5:1 C5:4",
        chords: "C|G7 G7|C C|G G|C",
      },
      B: {
        notes:
          "D5:2 D5:2 E5:2 C5:2 D5:2 E5:1 F5:1 E5:2 C5:2 D5:2 E5:1 F5:1 E5:2 D5:2 C5:2 D5:2 G4:4",
        chords: "G|C G|C G|C C|G",
      },
    },
    form: "A A2 B A2 B A2",
  },
  {
    id: "twinkle",
    title: "반짝반짝 작은 별 변주곡",
    composer: "모차르트",
    bpm: 144,
    meter: 2,
    unit: 0.25,
    style: "pop",
    sections: {
      A: { notes: TWINKLE_A, chords: "C C F C F C G C" },
      B: { notes: TWINKLE_B, chords: "C F C G" },
      VA: { notes: turnVariation(TWINKLE_A, 4), chords: "C C F C F C G C" },
      VB: { notes: turnVariation(TWINKLE_B, 4), chords: "C F C G" },
    },
    form: "A B B A VA VB VB VA",
  },
  {
    id: "fate",
    title: "운명",
    composer: "베토벤",
    bpm: 184,
    meter: 2,
    unit: 0.5,
    style: "galop",
    leadOctave: 1,
    // 빠빠빠 밤: the three quick notes are eighths, a little closer than usual.
    minGap: 0.16,
    sections: {
      A: {
        notes: "-:1 G4:1 G4:1 G4:1 Eb4:7 -:1 -:1 F4:1 F4:1 F4:1 D4:8 -:4",
        chords: "Cm Cm Cm G7 G7 G7 G7",
      },
      B: {
        notes:
          "-:1 G4:1 G4:1 G4:1 Eb4:1 Ab4:1 Ab4:1 Ab4:1 G4:1 Eb5:1 Eb5:1 Eb5:1 C5:4",
        chords: "Cm Ab Cm Cm",
      },
      C: {
        notes:
          "-:1 G5:1 G5:1 F5:1 Eb5:4 -:1 F5:1 F5:1 Eb5:1 D5:4 -:1 Eb5:1 Eb5:1 D5:1 C5:4 G5:8",
        chords: "G7 Cm G7 G7 Cm Cm G7 G7",
      },
    },
    form: "A B C A B C A B C",
  },
  {
    id: "blueDanube",
    title: "아름답고 푸른 도나우",
    composer: "요한 슈트라우스 2세",
    bpm: 180,
    meter: 3,
    unit: 1,
    style: "waltz",
    leadOctave: 1,
    sections: {
      A: { notes: `${DANUBE_HEAD} F#5:1 F#5:1`, chords: "D D D D" },
      B: { notes: `${DANUBE_HEAD} G5:1 G5:1`, chords: "D D A7 A7" },
      C: { notes: `${DANUBE_TURN} G5:1 G5:1`, chords: "A7 A9 A9 A7" },
      D: { notes: `${DANUBE_TURN} A5:1 A5:1`, chords: "A7 A9 A9 A7" },
    },
    form: "A B C D A B C D A B",
  },
  {
    id: "canon",
    title: "캐논",
    composer: "파헬벨",
    bpm: 150,
    meter: 2,
    unit: 0.5,
    style: "pop",
    leadOctave: 1,
    sections: {
      A: {
        notes:
          "F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2",
        // One chord a note, as the canon's bass goes.
        chords: "D|A Bm|F#m G|D G|A",
      },
      B: {
        notes:
          "D4:1 F#4:1 A4:1 G4:1 F#4:1 D4:1 F#4:1 E4:1 D4:1 B3:1 D4:1 A4:1 G4:1 B4:1 A4:1 G4:1 G4:1 B4:1 D5:1 B4:1 F#4:1 A4:1 D5:1 A4:1 G4:1 B4:1 D5:1 G5:1 E5:1 C#5:1 A4:1 C#5:1",
        // Chords that fit this eighth-note line (it leaves the canon's eight).
        chords: "D D Bm G G D G A",
      },
    },
    form: "A B A B A B",
  },
  {
    id: "spring",
    title: "사계 중 봄",
    composer: "비발디",
    bpm: 112,
    meter: 2,
    unit: 0.25,
    style: "pop",
    // The pickup (E) ends each phrase, so the next one starts on the bar line.
    sections: {
      in: { notes: "-:6 E5:2", chords: "E" },
      A: { notes: `${SPRING} E5:2 E5:2`, chords: "E B E B E E|B E B E E" },
      end: { notes: `${SPRING} E5:4`, chords: "E B E B E E|B E B E E" },
    },
    form: "in A A end",
  },
];

// 박자 연습 (테스트 페이지용): 110 BPM, 모든 화살표 종류를 쉬운 빠르기로. 화살표는 손으로 놓음.
// 한 박씩 네 줄 돌기 → 엇박 → 두 개 동시 → 길게 → 8분음표.
const lanes = (text: string) => [...text].map((c) => Number(c) as Lane);
const PRACTICE_CHART: ChartNote[] = [
  ...lanes("0123012301230123").map((lane, i) => ({ beat: 8 + i, lane })),
  ...lanes("01010202").map((lane, i) => ({ beat: 24.5 + i, lane })),
  { beat: 32, lane: 0 },
  { beat: 32, lane: 1 },
  { beat: 34, lane: 2 },
  { beat: 36, lane: 2 },
  { beat: 36, lane: 3 },
  { beat: 38, lane: 3 },
  { beat: 40, lane: 2, hold: 1.5 },
  { beat: 42, lane: 0, hold: 1.5 },
  { beat: 44, lane: 1, hold: 1.5 },
  { beat: 46, lane: 3, hold: 1.5 },
  ...lanes("0101232301012323").map((lane, i) => ({ beat: 48 + i / 2, lane })),
  { beat: 56, lane: 2 },
  { beat: 56, lane: 3 },
];

export const PRACTICE: DanceSong = buildSong({
  id: "practice",
  title: "박자 연습",
  composer: "연습곡",
  bpm: 110,
  meter: 4,
  unit: 0.5,
  style: "pop",
  sections: {
    rest: { notes: "-:8", chords: "C" },
    beats: {
      notes:
        "C5:2 E5:2 G5:2 E5:2 A4:2 C5:2 E5:2 C5:2 F4:2 A4:2 C5:2 A4:2 G4:2 B4:2 D5:2 B4:2",
      chords: "C Am F G",
    },
    offbeats: {
      notes:
        "G5:2 A5:2 G5:2 E5:2 F5:2 E5:2 D5:2 C5:2 D5:2 E5:2 F5:2 G5:2 G5:2 F5:2 E5:2 D5:2",
      chords: "C Am F G",
    },
    long: { notes: "E5:4 G5:4 A5:4 F5:4", chords: "C Am" },
    eighths: {
      notes:
        "C5:1 D5:1 E5:1 F5:1 G5:1 F5:1 E5:1 D5:1 C5:1 B4:1 C5:1 D5:1 E5:1 D5:1 C5:1 B4:1",
      chords: "F G",
    },
    last: { notes: "C5:8", chords: "C" },
  },
  form: "rest beats offbeats long eighths last",
  chart: PRACTICE_CHART,
});

/** The ten songs' ids, in order (their names are in the messages: pet.dance.songs). */
export const CLASSIC_IDS = [
  "cancan",
  "turca",
  "mountainKing",
  "williamTell",
  "odeToJoy",
  "twinkle",
  "fate",
  "blueDanube",
  "canon",
  "spring",
] as const;
export type ClassicId = (typeof CLASSIC_IDS)[number];

/** The ten songs of the game. */
export const CLASSICS: readonly DanceSong[] = SCORES.map(buildSong);

/** What the test page can play: the practice song, then the ten. */
export const DANCE_SONGS: readonly DanceSong[] = [PRACTICE, ...CLASSICS];

/** How many recent songs are left out of the next pick. */
export const RECENT_SONGS = 3;

/** A song at random, not one of the last few played (ids, oldest first). */
export function pickSong(
  recent: readonly string[],
  random: () => number = Math.random,
): DanceSong {
  const skip = new Set(recent.slice(-RECENT_SONGS));
  const pool = CLASSICS.filter((song) => !skip.has(song.id));
  const from = pool.length ? pool : CLASSICS;
  return from[Math.floor(random() * from.length) % from.length];
}

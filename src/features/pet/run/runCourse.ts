// 장애물 달리기 코스 (I-077): 짧은 조각을 무작위로 이어 붙여 판마다 새 코스를 만듦.
// 시드가 같으면 같은 코스. 멀리 갈수록 어려운 조각이 자주 나오되, 억울하지 않게
// 어려운 조각 뒤엔 쉬운 조각이 오고 장애물 사이는 그때 속도로 넘을 만큼 벌어짐.
import {
  artSize,
  OBSTACLE_ART,
  type ObstacleKind,
  type TreatKind,
} from "./runArt";

/** Same seed, same numbers in [0, 1): mulberry32. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Level = 1 | 2 | 3;

/** Something on the path, in world units from the start line. */
export type Thing = {
  id: number;
  kind: ObstacleKind | TreatKind;
  x: number;
  /** Treats float this high above the path; obstacles sit on it. */
  lift: number;
  /** A treat eaten, or an obstacle already bumped into. */
  done: boolean;
};

/** An obstacle (not a treat). */
export const isObstacle = (
  thing: Thing,
): thing is Thing & { kind: ObstacleKind } => thing.kind in OBSTACLE_ART;

export type Chunk = {
  id: string;
  level: Level;
  length: number;
  obstacles: readonly { kind: ObstacleKind; at: number }[];
  /** Rows of biscuits along the path. */
  lines?: readonly { at: number; count: number }[];
  snack?: number;
};

// 쉬움: 장애물 하나 또는 쉬는 구간
const EASY: readonly Chunk[] = [
  {
    id: "rest",
    level: 1,
    length: 300,
    obstacles: [],
    lines: [{ at: 40, count: 6 }],
  },
  { id: "rock", level: 1, length: 320, obstacles: [{ kind: "rock", at: 140 }] },
  { id: "bush", level: 1, length: 320, obstacles: [{ kind: "bush", at: 140 }] },
  {
    id: "puddle",
    level: 1,
    length: 340,
    obstacles: [{ kind: "puddle", at: 140 }],
  },
];
// 보통: 둘 연속이거나 2단 점프가 필요한 벤치
const NORMAL: readonly Chunk[] = [
  {
    id: "rocks",
    level: 2,
    length: 560,
    obstacles: [
      { kind: "rock", at: 120 },
      { kind: "rock", at: 380 },
    ],
  },
  {
    id: "bench",
    level: 2,
    length: 440,
    obstacles: [{ kind: "bench", at: 160 }],
  },
  {
    id: "puddleBush",
    level: 2,
    length: 560,
    obstacles: [
      { kind: "puddle", at: 120 },
      { kind: "bush", at: 400 },
    ],
  },
  {
    id: "bushRock",
    level: 2,
    length: 500,
    obstacles: [
      { kind: "bush", at: 120 },
      { kind: "rock", at: 330 },
    ],
  },
];
// 어려움: 바짝 붙은 장애물, 벤치 다음 바로 돌
const HARD: readonly Chunk[] = [
  {
    id: "rockClose",
    level: 3,
    length: 460,
    obstacles: [
      { kind: "rock", at: 120 },
      { kind: "rock", at: 290 },
    ],
  },
  {
    id: "benchRock",
    level: 3,
    length: 620,
    obstacles: [
      { kind: "bench", at: 120 },
      { kind: "rock", at: 460 },
    ],
  },
  {
    id: "triple",
    level: 3,
    length: 700,
    obstacles: [
      { kind: "bush", at: 100 },
      { kind: "rock", at: 300 },
      { kind: "puddle", at: 520 },
    ],
  },
  {
    id: "puddles",
    level: 3,
    length: 480,
    obstacles: [
      { kind: "puddle", at: 100 },
      { kind: "puddle", at: 300 },
    ],
  },
];
/** Every few pieces a snack comes along on an easy stretch. */
const SNACK: Chunk = {
  id: "snack",
  level: 1,
  length: 300,
  obstacles: [],
  lines: [{ at: 30, count: 3 }],
  snack: 140,
};
export const CHUNKS = [...EASY, ...NORMAL, ...HARD, SNACK] as const;

/** The first stretch is a warm-up: single, low obstacles only. */
export const WARM_UP = 900;
const WARM_UP_CHUNKS = EASY.filter((chunk) => chunk.id !== "puddle");
export const SNACK_EVERY = 4;
const KIBBLE_STEP = 26;
const LINE_LIFT = 12;
const ARC = { count: 5, lift: 20, height: 50, benchHeight: 92 };

/** How often each level comes up this far along (world units). */
export function levelChances(distance: number): Record<Level, number> {
  const clamp = (value: number, max: number) =>
    Math.min(max, Math.max(0, value));
  const normal = clamp((distance - 1200) / 5000, 0.5);
  const hard = clamp((distance - 5000) / 9000, 0.35);
  return { 1: 1 - normal - hard, 2: normal, 3: hard };
}

/**
 * Room between one obstacle's end and the next one's start at this speed:
 * enough to land and take off again.
 */
export const minGap = (speed: number) => speed * 0.5 + 30;

export type Course = {
  random: () => number;
  /** Where the next piece starts. */
  end: number;
  /** Where the last obstacle ends. */
  clearFrom: number;
  lastLevel: Level;
  sinceSnack: number;
  nextId: number;
  /** Piece ids in order, for tests. */
  laid: string[];
  /** Where each piece lies, for the test page. */
  spans: { id: string; level: Level; from: number; to: number }[];
};

export function createCourse(seed: number, start = 0): Course {
  return {
    random: seededRandom(seed),
    end: start,
    clearFrom: -Infinity,
    lastLevel: 1,
    sinceSnack: 0,
    nextId: 0,
    laid: [],
    spans: [],
  };
}

const pick = <T>(list: readonly T[], random: () => number) =>
  list[Math.floor(random() * list.length)];

function nextChunk(course: Course): Chunk {
  const { random } = course;
  if (course.sinceSnack >= SNACK_EVERY) return SNACK;
  if (course.end < WARM_UP) return pick(WARM_UP_CHUNKS, random);
  // After a hard piece, always an easy one.
  if (course.lastLevel === 3) return pick(EASY, random);
  const chances = levelChances(course.end);
  const roll = random();
  const level: Level =
    roll < chances[3] ? 3 : roll < chances[3] + chances[2] ? 2 : 1;
  return pick(level === 3 ? HARD : level === 2 ? NORMAL : EASY, random);
}

/** Lay pieces until the course reaches `until`, spaced for `speed`. */
export function extendCourse(
  course: Course,
  things: Thing[],
  until: number,
  speed: number,
) {
  while (course.end < until) {
    const chunk = nextChunk(course);
    course.laid.push(chunk.id);
    course.sinceSnack = chunk === SNACK ? 0 : course.sinceSnack + 1;
    course.lastLevel = chunk.level;
    const add = (kind: Thing["kind"], x: number, lift: number) =>
      things.push({ id: course.nextId++, kind, x, lift, done: false });
    // Push obstacles apart where they would come too close at this speed.
    let shift = 0;
    for (const { kind, at } of chunk.obstacles) {
      const { width } = artSize(OBSTACLE_ART[kind]);
      const x = course.end + at + shift;
      const room = x - course.clearFrom - minGap(speed);
      if (room < 0) shift -= room;
      const placed = course.end + at + shift;
      add(kind, placed, 0);
      // Biscuits arc over it, showing the way.
      const height = kind === "bench" ? ARC.benchHeight : ARC.height;
      const middle = placed + width / 2;
      for (let i = 0; i < ARC.count; i++) {
        const offset = (i - (ARC.count - 1) / 2) * KIBBLE_STEP;
        const lift =
          ARC.lift + height * Math.sin((Math.PI * (i + 0.5)) / ARC.count);
        add("kibble", middle + offset - 12, Math.round(lift));
      }
      course.clearFrom = placed + width;
    }
    for (const { at, count } of chunk.lines ?? [])
      for (let i = 0; i < count; i++)
        add("kibble", course.end + at + i * KIBBLE_STEP, LINE_LIFT);
    if (chunk.snack !== undefined)
      add("snack", course.end + chunk.snack, LINE_LIFT);
    course.spans.push({
      id: chunk.id,
      level: chunk.level,
      from: course.end,
      to: course.end + chunk.length + shift,
    });
    course.end += chunk.length + shift;
  }
}

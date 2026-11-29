// 장애물 달리기 코스 (I-077, 단계 I-080): 단계마다 그 단계의 짧은 조각을 무작위로 이어
// 붙임. 시드가 같으면 같은 코스. 단계 안에서 갈수록 어려운 조각이 자주 나오되, 억울하지
// 않게 어려운 조각 뒤엔 쉬운 조각이 오고 장애물 사이는 그 단계 속도로 넘을 만큼 벌어짐.
// 먹이·토마토 타이머·발자국 도장은 단계의 정해진 자리에, 끝엔 밥그릇과 문(마지막은 골인).
import {
  artSize,
  OBSTACLE_ART,
  OVERHEAD,
  SURFACES,
  type ObstacleKind,
  type TreatKind,
} from "./runArt";
import {
  levelChances,
  STAGES,
  type Chunk,
  type Level,
  type Stage,
  type StageId,
} from "./runStages";

/** On ice Kkami runs this much faster; speed eases in and out at `ease` per second. */
export const ICE = { boost: 1.35, ease: 4 };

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

/** Something on the path, in world units from the start line. */
export type Thing = {
  id: number;
  kind: ObstacleKind | TreatKind;
  x: number;
  /** Treats float this high above the path; obstacles sit on it (or hang over it). */
  lift: number;
  /** A treat eaten, or an obstacle already bumped into. */
  done: boolean;
  /** Steam that never stops (the test page measures it at its worst). */
  steady?: boolean;
};

/** An obstacle (not a treat). */
export const isObstacle = (
  thing: Thing,
): thing is Thing & { kind: ObstacleKind } => thing.kind in OBSTACLE_ART;

const KIBBLE_STEP = 26;
const LINE_LIFT = 12;
const ARC = {
  count: 5,
  lift: 20,
  height: 50,
  // Over the ones that take a second jump.
  high: [
    "bench",
    "sign",
    "logs",
    "boards",
    "tent",
    "crates",
    "snowman",
  ] as readonly ObstacleKind[],
  highHeight: 92,
};
/** A paw stamp hangs this high: only a second jump reaches it. */
export const STAMP_LIFT = 140;
/** The tomato timer and the scarf float at head height: running or jumping both get them. */
const HEAD_LIFT = 40;
/** The risky food hangs this high over its obstacle: a second jump over it gets it. */
const RISKY_LIFT = 104;

// 단계 끝: 밥그릇 다음 문(다음 단계 시작), 마지막 단계는 골인.
const GATE = { length: 700, bowl: 220, gate: 520 };
const GOAL = { length: 600, goal: 380 };

/**
 * Room between one obstacle's end and the next one's start at this speed:
 * enough to land and take off again.
 */
export const minGap = (speed: number) => speed * 0.5 + 30;

/** Things that come at Kkami once he is `wake` ahead of them, this fast (px/s). */
export const MOVERS: Partial<
  Record<ObstacleKind, { wake: number; speed: number }>
> = {
  bird: { wake: 400, speed: 70 },
  gull: { wake: 420, speed: 90 },
  ball: { wake: 460, speed: 110 },
  squirrel: { wake: 440, speed: 100 },
  pigeon: { wake: 400, speed: 80 },
  tin: { wake: 460, speed: 120 },
  snowball: { wake: 460, speed: 120 },
};
/** How far a mover comes toward Kkami before they meet, at this speed. */
export function moverShift(kind: ObstacleKind, speed: number) {
  const mover = MOVERS[kind];
  return mover ? (mover.speed * mover.wake) / (speed + mover.speed) : 0;
}

/**
 * Room around an overhead obstacle: Kkami must be back on the ground before
 * he passes under it (a whole jump's length more), and must not take off for
 * the next one while still under it.
 */
export const overheadGap = (speed: number) => minGap(speed) + speed * 0.65;

type Made = {
  food: number;
  risky: number;
  tomato: number;
  scarf: number;
  stamp: number;
};
const NONE_MADE: Made = { food: 0, risky: 0, tomato: 0, scarf: 0, stamp: 0 };

export type Course = {
  random: () => number;
  /** Where the next piece starts. */
  end: number;
  /** Where the last obstacle ends, and whether it hung overhead. */
  clearFrom: number;
  lastOverhead: boolean;
  /** The last one was ice: Kkami comes off it faster. */
  lastIce: boolean;
  lastLevel: Level;
  nextId: number;
  /** The stage being laid (index into STAGES) and its specials laid so far. */
  stage: number;
  made: Made;
  /** Each stage laid so far: from its start to its gate (or goal), once laid. */
  stages: { id: StageId; from: number; to: number | null }[];
  goal: number | null;
  /** Piece ids in order, for tests. */
  laid: string[];
  /** Where each piece lies, for the test page. */
  spans: { id: string; level: Level; from: number; to: number }[];
};

export function createCourse(seed: number, start = 0, first = 0): Course {
  return {
    random: seededRandom(seed),
    end: start,
    clearFrom: -Infinity,
    lastOverhead: false,
    lastIce: false,
    lastLevel: 1,
    nextId: 0,
    stage: first,
    made: { ...NONE_MADE },
    stages: [{ id: STAGES[first].id, from: 0, to: null }],
    goal: null,
    laid: [],
    spans: [],
  };
}

const pick = <T>(list: readonly T[], random: () => number) =>
  list[Math.floor(random() * list.length)];

/** The pieces that come at set spots along a stage. */
function special(stage: Stage, course: Course, along: number): Chunk | null {
  const { made } = course;
  if (made.food < stage.foodAt.length && along >= stage.foodAt[made.food]) {
    made.food++;
    return {
      id: "food",
      level: 1,
      length: 360,
      obstacles: [],
      lines: [{ at: 30, count: 4 }],
      treats: [{ kind: stage.food, at: 160, lift: LINE_LIFT }],
    };
  }
  if (
    made.risky < stage.riskyFoodAt.length &&
    along >= stage.riskyFoodAt[made.risky]
  ) {
    made.risky++;
    const { width } = artSize(OBSTACLE_ART[stage.riskyOver]);
    return {
      id: "risky",
      level: 2,
      length: 480,
      obstacles: [{ kind: stage.riskyOver, at: 160 }],
      treats: [
        { kind: stage.food, at: 160 + width / 2 - 18, lift: RISKY_LIFT },
      ],
    };
  }
  for (const kind of ["tomato", "scarf"] as const) {
    const spots = kind === "tomato" ? stage.tomatoAt : stage.scarfAt;
    if (made[kind] < spots.length && along >= spots[made[kind]]) {
      made[kind]++;
      return {
        id: kind,
        level: 1,
        length: 340,
        obstacles: [],
        treats: [{ kind, at: 160, lift: HEAD_LIFT }],
      };
    }
  }
  if (made.stamp < stage.stampAt.length && along >= stage.stampAt[made.stamp]) {
    made.stamp++;
    const { width } = artSize(OBSTACLE_ART[stage.stampOver]);
    return {
      id: "stamp",
      level: 1,
      length: 420,
      obstacles: [{ kind: stage.stampOver, at: 160 }],
      treats: [{ kind: "stamp", at: 160 + width / 2 - 15, lift: STAMP_LIFT }],
    };
  }
  return null;
}

function nextChunk(course: Course): Chunk {
  const { random } = course;
  const stage = STAGES[course.stage];
  const from = course.stages[course.stages.length - 1].from;
  const along = (course.end - from) / stage.length;
  const extra = special(stage, course, along);
  if (extra) return extra;
  if (course.end - from < stage.warmUp)
    return pick(stage.gentle ?? stage.easy, random);
  // After a hard piece, always an easy one.
  if (course.lastLevel === 3) return pick(stage.easy, random);
  const chances = levelChances(stage, along);
  const roll = random();
  const level: Level =
    roll < chances[3] ? 3 : roll < chances[3] + chances[2] ? 2 : 1;
  return pick(
    level === 3 ? stage.hard : level === 2 ? stage.normal : stage.easy,
    random,
  );
}

/** The laying speed for a stage: a number, or worked out per stage. */
export type LayingSpeed = number | ((stage: Stage) => number);

/** Lay pieces until the course reaches `until`, spaced for the stage's speed. */
export function extendCourse(
  course: Course,
  things: Thing[],
  until: number,
  speedFor: LayingSpeed,
) {
  const add = (kind: Thing["kind"], x: number, lift: number) =>
    things.push({ id: course.nextId++, kind, x, lift, done: false });
  while (course.end < until && course.goal === null) {
    const stage = STAGES[course.stage];
    const speed = typeof speedFor === "number" ? speedFor : speedFor(stage);
    const current = course.stages[course.stages.length - 1];
    // The stage ends with Kkami's bowl and the gate (or the goal).
    if (course.end - current.from >= stage.length) {
      const last = course.stage === STAGES.length - 1;
      const piece = last ? GOAL : GATE;
      for (let i = 0; i < 5; i++)
        add("kibble", course.end + 40 + i * KIBBLE_STEP, LINE_LIFT);
      course.laid.push(last ? "goal" : "gate");
      course.spans.push({
        id: last ? "goal" : "gate",
        level: 1,
        from: course.end,
        to: course.end + piece.length,
      });
      if (last) {
        course.goal = course.end + GOAL.goal;
        current.to = course.goal;
      } else {
        add("bowl", course.end + GATE.bowl, 0);
        const gate = course.end + GATE.gate;
        current.to = gate;
        course.stage++;
        course.made = { ...NONE_MADE };
        course.stages.push({
          id: STAGES[course.stage].id,
          from: gate,
          to: null,
        });
      }
      course.end += piece.length;
      course.lastLevel = 1;
      continue;
    }
    const chunk = nextChunk(course);
    course.laid.push(chunk.id);
    course.lastLevel = chunk.level;
    // Push obstacles apart where they would come too close at this speed.
    let shift = 0;
    for (const { kind, at } of chunk.obstacles) {
      const { width } = artSize(OBSTACLE_ART[kind]);
      const lift = OVERHEAD[kind] ?? 0;
      const overhead = lift > 0;
      // Off the ice he comes in faster: room for that speed.
      const fast = course.lastIce ? speed * ICE.boost : speed;
      const gap =
        (overhead || course.lastOverhead ? overheadGap(fast) : minGap(fast)) +
        moverShift(kind, fast);
      const x = course.end + at + shift;
      const room = x - course.clearFrom - gap;
      if (room < 0) shift -= room;
      const placed = course.end + at + shift;
      add(kind, placed, lift);
      // Biscuits show the way: an arc over it, or a line under it (keep running).
      // Over a mover they would only float in the wrong place: none there.
      const under = overhead || SURFACES.includes(kind);
      if (!MOVERS[kind] || under) {
        const middle = placed + width / 2;
        const height = ARC.high.includes(kind) ? ARC.highHeight : ARC.height;
        for (let i = 0; i < ARC.count; i++) {
          const offset = (i - (ARC.count - 1) / 2) * KIBBLE_STEP;
          const arc =
            ARC.lift + height * Math.sin((Math.PI * (i + 0.5)) / ARC.count);
          add(
            "kibble",
            middle + offset - 12,
            under ? LINE_LIFT : Math.round(arc),
          );
        }
      }
      course.clearFrom = placed + width;
      course.lastOverhead = overhead;
      course.lastIce = SURFACES.includes(kind);
    }
    for (const { at, count } of chunk.lines ?? [])
      for (let i = 0; i < count; i++)
        add("kibble", course.end + at + i * KIBBLE_STEP, LINE_LIFT);
    for (const { kind, at, lift } of chunk.treats ?? [])
      add(kind, course.end + at + shift, lift);
    course.spans.push({
      id: chunk.id,
      level: chunk.level,
      from: course.end,
      to: course.end + chunk.length + shift,
    });
    course.end += chunk.length + shift;
  }
}

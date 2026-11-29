// 장애물 달리기 한 판 (I-077, 단계 I-080). 화면 없이 계산만: 까미의 점프·착지, 코스와
// 부딪힘, 힘(뼈다귀 게이지)과 점수, 단계 넘어가기와 골인, 아이템. 고정 간격으로 나눠
// 계산해 프레임이 들쭉날쭉해도 결과가 같음.
import {
  artSize,
  CELL,
  dotRuns,
  kkamiArt,
  KKAMI_RUN,
  KKAMI_POSES,
  KKAMI_SIZE,
  OBSTACLE_ART,
  OBSTACLE_KINDS,
  PUDDLE_SINK,
  STREAM_SPAN,
  STREAMS,
  SURFACES,
  TREAT_ART,
  type Box,
  type KkamiPose,
  type ObstacleKind,
  type TreatKind,
} from "./runArt";
import {
  createCourse,
  extendCourse,
  ICE,
  isObstacle,
  MOVERS,
  type Course,
  type Thing,
} from "./runCourse";
import { STAGES, type Stage, type StageId } from "./runStages";

/** The feel of a run: what the test page (/dev/run) can turn. */
export type RunTuning = {
  /** Stage 1's speed (px/s) at the start and at most (later stages: × pace), and its gain per second. */
  start: number;
  max: number;
  gain: number;
  /** Take-off speed (px/s), pull going up and coming down (px/s²). */
  jump: number;
  gravity: number;
  fall: number;
  doubleJump: number;
  /** A touch this shallow (px) is not a bump yet. */
  graze: number;
  /** Energy (0 to 1) a bump takes and a snack gives. */
  hit: number;
  snack: number;
  /** Energy drain per s in stage 1 (later stages: × drain). */
  drain: number;
  /** Speed left right after a bump (0 to 1). */
  slow: number;
};

export const TUNING: Readonly<RunTuning> = {
  start: 260,
  max: 320,
  gain: 5,
  jump: 460,
  // A stronger pull coming down than going up: a quick landing.
  gravity: 1400,
  fall: 2000,
  doubleJump: 440,
  graze: 2,
  hit: 0.2,
  snack: 0.3,
  drain: 0.02,
  slow: 0.35,
};

export const RUN = {
  /** The visible height; the width follows the screen. Units are px. */
  height: 316,
  /** Paw line. */
  ground: 240,
  /** Kkami's left edge on screen. */
  kkamiX: 40,
  /** A jump pressed just before landing happens on landing (s). */
  buffer: 0.12,
  /** No second bump right after one (s). */
  safe: 1,
  /**
   * A bump trips Kkami up: a little hop and the run slows (TUNING.slow),
   * stays there for `hold` s, then picks up again over `recover` s.
   */
  bump: { hold: 0.2, recover: 0.8, hop: 220 },
  /** Worn out: slows to a stop, sits, then the result (s). */
  stop: 0.6,
  result: 1.4,
  /** Points per unit run, per biscuit, per snack and per paw stamp. */
  points: { distance: 0.1, kibble: 10, snack: 30, stamp: 50 },
  /** Fixed step (s). */
  step: 1 / 120,
  /** The course is laid this far ahead and dropped this far behind. */
  ahead: 900,
  behind: 120,
} as const;

/** Units in a meter, for the result card. */
export const UNITS_PER_METER = 10;

/** The tomato timer: everything at this pace for this long (real s), easing in and out. */
export const SLOW = { time: 3, rate: 0.5, ease: 0.25 };
/** Manhole steam: puffs for `on` of every `period` s (game time), with a warning wisp first. */
export const STEAM = { period: 1.6, on: 0.8, warn: 0.35 };
/** A stamp for each spot in each stage. */
export const STAMPS_PER_STAGE = 3;

export type RunState = {
  /** Read every step, so the test page can turn it mid-run. */
  tune: RunTuning;
  course: Course;
  things: Thing[];
  /** Running time (s). */
  t: number;
  distance: number;
  speed: number;
  /** Height above the path, 0 or less (up is negative). */
  y: number;
  vy: number;
  /** Jumps since leaving the ground (0, 1 or 2). */
  jumps: number;
  /** When jump was last pressed with no jump left (s). */
  pressedAt: number;
  energy: number;
  score: number;
  kibbles: number;
  snacks: number;
  bumps: number;
  hitAt: number;
  /** What was bumped last, for its effect. */
  hitKind: ObstacleKind | null;
  doubleAt: number;
  /** Worn out, stopped or past the goal at this time. */
  overAt: number | null;
  /** The stage Kkami is in (index into STAGES), the one he set off in, since when, and the speed he came in at. */
  stage: number;
  firstStage: number;
  stageAt: number;
  entry: number;
  /** Paw stamps in all, and in this stage. */
  stamps: number;
  stageStamps: number;
  /** Real seconds of the tomato timer left. */
  slow: number;
  /** When a treat was last eaten, and which (for its sparkle). */
  ateAt: number;
  ate: TreatKind | null;
  /** Through the goal. */
  cleared: boolean;
  /** Wearing the soft scarf, and when it last took a bump for him. */
  scarf: boolean;
  guardAt: number;
  /** How much of the ice's speed-up is on (0 to 1): eases in on ice, out off it. */
  glide: number;
};

export function createRun(
  seed: number,
  tune: RunTuning = { ...TUNING },
  /** Start in this stage (index into STAGES): the test page skips ahead. */
  first = 0,
): RunState {
  const state: RunState = {
    tune,
    course: createCourse(seed, RUN.kkamiX + KKAMI_SIZE.width + 160, first),
    things: [],
    t: 0,
    distance: 0,
    speed: tune.start * STAGES[first].pace,
    y: 0,
    vy: 0,
    jumps: 0,
    pressedAt: -Infinity,
    energy: 1,
    score: 0,
    kibbles: 0,
    snacks: 0,
    bumps: 0,
    hitAt: -Infinity,
    hitKind: null,
    doubleAt: -Infinity,
    overAt: null,
    stage: first,
    firstStage: first,
    stageAt: 0,
    entry: tune.start * STAGES[first].pace,
    stamps: 0,
    stageStamps: 0,
    slow: 0,
    ateAt: -Infinity,
    ate: null,
    cleared: false,
    scarf: false,
    guardAt: -Infinity,
    glide: 0,
  };
  extendCourse(state.course, state.things, RUN.ahead, layingSpeed(state));
  return state;
}

/** Courses are spaced for each stage's top speed (a little roomier on the way up). */
const layingSpeed = (state: RunState) => (stage: Stage) =>
  state.tune.max * stage.pace;

const onGround = (state: RunState) => state.y === 0 && state.vy === 0;

function takeOff(state: RunState) {
  if (state.jumps === 0) {
    state.vy = -state.tune.jump;
    state.jumps = 1;
  } else {
    state.vy = -state.tune.doubleJump;
    state.jumps = 2;
    state.doubleAt = state.t;
  }
}

/** The jump key: up, once more in the air, or soon after landing. */
export function jump(state: RunState) {
  if (state.overAt !== null) return;
  if (onGround(state) || state.jumps === 1) takeOff(state);
  else state.pressedAt = state.t;
}

/** Stop running now (quit from the pause): straight to the sit. */
export function stopRun(state: RunState) {
  if (state.overAt !== null) return;
  // Already sat down (a hair past the stop, so the sitting pose shows).
  state.overAt = state.t - RUN.stop - 1e-6;
  state.speed = 0;
  state.y = 0;
  state.vy = 0;
}

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;
const bounds = (boxes: readonly Box[]): Box => {
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
};
const move = (boxes: readonly Box[], dx: number, dy: number) =>
  boxes.map((box) => ({ ...box, x: box.x + dx, y: box.y + dy }));

// 부딪힘은 그림의 도트 그대로: 보이는 순간 닿으면 바로 반응함 (살짝 스침만 봐줌).
const POSES = [
  ...KKAMI_RUN.map((_, i) => `run${i}` as KkamiPose),
  ...(Object.keys(KKAMI_POSES) as KkamiPose[]),
];
const kkamiDotsByGraze = new Map<number, Map<KkamiPose, Box[]>>();
function kkamiDotsFor(graze: number) {
  let dots = kkamiDotsByGraze.get(graze);
  if (!dots) {
    dots = new Map(
      POSES.map((pose) => [
        pose,
        dotRuns(kkamiArt(pose)).map((box) => ({
          x: box.x + graze,
          y: box.y + graze,
          width: box.width - graze * 2,
          height: box.height - graze * 2,
        })),
      ]),
    );
    kkamiDotsByGraze.set(graze, dots);
  }
  return dots;
}
const OBSTACLE_DOTS = Object.fromEntries(
  OBSTACLE_KINDS.map((kind) => [kind, dotRuns(OBSTACLE_ART[kind])]),
) as Record<ObstacleKind, Box[]>;

/** Kkami's dots now, in world units. */
export function kkamiDots(state: RunState): Box[] {
  return move(
    kkamiDotsFor(state.tune.graze).get(kkamiPose(state))!,
    state.distance + RUN.kkamiX,
    RUN.ground + state.y,
  );
}
/** The box around Kkami's dots: what picks up treats. */
export const kkamiBox = (state: RunState): Box => bounds(kkamiDots(state));

/** An obstacle's dots, in world units. */
export function obstacleDots(thing: Thing & { kind: ObstacleKind }): Box[] {
  const sink = thing.kind === "puddle" ? PUDDLE_SINK : 0;
  return move(
    OBSTACLE_DOTS[thing.kind],
    thing.x,
    RUN.ground + sink - thing.lift,
  );
}

/** The box around a thing as drawn. */
export function thingBox(thing: Thing): Box {
  if (isObstacle(thing)) return bounds(obstacleDots(thing));
  const { width, height } = artSize(TREAT_ART[thing.kind as TreatKind]);
  return { x: thing.x, y: RUN.ground - thing.lift - height, width, height };
}

/** Any of Kkami's dots on any of the obstacle's dots. */
function touches(dots: readonly Box[], thing: Thing & { kind: ObstacleKind }) {
  const other = obstacleDots(thing);
  return dots.some((a) => other.some((b) => overlap(a, b)));
}

/** The stage Kkami is in. */
const stageOf = (state: RunState): Stage => STAGES[state.stage];

/**
 * The speed the run is building up to, before any bump: from the speed he
 * came into the stage at (the first: its start speed) up to its top speed.
 */
export function cruise(state: RunState) {
  const { tune } = state;
  const { pace } = stageOf(state);
  const from =
    state.stage === state.firstStage ? tune.start * pace : state.entry;
  return Math.min(
    tune.max * pace,
    from + tune.gain * (state.t - state.stageAt),
  );
}

/** How much of the tomato timer's slow-down is on (game time ÷ real time). */
function slowRate(left: number) {
  if (left <= 0) return 1;
  const into = SLOW.time - left;
  const k = Math.min(1, into / SLOW.ease, left / SLOW.ease);
  return 1 - (1 - SLOW.rate) * k;
}

/** How much of the cruising speed is left after a bump (1 = all of it). */
export function bumpPace(since: number, slow = TUNING.slow) {
  const { hold, recover } = RUN.bump;
  if (since < hold) return slow;
  if (since >= hold + recover) return 1;
  const k = (since - hold) / recover;
  // Eases back in, so it does not jerk.
  return slow + (1 - slow) * k * k * (3 - 2 * k);
}

function advance(state: RunState, dt: number) {
  const over = state.overAt !== null;
  state.t += dt;
  // On ice the paws slide: faster, and so jumps carry farther. In the air the
  // speed he took off with stays.
  if (onGround(state)) {
    const target = onIce(state) ? 1 : 0;
    const step = ICE.ease * dt;
    state.glide += Math.max(-step, Math.min(step, target - state.glide));
  }
  state.speed = over
    ? // Slows to a stop within RUN.stop from top speed.
      Math.max(0, state.speed - (state.tune.max / RUN.stop) * dt)
    : cruise(state) *
      bumpPace(state.t - state.hitAt, state.tune.slow) *
      (1 + (ICE.boost - 1) * state.glide);
  state.distance += state.speed * dt;
  // Sparrows, gulls and balls come at Kkami once he is near.
  for (const thing of state.things) {
    const mover = MOVERS[thing.kind as ObstacleKind];
    if (mover && thing.x - state.distance < mover.wake)
      thing.x -= mover.speed * dt;
  }
  if (!over) {
    state.score += state.speed * dt * RUN.points.distance;
    state.energy -= state.tune.drain * stageOf(state).drain * dt;
  }
  if (!onGround(state)) {
    state.vy += (state.vy < 0 ? state.tune.gravity : state.tune.fall) * dt;
    state.y += state.vy * dt;
    if (state.y >= 0) {
      state.y = 0;
      state.vy = 0;
      state.jumps = 0;
      if (!over && state.t - state.pressedAt <= RUN.buffer) {
        state.pressedAt = -Infinity;
        takeOff(state);
      }
    }
  }
}

/** Kkami's bowl is never missed: passing over it (even in the air) eats it. */
function reaches(body: Box, thing: Thing) {
  const box = thingBox(thing);
  if (thing.kind === "bowl")
    return body.x < box.x + box.width && body.x + body.width > box.x;
  return overlap(body, box);
}

function eat(state: RunState, kind: TreatKind) {
  state.ateAt = state.t;
  state.ate = kind;
  if (kind === "kibble") {
    state.kibbles++;
    state.score += RUN.points.kibble;
  } else if (kind === "bowl") state.energy = 1;
  else if (kind === "scarf") state.scarf = true;
  else if (kind === "tomato") state.slow = SLOW.time;
  else if (kind === "stamp") {
    state.stamps++;
    state.stageStamps++;
    state.score += RUN.points.stamp;
  } else {
    state.snacks++;
    state.score += RUN.points.snack;
    state.energy = Math.min(1, state.energy + state.tune.snack);
  }
}

/** Through a gate into the next stage, or through the goal. */
function pass(state: RunState) {
  const { course } = state;
  const middle = state.distance + RUN.kkamiX + KKAMI_SIZE.width / 2;
  const span = course.stages.find((s) => s.id === STAGES[state.stage].id);
  if (span?.to == null || middle < span.to) return;
  if (course.goal !== null && span.to === course.goal) {
    state.cleared = true;
    state.overAt = state.t;
    return;
  }
  state.entry = cruise(state);
  state.stage++;
  state.stageAt = state.t;
  state.stageStamps = 0;
}

/** A thing's far (right) end along the path. */
const farEnd = (thing: Thing) =>
  thing.x + (isObstacle(thing) ? artSize(OBSTACLE_ART[thing.kind]).width : 0);

/** Where a manhole is in its puffing (0 to period): each starts at its own beat. */
export const steamBeat = (state: RunState, thing: Thing) =>
  (state.t + ((thing.id * 0.37) % 1) * STEAM.period) % STEAM.period;
/** Steam puffing now (only then it bumps). */
export const steamOn = (state: RunState, thing: Thing) =>
  thing.steady === true || steamBeat(state, thing) < STEAM.on;

/** Paws on an ice patch. */
const onIce = (state: RunState) => {
  const x = pawX(state);
  return state.things.some(
    (thing) =>
      SURFACES.includes(thing.kind as ObstacleKind) &&
      x >= thing.x &&
      x < farEnd(thing),
  );
};
/** Sliding along the ice (the legs stay still). */
export const sliding = (state: RunState) =>
  onGround(state) && state.glide > 0.5 && onIce(state);

/** Where Kkami's paws are, along the path. */
export const pawX = (state: RunState) =>
  state.distance + RUN.kkamiX + KKAMI_SIZE.width / 2;

/** A stream's water on either side of its stepping stone (world x ranges). */
export function streamParts(thing: Thing) {
  const { width, bank, stone } = STREAM_SPAN;
  const from = thing.x + ((width - stone) / 2) * CELL;
  const to = from + stone * CELL;
  return {
    stone: [from, to] as const,
    water: [
      [thing.x + bank * CELL, from],
      [to, thing.x + (width - bank) * CELL],
    ] as const,
  };
}
/** Paws down in a stream's water (not on its stone or a bank). */
const inWater = (state: RunState, thing: Thing) => {
  const x = pawX(state);
  return (
    onGround(state) &&
    streamParts(thing).water.some(([from, to]) => x >= from && x < to)
  );
};

function meet(state: RunState) {
  if (state.overAt !== null) return;
  const dots = kkamiDots(state);
  const body = bounds(dots);
  for (const thing of state.things) {
    if (thing.done || thing.x > body.x + body.width) continue;
    if (!reaches(body, thing)) continue;
    const stream = STREAMS.includes(thing.kind as ObstacleKind);
    if (thing.kind === "steam" && !steamOn(state, thing)) continue;
    if (SURFACES.includes(thing.kind as ObstacleKind)) continue;
    if (
      stream
        ? !inWater(state, thing)
        : isObstacle(thing) && !touches(dots, thing)
    )
      continue;
    if (!isObstacle(thing)) {
      thing.done = true;
      eat(state, thing.kind as TreatKind);
    } else if (
      state.t - state.hitAt >= RUN.safe &&
      state.t - state.guardAt >= RUN.safe
    ) {
      // The scarf takes the bump: no energy lost, no slowing down.
      if (state.scarf) {
        if (!stream) thing.done = true;
        state.scarf = false;
        state.guardAt = state.t;
        continue;
      }
      if (!stream) thing.done = true;
      state.bumps++;
      state.hitAt = state.t;
      state.hitKind = thing.kind;
      state.energy -= state.tune.hit;
      // Trips: a little hop off the ground (one more press still jumps).
      if (onGround(state)) {
        state.vy = -RUN.bump.hop;
        state.jumps = 1;
      }
    }
  }
  if (state.energy <= 0) {
    state.energy = 0;
    state.overAt = state.t;
    return;
  }
  pass(state);
}

/** Move the run on by `dt` real seconds, in fixed steps (slower under the tomato timer). */
export function stepRun(state: RunState, dt: number) {
  let left = dt;
  while (left > 1e-9) {
    const step = Math.min(RUN.step, left);
    advance(state, step * slowRate(state.slow));
    state.slow = Math.max(0, state.slow - step);
    meet(state);
    left -= step;
  }
  extendCourse(
    state.course,
    state.things,
    state.distance + RUN.ahead,
    layingSpeed(state),
  );
  // Dropped once its far end is off the screen (a stream is wide).
  const behind = state.distance - RUN.behind;
  if (state.things.length > 0 && state.things[0].x < behind)
    state.things = state.things.filter((thing) => farEnd(thing) >= behind);
}

/** Sat down after running out of energy: time for the result. */
export const runFinished = (state: RunState) =>
  state.overAt !== null && state.t - state.overAt >= RUN.result;

const STRIDE = 16;
/** Below this height (px) in the air, the legs stretch out. */
const TUCK_HEIGHT = 18;
export function kkamiPose(state: RunState): KkamiPose {
  if (state.overAt !== null && state.t - state.overAt >= RUN.stop)
    return "tired";
  if (state.t - state.hitAt < 0.35 || state.t - state.guardAt < 0.2)
    return "hit";
  // Legs stretched leaving and meeting the ground, tucked up in between
  // (so the paws clear what is under them).
  if (state.y < 0) return -state.y < TUCK_HEIGHT ? "jump" : "jump2";
  if (sliding(state)) return "run0";
  return `run${(Math.floor(state.distance / STRIDE) % 4) as 0 | 1 | 2 | 3}`;
}

/** Blinking after a bump. */
export const kkamiBlinks = (state: RunState) => {
  const since = state.t - state.hitAt;
  return since > 0.35 && since < RUN.safe && Math.floor(since / 0.08) % 2 === 0;
};

export const meters = (state: RunState) =>
  Math.round(state.distance / UNITS_PER_METER);
export const points = (state: RunState) => Math.floor(state.score);

/** How far through the stages, in stages (1.5 = halfway through the second). */
export function progress(state: RunState) {
  const x = state.distance + RUN.kkamiX + KKAMI_SIZE.width / 2;
  const span = state.course.stages.find((s) => s.id === STAGES[state.stage].id);
  if (!span) return state.stage;
  // Until its gate is laid, the stage reaches its pieces plus the gate piece.
  const to = span.to ?? span.from + stageOf(state).length + 520;
  return (
    state.stage + Math.min(1, Math.max(0, (x - span.from) / (to - span.from)))
  );
}

/** Stars for the run: through the goal, then two bumps or fewer, then every stamp. */
export function stars(state: RunState) {
  if (!state.cleared) return 0;
  const all = (STAGES.length - state.firstStage) * STAMPS_PER_STAGE;
  return 1 + (state.bumps <= 2 ? 1 : 0) + (state.stamps >= all ? 1 : 0);
}

export const stageId = (state: RunState): StageId => stageOf(state).id;

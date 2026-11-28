// 장애물 달리기 한 판 (I-077). 화면 없이 계산만: 까미의 점프·착지, 코스와 부딪힘,
// 힘(뼈다귀 게이지)과 점수. 고정 간격으로 나눠 계산해 프레임이 들쭉날쭉해도 결과가 같음.
import {
  artSize,
  dotRuns,
  kkamiArt,
  KKAMI_RUN,
  KKAMI_POSES,
  KKAMI_SIZE,
  OBSTACLE_ART,
  OBSTACLE_KINDS,
  PUDDLE_SINK,
  TREAT_ART,
  type Box,
  type KkamiPose,
  type ObstacleKind,
} from "./runArt";
import {
  BIRD,
  createCourse,
  extendCourse,
  isObstacle,
  type Course,
  type Thing,
} from "./runCourse";

/** The feel of a run: what the test page (/dev/run) can turn. */
export type RunTuning = {
  /** Speed (px/s) at the start, at most, and its gain per second. */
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
  /** Energy drains faster the longer the run (per s, plus per s per s). */
  drain: number;
  tire: number;
  /** Speed left right after a bump (0 to 1). */
  slow: number;
};

export const TUNING: Readonly<RunTuning> = {
  start: 260,
  max: 380,
  gain: 5,
  jump: 460,
  // A stronger pull coming down than going up: a quick landing.
  gravity: 1400,
  fall: 2000,
  doubleJump: 440,
  graze: 2,
  hit: 0.2,
  snack: 0.3,
  drain: 0.025,
  tire: 0.0007,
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
  /** Points per unit run, per biscuit and per snack. */
  points: { distance: 0.1, kibble: 10, snack: 30 },
  /** Fixed step (s). */
  step: 1 / 120,
  /** The course is laid this far ahead and dropped this far behind. */
  ahead: 900,
  behind: 120,
} as const;

/** Units in a meter, for the result card. */
export const UNITS_PER_METER = 10;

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
  /** Worn out (or stopped) at this time. */
  overAt: number | null;
};

export function createRun(
  seed: number,
  tune: RunTuning = { ...TUNING },
): RunState {
  const state: RunState = {
    tune,
    course: createCourse(seed, RUN.kkamiX + KKAMI_SIZE.width + 160),
    things: [],
    t: 0,
    distance: 0,
    speed: tune.start,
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
  };
  extendCourse(state.course, state.things, RUN.ahead, state.speed);
  return state;
}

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
  const { width, height } = artSize(TREAT_ART[thing.kind as "kibble"]);
  return { x: thing.x, y: RUN.ground - thing.lift - height, width, height };
}

/** Any of Kkami's dots on any of the obstacle's dots. */
function touches(dots: readonly Box[], thing: Thing & { kind: ObstacleKind }) {
  const other = obstacleDots(thing);
  return dots.some((a) => other.some((b) => overlap(a, b)));
}

/** The speed the run is building up to, before any bump. */
export const cruise = ({ tune, t }: RunState) =>
  Math.min(tune.max, tune.start + tune.gain * t);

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
  state.speed = over
    ? // Slows to a stop within RUN.stop from top speed.
      Math.max(0, state.speed - (state.tune.max / RUN.stop) * dt)
    : cruise(state) * bumpPace(state.t - state.hitAt, state.tune.slow);
  state.distance += state.speed * dt;
  // Sparrows close in on Kkami.
  for (const thing of state.things)
    if (thing.kind === "bird" && thing.x - state.distance < BIRD.wake)
      thing.x -= BIRD.speed * dt;
  if (!over) {
    state.score += state.speed * dt * RUN.points.distance;
    state.energy -= (state.tune.drain + state.tune.tire * state.t) * dt;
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

function meet(state: RunState) {
  if (state.overAt !== null) return;
  const dots = kkamiDots(state);
  const body = bounds(dots);
  for (const thing of state.things) {
    if (thing.done || thing.x > body.x + body.width) continue;
    if (!overlap(body, thingBox(thing))) continue;
    if (isObstacle(thing) && !touches(dots, thing)) continue;
    if (thing.kind === "kibble") {
      thing.done = true;
      state.kibbles++;
      state.score += RUN.points.kibble;
    } else if (thing.kind === "snack") {
      thing.done = true;
      state.snacks++;
      state.score += RUN.points.snack;
      state.energy = Math.min(1, state.energy + state.tune.snack);
    } else if (state.t - state.hitAt >= RUN.safe) {
      thing.done = true;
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
  }
}

/** Move the run on by `dt` seconds, in fixed steps. */
export function stepRun(state: RunState, dt: number) {
  let left = dt;
  while (left > 1e-9) {
    const step = Math.min(RUN.step, left);
    advance(state, step);
    meet(state);
    left -= step;
  }
  // Spaced for the cruising speed: a bump's slow-down is over by then.
  extendCourse(
    state.course,
    state.things,
    state.distance + RUN.ahead,
    cruise(state),
  );
  const behind = state.distance - RUN.behind;
  if (state.things.length > 0 && state.things[0].x < behind)
    state.things = state.things.filter((thing) => thing.x >= behind);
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
  if (state.t - state.hitAt < 0.35) return "hit";
  // Legs stretched leaving and meeting the ground, tucked up in between
  // (so the paws clear what is under them).
  if (state.y < 0) return -state.y < TUCK_HEIGHT ? "jump" : "jump2";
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

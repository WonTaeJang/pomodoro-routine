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
  PUDDLE_SINK,
  TREAT_ART,
  type Box,
  type KkamiPose,
  type ObstacleKind,
} from "./runArt";
import {
  createCourse,
  extendCourse,
  type Course,
  type Thing,
} from "./runCourse";

export const RUN = {
  /** The visible height; the width follows the screen. Units are px. */
  height: 316,
  /** Paw line. */
  ground: 240,
  /** Kkami's left edge on screen. */
  kkamiX: 40,
  /** Pull while going up, and a stronger one coming down: a quick landing. */
  gravity: 1400,
  fall: 2000,
  jump: 460,
  doubleJump: 440,
  /** A touch this shallow (px) is not a bump yet. */
  graze: 2,
  /** A jump pressed just before landing happens on landing (s). */
  buffer: 0.12,
  speed: { start: 260, gain: 5, max: 380 },
  /** Energy drains faster the longer the run (per s, plus per s per s). */
  energy: { drain: 0.025, tire: 0.0007, hit: 0.2, snack: 0.3 },
  /** No second bump right after one (s). */
  safe: 1,
  /**
   * A bump trips Kkami up: a little hop and the run slows to `slow` of its
   * speed, stays there for `hold` s, then picks up again over `recover` s.
   */
  bump: { slow: 0.35, hold: 0.2, recover: 0.8, hop: 220 },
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
  doubleAt: number;
  /** Worn out (or stopped) at this time. */
  overAt: number | null;
};

export function createRun(seed: number): RunState {
  const state: RunState = {
    course: createCourse(seed, RUN.kkamiX + KKAMI_SIZE.width + 160),
    things: [],
    t: 0,
    distance: 0,
    speed: RUN.speed.start,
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
    doubleAt: -Infinity,
    overAt: null,
  };
  extendCourse(state.course, state.things, RUN.ahead, state.speed);
  return state;
}

const onGround = (state: RunState) => state.y === 0 && state.vy === 0;

function takeOff(state: RunState) {
  if (state.jumps === 0) {
    state.vy = -RUN.jump;
    state.jumps = 1;
  } else {
    state.vy = -RUN.doubleJump;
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

// 부딪힘은 그림의 도트 그대로: 보이는 순간 닿으면 바로 반응함 (1px 스침만 봐줌).
const KKAMI_DOTS = new Map<KkamiPose, Box[]>(
  [
    ...KKAMI_RUN.map((_, i) => `run${i}` as KkamiPose),
    ...(Object.keys(KKAMI_POSES) as KkamiPose[]),
  ].map((pose) => [
    pose,
    dotRuns(kkamiArt(pose)).map((box) => ({
      x: box.x + RUN.graze,
      y: box.y + RUN.graze,
      width: box.width - RUN.graze * 2,
      height: box.height - RUN.graze * 2,
    })),
  ]),
);
const OBSTACLE_DOTS = Object.fromEntries(
  (Object.keys(OBSTACLE_ART) as ObstacleKind[]).map((kind) => [
    kind,
    dotRuns(OBSTACLE_ART[kind]),
  ]),
) as Record<ObstacleKind, Box[]>;

/** Kkami's dots now, in world units. */
export function kkamiDots(state: RunState): Box[] {
  return move(
    KKAMI_DOTS.get(kkamiPose(state))!,
    state.distance + RUN.kkamiX,
    RUN.ground + state.y,
  );
}
/** The box around Kkami's dots: what picks up treats. */
export const kkamiBox = (state: RunState): Box => bounds(kkamiDots(state));

const isObstacle = (thing: Thing): thing is Thing & { kind: ObstacleKind } =>
  thing.kind in OBSTACLE_ART;

/** An obstacle's dots, in world units. */
export function obstacleDots(thing: Thing & { kind: ObstacleKind }): Box[] {
  const sink = thing.kind === "puddle" ? PUDDLE_SINK : 0;
  return move(OBSTACLE_DOTS[thing.kind], thing.x, RUN.ground + sink);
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
export const cruise = (state: RunState) =>
  Math.min(RUN.speed.max, RUN.speed.start + RUN.speed.gain * state.t);

/** How much of the cruising speed is left after a bump (1 = all of it). */
export function bumpPace(since: number) {
  const { slow, hold, recover } = RUN.bump;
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
      Math.max(0, state.speed - (RUN.speed.max / RUN.stop) * dt)
    : cruise(state) * bumpPace(state.t - state.hitAt);
  state.distance += state.speed * dt;
  if (!over) {
    state.score += state.speed * dt * RUN.points.distance;
    state.energy -= (RUN.energy.drain + RUN.energy.tire * state.t) * dt;
  }
  if (!onGround(state)) {
    state.vy += (state.vy < 0 ? RUN.gravity : RUN.fall) * dt;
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
      state.energy = Math.min(1, state.energy + RUN.energy.snack);
    } else if (state.t - state.hitAt >= RUN.safe) {
      thing.done = true;
      state.bumps++;
      state.hitAt = state.t;
      state.energy -= RUN.energy.hit;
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

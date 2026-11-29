// 장애물마다 넘을 수 있는 여유 (I-077, 테스트 페이지 /dev/run의 도감).
// 그 속도로 달리다 어디서 뛰어야 안 부딪히는지 실제로 굴려 보고 폭을 잼.
import {
  artSize,
  KKAMI_SIZE,
  OBSTACLE_ART,
  OVERHEAD,
  type ObstacleKind,
} from "./runArt";
import { createRun, jump, RUN, stepRun, type RunTuning } from "./runGame";

const AT = 2000;
const STEP = 3;
const FROM = -40;
const TO = 260;
/** When the second jump is pressed after the first (s). */
const SECOND = [0.12, 0.18, 0.24, 0.3];

/** Run at `speed` (fixed), jump `takeoff` px before the obstacle: any bump? */
function clears(
  kind: ObstacleKind,
  speed: number,
  takeoff: number,
  tune: RunTuning,
  second: number | null,
) {
  const state = createRun(1, {
    ...tune,
    start: speed,
    max: speed,
    gain: 0,
  });
  state.course.end = Infinity;
  state.things = [
    // Steam measured as if it never stopped puffing.
    {
      id: 1,
      kind,
      x: AT,
      lift: OVERHEAD[kind] ?? 0,
      done: false,
      steady: true,
    },
  ];
  state.distance = AT - RUN.kkamiX - KKAMI_SIZE.width - takeoff;
  jump(state);
  let air = 0;
  let pressed = false;
  // Until Kkami's tail is past the obstacle.
  const past = AT + artSize(OBSTACLE_ART[kind]).width + 20;
  while (state.distance + RUN.kkamiX < past) {
    stepRun(state, RUN.step);
    air += RUN.step;
    if (second !== null && !pressed && air >= second) {
      jump(state);
      pressed = true;
    }
    if (state.bumps > 0) return false;
  }
  return true;
}

export type Clearance = {
  speed: number;
  /** Widths (px) of the take-off spots that work with one jump, and with two. */
  single: number;
  double: number;
  /** Width (px) of the take-off spots where one jump bumps into it. */
  danger: number;
};

export function clearance(
  kind: ObstacleKind,
  speed: number,
  tune: RunTuning,
): Clearance {
  let single = 0;
  let double = 0;
  let danger = 0;
  for (let takeoff = FROM; takeoff < TO; takeoff += STEP) {
    if (clears(kind, speed, takeoff, tune, null)) {
      single += STEP;
      continue;
    }
    danger += STEP;
    if (SECOND.some((s) => clears(kind, speed, takeoff, tune, s)))
      double += STEP;
  }
  return { speed, single, double, danger };
}

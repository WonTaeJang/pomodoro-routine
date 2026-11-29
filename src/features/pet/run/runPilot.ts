// 알아서 뛰는 까미 (I-077): 테스트가 "억울한 코스 없음"을 확인할 때와
// 테스트 페이지(/dev/run)의 자동 달리기에 씀. 실제 놀이에는 쓰지 않음.
import { STREAMS, type ObstacleKind } from "./runArt";
import { isObstacle, MOVERS } from "./runCourse";
import {
  jump,
  kkamiBox,
  pawX,
  RUN,
  streamParts,
  thingBox,
  type RunState,
  type RunTuning,
} from "./runGame";

/** Seconds after take-off until the paws pass `height` going up and coming down. */
export function airWindow(
  { jump: v, gravity, fall }: RunTuning,
  height: number,
) {
  const top = (v * v) / (2 * gravity);
  if (height >= top) return { up: Infinity, down: -Infinity };
  const up = (v - Math.sqrt(v * v - 2 * gravity * height)) / gravity;
  const down = v / gravity + Math.sqrt((2 * (top - height)) / fall);
  return { up, down };
}

/** How high one jump goes and for how long, and how high a second one reaches. */
export function jumpReach(tune: RunTuning) {
  const height = (tune.jump * tune.jump) / (2 * tune.gravity);
  return {
    height,
    air: airWindow(tune, 0).down,
    both: height + (tune.doubleJump * tune.doubleJump) / (2 * tune.gravity),
  };
}

/**
 * A careful player: takes off in the middle of the window that clears the
 * next obstacle, and jumps again near the top when one jump is not enough.
 * Call before each step.
 */
export function pilot(state: RunState) {
  const body = kkamiBox(state);
  const next = state.things.find(
    (thing) =>
      isObstacle(thing) && thingBox(thing).x + thingBox(thing).width > body.x,
  );
  // Under something overhead: just keep running.
  if (!next || next.lift > 0) return;
  // A stream: hop onto its stone, then off it to the far bank.
  if (STREAMS.includes(next.kind as ObstacleKind)) {
    if (state.y !== 0 || state.vy !== 0) return;
    const { stone, water } = streamParts(next);
    const paws = pawX(state);
    const reach = state.speed * airWindow(state.tune, 0).down;
    const onStone = paws >= stone[0] && paws < stone[1];
    const toStone = (stone[0] + stone[1]) / 2 - paws;
    if (onStone || (paws < water[0][0] && toStone <= reach)) jump(state);
    return;
  }
  const box = thingBox(next);
  const gap = box.x - (body.x + body.width);
  const height = RUN.ground - box.y;
  const { up, down } = airWindow(state.tune, height + 2);
  // Something rolling or running at him closes the gap faster.
  const closing = state.speed + (MOVERS[next.kind as ObstacleKind]?.speed ?? 0);
  const early = closing * up;
  const late = closing * down - box.width - body.width;
  const single = late > early;
  if (state.y === 0 && state.vy === 0) {
    const target = single ? (early + late) / 2 : early + 4;
    if (gap <= target && gap > 0) jump(state);
  } else if (!single && state.jumps === 1 && state.vy > -60 && gap < 30)
    jump(state);
}

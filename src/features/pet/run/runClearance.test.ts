import { describe, expect, it } from "vitest";
import { clearance } from "./runClearance";
import { createRun, jump, RUN, stepRun, TUNING } from "./runGame";

describe("장애물 넘는 여유와 조절 (I-077 테스트 페이지)", () => {
  it("처음 속도에서 돌멩이·덤불·웅덩이는 한 번, 벤치는 2단 점프", () => {
    for (const kind of ["rock", "bush", "puddle"] as const)
      expect(clearance(kind, TUNING.start, TUNING).single).toBeGreaterThan(30);
    const bench = clearance("bench", TUNING.start, TUNING);
    expect(bench.single).toBe(0);
    expect(bench.double).toBeGreaterThan(30);
  });

  it("조절한 값은 그 판에 바로 쓰임 (달리는 중에 바꿔도)", () => {
    const state = createRun(1, { ...TUNING, start: 200, gain: 0 });
    state.things = [];
    state.course.end = Infinity;
    stepRun(state, 0.5);
    expect(state.speed).toBe(200);
    const height = () => {
      jump(state);
      let top = 0;
      while (state.vy < 0) {
        stepRun(state, RUN.step);
        top = Math.min(top, state.y);
      }
      while (state.y < 0) stepRun(state, RUN.step);
      return -top;
    };
    const before = height();
    state.tune.jump = TUNING.jump * 1.2;
    expect(height()).toBeGreaterThan(before * 1.3);
  });
});

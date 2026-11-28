import { describe, expect, it } from "vitest";
import { artSize, OBSTACLE_ART, OVERHEAD } from "./runArt";
import {
  BIRD,
  birdShift,
  CHUNKS,
  createCourse,
  extendCourse,
  isObstacle,
  minGap,
  overheadGap,
  seededRandom,
  SNACK_EVERY,
  WARM_UP,
  type Thing,
} from "./runCourse";
import { pilot } from "./runPilot";
import {
  bumpPace,
  createRun,
  cruise,
  jump,
  kkamiDots,
  kkamiPose,
  obstacleDots,
  RUN,
  runFinished,
  stepRun,
  stopRun,
  TUNING,
} from "./runGame";

const level = (id: string) => CHUNKS.find((chunk) => chunk.id === id)!.level;

function play(seed: number, seconds: number, endless = true) {
  const state = createRun(seed);
  while (state.t < seconds) {
    pilot(state);
    stepRun(state, RUN.step);
    if (endless) state.energy = 1;
  }
  return state;
}

describe("장애물 달리기 코스 (I-077)", () => {
  it("같은 시드는 같은 수, 다른 시드는 다른 수", () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    const c = seededRandom(8);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const value of first) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("같은 시드는 같은 코스, 다른 시드는 다른 코스", () => {
    const lay = (seed: number) => {
      const course = createCourse(seed);
      const things: Thing[] = [];
      extendCourse(course, things, 20000, 250);
      return { laid: course.laid, things };
    };
    expect(lay(42)).toEqual(lay(42));
    expect(lay(42).laid).not.toEqual(lay(43).laid);
  });

  it("처음 구간은 낮은 장애물 하나짜리 쉬운 조각만", () => {
    for (let seed = 0; seed < 30; seed++) {
      const course = createCourse(seed);
      const things: Thing[] = [];
      extendCourse(course, things, WARM_UP, 190);
      for (const id of course.laid) {
        expect(level(id)).toBe(1);
        expect(id).not.toBe("puddle");
      }
    }
  });

  it("어려운 조각 다음엔 쉬운 조각, 몇 조각마다 간식", () => {
    for (let seed = 0; seed < 30; seed++) {
      const course = createCourse(seed);
      extendCourse(course, [], 60000, 330);
      const { laid } = course;
      expect(laid.some((id) => level(id) === 3)).toBe(true);
      laid.forEach((id, i) => {
        if (level(id) === 3 && i + 1 < laid.length)
          expect(level(laid[i + 1])).toBe(1);
      });
      let since = 0;
      for (const id of laid) {
        since = id === "snack" ? 0 : since + 1;
        expect(since).toBeLessThanOrEqual(SNACK_EVERY);
      }
    }
  });

  it("장애물 사이는 그때 속도로 착지하고 다시 뛸 만큼 벌어짐", () => {
    for (const speed of [190, 260, 330])
      for (let seed = 0; seed < 20; seed++) {
        const things: Thing[] = [];
        extendCourse(createCourse(seed), things, 30000, speed);
        const obstacles = things.filter(isObstacle);
        for (let i = 1; i < obstacles.length; i++) {
          const before = obstacles[i - 1];
          const end = before.x + artSize(OBSTACLE_ART[before.kind]).width;
          expect(obstacles[i].x - end).toBeGreaterThanOrEqual(
            minGap(speed) - 1e-6,
          );
        }
      }
  });

  it("머리 위 장애물 앞뒤는 한 번 점프 거리만큼 더 벌어짐 (참새는 날아오는 만큼 더)", () => {
    for (const speed of [260, 380])
      for (let seed = 0; seed < 20; seed++) {
        const things: Thing[] = [];
        extendCourse(createCourse(seed), things, 40000, speed);
        const obstacles = things.filter(isObstacle);
        for (let i = 1; i < obstacles.length; i++) {
          const [before, next] = [obstacles[i - 1], obstacles[i]];
          if (!(before.kind in OVERHEAD) && !(next.kind in OVERHEAD)) continue;
          const end = before.x + artSize(OBSTACLE_ART[before.kind]).width;
          const extra = next.kind === "bird" ? birdShift(speed) : 0;
          expect(next.x - end).toBeGreaterThanOrEqual(
            overheadGap(speed) + extra - 1e-6,
          );
        }
      }
  });

  it("어떤 시드든 잘 뛰면 한 번도 안 부딪히고 끝까지 달릴 수 있음", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const state = play(seed, 120);
      expect({ seed, bumps: state.bumps }).toEqual({ seed, bumps: 0 });
      expect(state.speed).toBe(TUNING.max);
    }
  });
});

describe("장애물 달리기 한 판 (I-077)", () => {
  it("점프는 한 번, 공중에서 한 번 더 (2단), 그 이상은 착지 후로 미룸", () => {
    const state = createRun(1);
    state.things = [];
    jump(state);
    let top = 0;
    while (state.vy < 0) {
      stepRun(state, RUN.step);
      top = Math.min(top, state.y);
    }
    expect(-top).toBeCloseTo(TUNING.jump ** 2 / (2 * TUNING.gravity), -1);
    jump(state);
    expect(state.jumps).toBe(2);
    expect(kkamiPose(state)).toBe("jump2");
    // A third press only waits for the landing (if it is soon enough).
    jump(state);
    expect(state.jumps).toBe(2);
    while (state.y < 0 && state.vy !== 0) {
      stepRun(state, RUN.step);
      if (state.vy > 0 && -state.y < 40) break;
    }
    jump(state);
    for (let i = 0; i < 120 && !(state.jumps === 1 && state.vy < 0); i++)
      stepRun(state, RUN.step);
    expect(state.jumps).toBe(1);
  });

  it("장애물에 부딪히면 힘이 크게 줄고 잠깐은 또 부딪히지 않음", () => {
    const state = createRun(3);
    state.things = [
      { id: 1, kind: "rock", x: 200, lift: 0, done: false },
      { id: 2, kind: "rock", x: 260, lift: 0, done: false },
    ];
    state.course.end = Infinity;
    const before = state.energy;
    while (state.bumps === 0) stepRun(state, RUN.step);
    expect(before - state.energy).toBeGreaterThan(TUNING.hit);
    // The rock right behind it is safe while Kkami blinks.
    stepRun(state, RUN.safe - 0.05);
    expect(state.bumps).toBe(1);
  });

  it("부딪힘은 그림의 도트가 닿는 바로 그 순간 (살짝 스침만 봐줌)", () => {
    const state = createRun(3);
    state.course.end = Infinity;
    const rock = { id: 1, kind: "rock" as const, x: 400, lift: 0, done: false };
    state.things = [rock];
    // How far Kkami's dots (already 1px in) reach into the rock's dots.
    const depth = () => {
      let deepest = -Infinity;
      for (const a of kkamiDots(state))
        for (const b of obstacleDots(rock)) {
          if (a.y >= b.y + b.height || a.y + a.height <= b.y) continue;
          const right = Math.min(a.x + a.width, b.x + b.width);
          deepest = Math.max(deepest, right - Math.max(a.x, b.x));
        }
      return deepest;
    };
    while (state.bumps === 0 && state.t < 5) {
      const before = depth();
      stepRun(state, RUN.step);
      if (state.bumps > 0) {
        // Apart a step before, just touching now: no lag of its own.
        expect(before).toBeLessThanOrEqual(0);
        expect(depth()).toBeLessThanOrEqual(state.speed * RUN.step + 1e-6);
      }
    }
    expect(state.bumps).toBe(1);
    expect(kkamiPose(state)).toBe("hit");
  });

  it("부딪히면 휘청 뛰어오르고 잠깐 느려졌다가 부드럽게 다시 빨라짐", () => {
    const state = createRun(3);
    state.course.end = Infinity;
    state.things = [{ id: 1, kind: "rock", x: 400, lift: 0, done: false }];
    while (state.bumps === 0) stepRun(state, RUN.step);
    stepRun(state, RUN.step);
    expect(state.y).toBeLessThan(0);
    expect(state.speed).toBeCloseTo(cruise(state) * TUNING.slow, 5);
    stepRun(state, RUN.bump.hold + RUN.bump.recover / 2);
    expect(state.speed).toBeGreaterThan(cruise(state) * TUNING.slow);
    expect(state.speed).toBeLessThan(cruise(state));
    stepRun(state, RUN.bump.recover);
    expect(state.speed).toBe(cruise(state));
    // No jumps in the pace: it only ever picks up.
    let last = bumpPace(0);
    for (let since = 0; since < 1.2; since += 0.01) {
      expect(bumpPace(since)).toBeGreaterThanOrEqual(last);
      last = bumpPace(since);
    }
  });

  it("머리 위 장애물은 그냥 달리면 통과, 바로 앞에서 뛰면 부딪힘", () => {
    for (const kind of ["bird", "arch"] as const)
      for (const leap of [false, true]) {
        const state = createRun(2);
        state.course.end = Infinity;
        const lift = OVERHEAD[kind]!;
        const thing: Thing = { id: 1, kind, x: 700, lift, done: false };
        state.things = [thing];
        let jumped = false;
        while (state.t < 4) {
          const ahead = thing.x - (state.distance + RUN.kkamiX + 84);
          if (leap && !jumped && ahead < 30) {
            jump(state);
            jumped = true;
          }
          stepRun(state, RUN.step);
        }
        expect({ kind, leap, bumps: state.bumps }).toEqual({
          kind,
          leap,
          bumps: leap ? 1 : 0,
        });
      }
  });

  it("참새는 까미 가까이 오면 길보다 빨리 날아옴", () => {
    const state = createRun(2);
    state.course.end = Infinity;
    const bird: Thing = { id: 1, kind: "bird", x: 2000, lift: 62, done: false };
    state.things = [bird];
    stepRun(state, 0.5);
    expect(bird.x).toBe(2000);
    state.distance = bird.x - BIRD.wake + 10;
    stepRun(state, 0.5);
    expect(bird.x).toBeCloseTo(2000 - BIRD.speed * 0.5, 0);
  });

  it("과자는 점수, 간식은 힘을 채움", () => {
    const state = createRun(4);
    state.course.end = Infinity;
    state.energy = 0.5;
    state.things = [
      { id: 1, kind: "kibble", x: 120, lift: 12, done: false },
      { id: 2, kind: "snack", x: 180, lift: 12, done: false },
    ];
    for (let i = 0; i < 120; i++) stepRun(state, RUN.step);
    expect(state.kibbles).toBe(1);
    expect(state.snacks).toBe(1);
    expect(state.energy).toBeGreaterThan(0.5 + TUNING.snack - 0.05);
    expect(state.score).toBeGreaterThan(RUN.points.kibble + RUN.points.snack);
  });

  it("힘이 다 떨어지면 멈춰 앉고 결과로 넘어감", () => {
    const state = createRun(5);
    state.course.end = Infinity;
    state.things = [];
    state.energy = 0.01;
    for (let i = 0; i < 120 && state.overAt === null; i++)
      stepRun(state, RUN.step);
    expect(state.overAt).not.toBeNull();
    const score = state.score;
    jump(state);
    expect(state.vy).toBe(0);
    while (!runFinished(state)) stepRun(state, RUN.step);
    expect(state.speed).toBe(0);
    expect(kkamiPose(state)).toBe("tired");
    expect(state.score).toBe(score);
  });

  it("그만두면 바로 앉고 결과로", () => {
    const state = createRun(6);
    stepRun(state, 2);
    stopRun(state);
    expect(kkamiPose(state)).toBe("tired");
    stepRun(state, RUN.result - RUN.stop);
    expect(runFinished(state)).toBe(true);
  });

  it("프레임 간격이 달라도 같은 결과", () => {
    const a = createRun(9);
    const b = createRun(9);
    for (let i = 0; i < 300; i++) stepRun(a, 1 / 60);
    for (let i = 0; i < 100; i++) stepRun(b, 1 / 20);
    expect(b.distance).toBeCloseTo(a.distance, 6);
    expect(b.score).toBeCloseTo(a.score, 6);
  });

  it("한 번도 안 부딪혀도 힘이 점점 빨리 줄어 휴식 시간 안에 끝남", () => {
    const ends: number[] = [];
    for (let seed = 1; seed <= 10; seed++) {
      const state = play(seed, 400, false);
      expect(state.overAt).not.toBeNull();
      ends.push(Math.round(state.overAt!));
    }
    // Tuned so a run with no bumps lasts about 75 s.
    for (const end of ends) {
      expect(end).toBeGreaterThan(60);
      expect(end).toBeLessThan(180);
    }
  });
});

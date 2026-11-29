import { describe, expect, it } from "vitest";
import {
  artSize,
  kkamiArt,
  OBSTACLE_ART,
  OVERHEAD,
  type ObstacleKind,
} from "./runArt";
import {
  createCourse,
  extendCourse,
  ICE,
  isObstacle,
  minGap,
  MOVERS,
  moverShift,
  overheadGap,
  seededRandom,
  STAMP_LIFT,
  type Thing,
} from "./runCourse";
import { MAX_FINDS_PER_WALK } from "../profile";
import { pilot } from "./runPilot";
import {
  bumpPace,
  createRun,
  cruise,
  jump,
  kkamiDots,
  kkamiPose,
  obstacleDots,
  pawX,
  progress,
  RUN,
  runFinished,
  SLOW,
  stars,
  STEAM,
  steamBeat,
  stepRun,
  stopRun,
  TUNING,
  type RunState,
} from "./runGame";
import { ALL_CHUNKS, stageChunks, STAGES } from "./runStages";

const SPECIAL = ["food", "risky", "tomato", "scarf", "stamp", "gate", "goal"];
const level = (id: string) =>
  SPECIAL.includes(id) ? 1 : ALL_CHUNKS.find((chunk) => chunk.id === id)!.level;
/** The obstacles a stage's own pieces use. */
const kindsOf = (index: number) =>
  new Set(
    stageChunks(STAGES[index])
      .flatMap((chunk) => chunk.obstacles.map((o) => o.kind))
      .concat(STAGES[index].stampOver, STAGES[index].riskyOver),
  );

/** A careful run to the goal (or `seconds`), topped up if `endless`. Whole runs take a few seconds to compute. */
function play(seed: number, seconds = 300, endless = false) {
  const state = createRun(seed);
  while (state.t < seconds && !runFinished(state)) {
    pilot(state);
    stepRun(state, RUN.step);
    if (endless && state.overAt === null) state.energy = 1;
  }
  return state;
}
/** The whole course, laid at once. */
function layAll(seed: number, speed: number | ((i: number) => number)) {
  const course = createCourse(seed);
  const things: Thing[] = [];
  extendCourse(
    course,
    things,
    Infinity,
    typeof speed === "number" ? speed : (stage) => speed(STAGES.indexOf(stage)),
  );
  return { course, things };
}

describe("장애물 달리기 코스 (I-077, 단계 I-080)", () => {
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
      const { course, things } = layAll(seed, 300);
      return { laid: course.laid, things };
    };
    expect(lay(42)).toEqual(lay(42));
    expect(lay(42).laid).not.toEqual(lay(43).laid);
  });

  it("단계마다 그 단계 장애물만, 끝엔 밥그릇과 문, 마지막은 골인", () => {
    for (let seed = 0; seed < 20; seed++) {
      const { course, things } = layAll(seed, 320);
      expect(course.stages.map((s) => s.id)).toEqual(STAGES.map((s) => s.id));
      expect(course.laid.filter((id) => id === "gate")).toHaveLength(
        STAGES.length - 1,
      );
      expect(course.laid.filter((id) => id === "goal")).toHaveLength(1);
      expect(course.goal).toBe(course.stages.at(-1)!.to);
      course.stages.forEach((span, i) => {
        const inside = things.filter(
          (t) => isObstacle(t) && t.x >= span.from && t.x < span.to!,
        );
        const own = kindsOf(i);
        for (const thing of inside)
          expect(own.has(thing.kind as ObstacleKind)).toBe(true);
        // Its bowl lies just before its gate (not in the last stage).
        const bowls = things.filter(
          (t) => t.kind === "bowl" && t.x >= span.from && t.x < span.to!,
        );
        expect(bowls).toHaveLength(i < STAGES.length - 1 ? 1 : 0);
        if (i < STAGES.length - 1) {
          expect(span.to).toBe(course.stages[i + 1].from);
          expect(span.to! - bowls[0].x).toBeGreaterThan(200);
        }
      });
    }
  });

  it("먹이·토마토 타이머·발자국 도장은 단계마다 정해진 수만큼", () => {
    for (let seed = 0; seed < 20; seed++) {
      const { course, things } = layAll(seed, 320);
      course.stages.forEach((span, i) => {
        const stage = STAGES[i];
        const count = (kind: string) =>
          things.filter(
            (t) => t.kind === kind && t.x >= span.from && t.x < span.to!,
          ).length;
        expect(count(stage.food)).toBe(
          stage.foodAt.length + stage.riskyFoodAt.length,
        );
        expect(count("tomato")).toBe(stage.tomatoAt.length);
        expect(count("scarf")).toBe(stage.scarfAt.length);
        expect(count("stamp")).toBe(stage.stampAt.length);
        // Stamps hang high, over a low obstacle.
        for (const stamp of things.filter(
          (t) => t.kind === "stamp" && t.x >= span.from && t.x < span.to!,
        )) {
          expect(stamp.lift).toBe(STAMP_LIFT);
          const under = things.find(
            (t) =>
              isObstacle(t) &&
              t.x <= stamp.x &&
              stamp.x <
                t.x + artSize(OBSTACLE_ART[t.kind as ObstacleKind]).width,
          );
          expect(under?.kind).toBe(stage.stampOver);
        }
      });
    }
  });

  it("단계 처음은 쉬운 조각만, 어려운 조각 다음엔 쉬운 조각", () => {
    for (let seed = 0; seed < 30; seed++) {
      const { course } = layAll(seed, 320);
      for (const span of course.spans) {
        const stage = course.stages.findIndex(
          (s) => s.from <= span.from && span.from < (s.to ?? Infinity),
        );
        if (span.from - course.stages[stage].from < STAGES[stage].warmUp)
          expect(level(span.id)).toBe(1);
      }
      const { laid } = course;
      expect(laid.some((id) => level(id) === 3)).toBe(true);
      laid.forEach((id, i) => {
        if (level(id) === 3 && i + 1 < laid.length)
          expect(level(laid[i + 1])).toBe(1);
      });
    }
  });

  it("장애물 사이는 그때 속도로 착지하고 다시 뛸 만큼 벌어짐 (다가오는 건 다가오는 만큼 더)", () => {
    for (const speed of [220, 290, 360])
      for (let seed = 0; seed < 20; seed++) {
        const obstacles = layAll(seed, speed).things.filter(isObstacle);
        for (let i = 1; i < obstacles.length; i++) {
          const [before, next] = [obstacles[i - 1], obstacles[i]];
          const end = before.x + artSize(OBSTACLE_ART[before.kind]).width;
          const overhead = before.kind in OVERHEAD || next.kind in OVERHEAD;
          expect(next.x - end).toBeGreaterThanOrEqual(
            (overhead ? overheadGap(speed) : minGap(speed)) +
              moverShift(next.kind, speed) -
              1e-6,
          );
        }
      }
  });

  it("어떤 시드든 잘 뛰면 한 번도 안 부딪히고 골인할 수 있음", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = play(seed);
      expect({ seed, bumps: state.bumps, cleared: state.cleared }).toEqual({
        seed,
        bumps: 0,
        cleared: true,
      });
      expect(progress(state)).toBe(STAGES.length);
    }
  }, 60_000);

  it("한 단계는 20초쯤", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const state = createRun(seed);
      const enter: number[] = [0];
      while (!state.cleared) {
        pilot(state);
        const before = state.stage;
        stepRun(state, RUN.step);
        if (state.stage !== before) enter.push(state.t);
      }
      enter.push(state.overAt!);
      for (let i = 1; i < enter.length; i++) {
        expect(enter[i] - enter[i - 1]).toBeGreaterThan(17);
        expect(enter[i] - enter[i - 1]).toBeLessThan(24);
      }
    }
  }, 60_000);
});

describe("장애물 달리기 한 판 (I-077, 단계 I-080)", () => {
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
    for (const kind of ["bird", "arch", "parasol", "gull"] as const)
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

  it("참새·갈매기·비치볼은 까미 가까이 오면 길보다 빨리 다가옴", () => {
    for (const kind of ["bird", "gull", "ball", "squirrel"] as const) {
      const mover = MOVERS[kind]!;
      const state = createRun(2);
      state.course.end = Infinity;
      const thing: Thing = {
        id: 1,
        kind,
        x: 2000,
        lift: OVERHEAD[kind] ?? 0,
        done: false,
      };
      state.things = [thing];
      stepRun(state, 0.5);
      expect(thing.x).toBe(2000);
      state.distance = thing.x - mover.wake + 10;
      stepRun(state, 0.5);
      expect(thing.x).toBeCloseTo(2000 - mover.speed * 0.5, 0);
    }
  });

  it("굴러오는 비치볼은 평소보다 일찍 뛰어야 넘음", () => {
    const run = (kind: "ball" | "castle", early: number) => {
      const state = createRun(2, { ...TUNING, gain: 0 }, 1);
      state.course.end = Infinity;
      const thing: Thing = { id: 1, kind, x: 1200, lift: 0, done: false };
      state.things = [thing];
      let jumped = false;
      while (state.t < 5) {
        const ahead = thing.x - (state.distance + RUN.kkamiX + 84);
        if (!jumped && ahead < early) {
          jump(state);
          jumped = true;
        }
        stepRun(state, RUN.step);
      }
      return state.bumps;
    };
    // A jump that clears a sandcastle just in time is too late for the ball,
    // and one early enough for the ball would land on the castle.
    expect(run("castle", 6)).toBe(0);
    expect(run("ball", 6)).toBe(1);
    expect(run("ball", 80)).toBe(0);
    expect(run("castle", 80)).toBe(1);
  });

  it("과자는 점수, 간식·수박은 힘을 조금, 밥그릇은 다 채움", () => {
    const state = createRun(4);
    state.course.end = Infinity;
    state.energy = 0.3;
    const melon: Thing = {
      id: 1,
      kind: "melon",
      x: 160,
      lift: 12,
      done: false,
    };
    const bowl: Thing = { id: 2, kind: "bowl", x: 600, lift: 0, done: false };
    state.things = [melon, bowl];
    while (!melon.done) stepRun(state, RUN.step);
    expect(state.energy).toBeGreaterThan(0.3 + TUNING.snack - 0.05);
    expect(state.energy).toBeLessThan(0.7);
    // The bowl is eaten even flying over it.
    while (bowl.x - (state.distance + RUN.kkamiX + 84) > 20)
      stepRun(state, RUN.step);
    jump(state);
    stepRun(state, RUN.step * 4);
    jump(state);
    for (let i = 0; i < 120; i++) stepRun(state, RUN.step);
    expect(bowl.done).toBe(true);
    expect(state.energy).toBeGreaterThan(1 - TUNING.drain * 1.5);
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

  it("문을 지나면 멈추지 않고 다음 단계: 들어선 속도에서 그 단계 최고 속도까지", () => {
    const state = createRun(5);
    while (state.stage === 0) {
      pilot(state);
      stepRun(state, RUN.step);
    }
    const gate = state.course.stages[0].to!;
    expect(state.distance + RUN.kkamiX + 45).toBeGreaterThanOrEqual(gate);
    expect(state.stageAt).toBe(state.t);
    expect(state.speed).toBeGreaterThan(0);
    const entry = cruise(state);
    expect(entry).toBeCloseTo(TUNING.max, 0);
    const later = (seconds: number) => {
      const end = state.t + seconds;
      while (state.t < end) {
        pilot(state);
        stepRun(state, RUN.step);
      }
      return cruise(state);
    };
    expect(later(2)).toBeGreaterThan(entry);
    // Top speed within the stage (it gains 5 px/s each second).
    expect(later(8)).toBeCloseTo(TUNING.max * STAGES[1].pace, 5);
    expect(state.stage).toBe(1);
    // A stage drains faster than the one before.
    expect(STAGES[1].drain).toBeGreaterThan(STAGES[0].drain);
  });

  it("골인하면 멈춰 앉고 결과로, 별은 단계마다 하나인 발자국 도장 수 (최대 5개)", () => {
    const state = play(8);
    expect(state.cleared).toBe(true);
    expect(runFinished(state)).toBe(true);
    expect(state.speed).toBe(0);
    expect(kkamiPose(state)).toBe("tired");
    expect(stars(state)).toBe(state.stamps);
    // Stars count whether or not Kkami reaches the goal.
    const quit = { ...state, cleared: false, stamps: 2 } as RunState;
    expect(stars(quit)).toBe(2);
    expect(stars({ ...state, stamps: 9 } as RunState)).toBe(STAGES.length);
    // A run's stars are the most extra finds a walk can keep (I-081).
    expect(STAGES.length).toBe(MAX_FINDS_PER_WALK);
  });

  it("목도리는 다음 부딪힘 한 번을 힘·속도 그대로 막아 주고 사라짐", () => {
    const state = createRun(2, { ...TUNING, gain: 0 });
    state.course.end = Infinity;
    const scarf: Thing = {
      id: 1,
      kind: "scarf",
      x: 160,
      lift: 40,
      done: false,
    };
    const rock: Thing = { id: 2, kind: "rock", x: 700, lift: 0, done: false };
    const rock2: Thing = { id: 3, kind: "rock", x: 1500, lift: 0, done: false };
    state.things = [scarf, rock, rock2];
    while (!scarf.done) stepRun(state, RUN.step);
    expect(state.scarf).toBe(true);
    expect(kkamiArt(kkamiPose(state), true)).not.toEqual(
      kkamiArt(kkamiPose(state)),
    );
    while (!rock.done) stepRun(state, RUN.step);
    const energy = state.energy;
    expect(state.scarf).toBe(false);
    expect(state.bumps).toBe(0);
    expect(state.speed).toBe(cruise(state));
    stepRun(state, 0.3);
    expect(state.energy).toBeGreaterThan(energy - 0.02);
    // Without it, the next bump hurts as before.
    while (!rock2.done) stepRun(state, RUN.step);
    expect(state.bumps).toBe(1);
    expect(state.energy).toBeLessThan(energy - TUNING.hit + 0.01);
  });

  it("개울: 그냥 달리면 물에 빠지고, 징검돌을 디디거나 2단 점프면 건넘", () => {
    const cross = (how: "run" | "stone" | "double") => {
      const state = createRun(2, { ...TUNING, gain: 0 }, 2);
      state.course.end = Infinity;
      state.things = [{ id: 1, kind: "stream", x: 900, lift: 0, done: false }];
      let pressed = 0;
      while (state.distance < 1300) {
        if (how === "stone") pilot(state);
        else if (how === "double") {
          const ahead = 900 + 6 - pawX(state);
          if (pressed === 0 && ahead < 60) {
            jump(state);
            pressed = 1;
          } else if (pressed === 1 && state.vy > -80) {
            jump(state);
            pressed = 2;
          }
        }
        stepRun(state, RUN.step);
      }
      return state.bumps;
    };
    expect(cross("run")).toBe(1);
    expect(cross("stone")).toBe(0);
    expect(cross("double")).toBe(0);
  });

  it("맨홀 김: 뿜을 때만 부딪히고, 멈췄을 땐 그냥 지나가고, 뿜어도 뛰어넘으면 됨", () => {
    // Run up to a manhole so Kkami reaches it at a chosen point of its beat.
    const pass = (beatOnArrival: number, leap: boolean) => {
      const state = createRun(2, { ...TUNING, gain: 0 }, 3);
      state.course.end = Infinity;
      const steam: Thing = {
        id: 4,
        kind: "steam",
        x: 900,
        lift: 0,
        done: false,
      };
      state.things = [steam];
      const arrive = (900 - (RUN.kkamiX + 84)) / state.speed;
      state.t = beatOnArrival - (steamBeat(state, steam) - state.t) - arrive;
      let jumped = false;
      while (state.distance < 1100) {
        if (leap && !jumped && 900 - (state.distance + RUN.kkamiX + 84) < 50) {
          jump(state);
          jumped = true;
        }
        stepRun(state, RUN.step);
      }
      return state.bumps;
    };
    const quiet = STEAM.on + (STEAM.period - STEAM.on) / 2 - 0.05;
    const puffing = 0.2;
    expect(pass(quiet, false)).toBe(0);
    expect(pass(puffing, false)).toBe(1);
    expect(pass(puffing, true)).toBe(0);
  });

  it("얼음판: 부딪히지 않고, 위에선 빨라져 미끄러지고, 점프가 더 멀리 감", () => {
    const run = (withIce: boolean) => {
      const state = createRun(2, { ...TUNING, gain: 0 }, 4);
      state.course.end = Infinity;
      state.things = withIce
        ? [{ id: 1, kind: "ice", x: 300, lift: 0, done: false }]
        : [];
      // Onto the ice, then jump from it.
      while (pawX(state) < 300 + 200) stepRun(state, RUN.step);
      const speed = state.speed;
      const pose = kkamiPose(state);
      jump(state);
      const from = state.distance;
      stepRun(state, RUN.step);
      while (state.y < 0) stepRun(state, RUN.step);
      return { speed, pose, leap: state.distance - from, bumps: state.bumps };
    };
    const plain = run(false);
    const icy = run(true);
    expect(icy.bumps).toBe(0);
    expect(icy.speed).toBeCloseTo(plain.speed * ICE.boost, 0);
    expect(icy.pose).toBe("run0");
    expect(icy.leap).toBeGreaterThan(plain.leap * 1.2);
  });

  it("얼음 틈은 개울처럼: 그냥 달리면 빠지고 2단 점프로 건넘", () => {
    const go = (leap: boolean) => {
      const state = createRun(2, { ...TUNING, gain: 0 }, 4);
      state.course.end = Infinity;
      state.things = [{ id: 1, kind: "crack", x: 900, lift: 0, done: false }];
      let pressed = 0;
      while (state.distance < 1300) {
        const ahead = 900 + 6 - pawX(state);
        if (leap && pressed === 0 && ahead < 60) {
          jump(state);
          pressed = 1;
        } else if (leap && pressed === 1 && state.vy > -80) {
          jump(state);
          pressed = 2;
        }
        stepRun(state, RUN.step);
      }
      return state.bumps;
    };
    expect(go(false)).toBe(1);
    expect(go(true)).toBe(0);
  });

  it("넓은 개울은 끝까지 화면을 지나간 뒤에야 지워짐", () => {
    const state = createRun(2, { ...TUNING, gain: 0 }, 2);
    state.course.end = Infinity;
    const stream: Thing = {
      id: 1,
      kind: "stream",
      x: 400,
      lift: 0,
      done: false,
    };
    state.things = [stream];
    const width = artSize(OBSTACLE_ART.stream).width;
    // Its left edge is well off the screen, its right part still on it.
    state.distance = stream.x + RUN.behind + 40;
    state.y = -200;
    stepRun(state, RUN.step);
    expect(stream.x + width).toBeGreaterThan(state.distance);
    expect(state.things).toContain(stream);
    state.distance = stream.x + width + RUN.behind + 10;
    stepRun(state, RUN.step);
    expect(state.things).not.toContain(stream);
  });

  it("토마토 타이머는 실제 시간 3초 동안 모든 걸 느리게", () => {
    const go = (tomato: boolean) => {
      const state = createRun(2, { ...TUNING, gain: 0 });
      state.course.end = Infinity;
      state.things = tomato
        ? [{ id: 1, kind: "tomato", x: 150, lift: 40, done: false }]
        : [];
      stepRun(state, 0.3);
      const from = state.distance;
      stepRun(state, 1);
      return { state, moved: state.distance - from };
    };
    const fast = go(false);
    const slow = go(true);
    expect(slow.state.slow).toBeGreaterThan(0);
    expect(slow.moved).toBeLessThan(fast.moved * 0.7);
    expect(slow.moved).toBeGreaterThan(fast.moved * SLOW.rate * 0.9);
    stepRun(slow.state, SLOW.time);
    expect(slow.state.slow).toBe(0);
  });

  it("발자국 도장은 한 번 점프로는 안 닿고 2단 점프로 닿음", () => {
    const reach = (double: boolean) => {
      const state = createRun(2, { ...TUNING, gain: 0 });
      state.course.end = Infinity;
      state.things = [
        { id: 1, kind: "stamp", x: 600, lift: STAMP_LIFT, done: false },
      ];
      let phase = 0;
      while (state.t < 4) {
        const ahead = 600 - (state.distance + RUN.kkamiX + 84);
        if (phase === 0 && ahead < 90) {
          jump(state);
          phase = 1;
        } else if (double && phase === 1 && state.vy > -60) {
          jump(state);
          phase = 2;
        }
        stepRun(state, RUN.step);
      }
      return state.stamps;
    };
    expect(reach(false)).toBe(0);
    expect(reach(true)).toBe(1);
  });
});

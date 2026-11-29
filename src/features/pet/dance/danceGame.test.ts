import { describe, expect, it } from "vitest";
import {
  accuracy,
  advance,
  createDance,
  danceOver,
  FEVER_AT,
  grade,
  poseAt,
  POINTS,
  press,
  release,
  specialFor,
  DANCE_FINDS_MAX,
  findsFor,
  HEALTH,
  HEALTH_MAX,
  TUNING,
} from "./danceGame";
import { DANCE_POSES, DOG_FLOOR, kkamiBoxes } from "./danceKkami";
import { turnVariation } from "./danceScore";
import { beatTime, timeBeat, timedChart, type DanceSong } from "./danceSong";
import {
  CLASSIC_IDS,
  CLASSICS,
  DANCE_SONGS,
  pickSong,
  RECENT_SONGS,
} from "./danceSongs";

const song = (chart: DanceSong["chart"], bpm = 120): DanceSong => ({
  id: "t",
  title: "t",
  meter: 2,
  tempo: [{ beat: 0, bpm }],
  length: 40,
  music: { lead: [], bass: [], chords: [], drums: [] },
  chart,
});

describe("박자표", () => {
  it("박과 초를 오가고, 빠르기가 바뀌면 그 뒤로 빨라짐", () => {
    const tempo = [
      { beat: 0, bpm: 120 },
      { beat: 8, bpm: 240 },
    ];
    expect(beatTime(tempo, 4)).toBeCloseTo(2);
    expect(beatTime(tempo, 8)).toBeCloseTo(4);
    expect(beatTime(tempo, 12)).toBeCloseTo(5);
    for (const beat of [0, 3, 8, 11.5])
      expect(timeBeat(tempo, beatTime(tempo, beat))).toBeCloseTo(beat);
  });

  it("악보는 시간 순서, 길게 누르기는 끝 시간이 있음", () => {
    const notes = timedChart(
      song([
        { beat: 2, lane: 1, hold: 2 },
        { beat: 1, lane: 0 },
      ]),
    );
    expect(notes.map((n) => n.beat)).toEqual([1, 2]);
    expect(notes[0].end).toBeNull();
    expect(notes[1].end).toBeCloseTo(2);
  });

  it("곡마다 화살표는 네 줄 안이고 곡 길이 안에 있음", () => {
    for (const s of DANCE_SONGS)
      for (const note of s.chart) {
        expect([0, 1, 2, 3]).toContain(note.lane);
        expect(note.beat + (note.hold ?? 0)).toBeLessThanOrEqual(s.length);
      }
  });
});

describe("판정", () => {
  it("완벽 ±80ms, 좋아요 ±150ms, 그 밖은 아무 일도 없음", () => {
    const state = createDance(
      song([
        { beat: 2, lane: 0 },
        { beat: 4, lane: 0 },
        { beat: 6, lane: 0 },
      ]),
    );
    expect(TUNING).toEqual({ perfect: 0.08, good: 0.15 });
    expect(press(state, 0, 1 + TUNING.perfect - 0.01)).toBe("perfect");
    expect(press(state, 0, 2 + TUNING.good - 0.01)).toBe("good");
    expect(press(state, 0, 2.5)).toBeNull();
    expect(state.counts).toEqual({ perfect: 1, good: 1, miss: 0 });
    expect(state.score).toBe(POINTS.perfect + POINTS.good);
  });

  it("다른 줄을 누르면 맞지 않고, 지나간 화살표는 놓침으로 콤보가 끊김", () => {
    const state = createDance(
      song([
        { beat: 2, lane: 0 },
        { beat: 4, lane: 1 },
      ]),
    );
    expect(press(state, 1, 1)).toBeNull();
    advance(state, 1 + TUNING.good + 0.01);
    expect(state.counts.miss).toBe(1);
    expect(state.combo).toBe(0);
    expect(poseAt(state, 1.15).pose).toBe("miss");
  });

  it("같은 박의 두 화살표는 함께 만세", () => {
    const state = createDance(
      song([
        { beat: 2, lane: 0 },
        { beat: 2, lane: 1 },
      ]),
    );
    press(state, 0, 1);
    press(state, 1, 1.01);
    expect(state.combo).toBe(2);
    expect(poseAt(state, 1.1).pose).toBe("banzai");
  });

  it("길게: 끝까지 누르면 보너스, 일찍 떼면 콤보가 끊김", () => {
    const held = createDance(song([{ beat: 2, lane: 2, hold: 2 }]));
    press(held, 2, 1);
    expect(poseAt(held, 1.5).pose).toBe("hold");
    advance(held, 2.01);
    expect(held.holds.done).toBe(1);
    expect(held.score).toBe(POINTS.perfect + POINTS.hold);

    const early = createDance(song([{ beat: 2, lane: 2, hold: 2 }]));
    press(early, 2, 1);
    release(early, 2, 1.4);
    expect(early.holds.broken).toBe(1);
    expect(early.combo).toBe(0);
  });

  it("끝 바로 앞에서 떼도 끝까지 누른 것으로 침", () => {
    const state = createDance(song([{ beat: 2, lane: 2, hold: 2 }]));
    press(state, 2, 1);
    release(state, 2, 2 - TUNING.good / 2);
    expect(state.holds.done).toBe(1);
  });
});

describe("콤보 특수 동작과 피버", () => {
  const many = (n: number) =>
    song(
      Array.from({ length: n }, (_, i) => ({
        beat: i + 1,
        lane: (i % 4) as 0,
      })),
    );

  it("10 빙글빙글, 20 공중제비, 30 피버, 40 빙글빙글", () => {
    expect([10, 20, 30, 40, 50].map(specialFor)).toEqual([
      "spin",
      "flip",
      "fever",
      "spin",
      "flip",
    ]);
    const state = createDance(many(31));
    for (let i = 0; i < FEVER_AT; i++)
      press(state, (i % 4) as 0, (i + 1) * 0.5);
    expect(state.fever).toBe(true);
    expect(state.special?.kind).toBe("fever");
    expect(poseAt(state, FEVER_AT * 0.5 + 0.1).pose).toBe("fever");
    advance(state, 31 * 0.5 + 0.2);
    expect(state.fever).toBe(false);
  });

  it("특수 동작 중에 다음 화살표를 맞추면 그 동작이 먼저", () => {
    const state = createDance(many(11));
    for (let i = 0; i < 10; i++) press(state, (i % 4) as 0, (i + 1) * 0.5);
    expect(poseAt(state, 5.1).pose).toBe("spin");
    press(state, 2, 5.5);
    expect(["crouch", "jump"]).toContain(poseAt(state, 5.52).pose);
  });
});

describe("결과", () => {
  it("정확도로 등급, 모든 화살표가 판정되고 곡이 끝나면 끝", () => {
    const state = createDance(
      song([
        { beat: 2, lane: 0 },
        { beat: 4, lane: 1 },
      ]),
    );
    press(state, 0, 1);
    press(state, 1, 2 + TUNING.perfect + 0.02);
    expect(accuracy(state)).toBeCloseTo(0.75);
    expect(grade(state)).toBe("B");
    expect(danceOver(state, 3)).toBe(false);
    advance(state, 20);
    expect(danceOver(state, 20)).toBe(true);
  });

  it("곡마다 다 맞추면 S, 최고 콤보는 화살표 수", () => {
    for (const s of DANCE_SONGS) {
      const state = createDance(s);
      for (const note of state.notes) {
        press(state, note.lane, note.time);
        if (note.end !== null) {
          advance(state, note.end);
          release(state, note.lane, note.end);
        }
      }
      advance(state, state.end);
      expect(grade(state), s.title).toBe("S");
      expect(state.maxCombo, s.title).toBe(state.notes.length);
    }
  });
});

describe("까미 자세", () => {
  it("모든 자세가 그려지고, 앞발을 들면 바닥의 그 앞발이 사라짐", () => {
    const pawsOnFloor = (pose: (typeof DANCE_POSES)[number]) =>
      kkamiBoxes(pose).filter(
        ([x, y, w, h]) => y + h === DOG_FLOOR && x > -44 && x + w < 44,
      ).length;
    for (const pose of DANCE_POSES)
      expect(kkamiBoxes(pose).length).toBeGreaterThan(40);
    expect(pawsOnFloor("idle")).toBeGreaterThan(0);
    expect(pawsOnFloor("banzai")).toBe(0);
    expect(pawsOnFloor("hold")).toBeLessThan(pawsOnFloor("idle"));
  });
});

describe("클래식 10곡", () => {
  it("10곡, 곡마다 30~45초, 화살표는 보통 빠르기(1초에 3.5개 아래)", () => {
    expect(CLASSICS).toHaveLength(10);
    expect(new Set(CLASSICS.map((s) => s.id)).size).toBe(10);
    for (const s of CLASSICS) {
      const seconds = beatTime(s.tempo, s.length);
      expect(seconds, s.title).toBeGreaterThan(30);
      expect(seconds, s.title).toBeLessThan(46);
      expect(s.chart.length / seconds, s.title).toBeLessThan(3.5);
    }
  });

  it("길게 누르는 동안엔 다른 화살표가 없고, 화살표 사이는 0.16초 넘게 떨어짐", () => {
    for (const s of CLASSICS) {
      const notes = timedChart(s);
      for (const note of notes) {
        if (note.end === null) continue;
        const inside = notes.filter(
          (n) => n !== note && n.time > note.time + 1e-6 && n.time < note.end!,
        );
        expect(inside, s.title).toEqual([]);
      }
      const times = [...new Set(notes.map((n) => n.time))];
      for (let i = 1; i < times.length; i++)
        expect(times[i] - times[i - 1], s.title).toBeGreaterThan(0.16);
    }
  });

  it("무작위로 고르되 최근 3판에 나온 곡은 빼고 고름", () => {
    const recent = CLASSICS.slice(0, RECENT_SONGS).map((s) => s.id);
    for (let k = 0; k < 20; k++) {
      const picked = pickSong(recent, () => k / 20);
      expect(recent).not.toContain(picked.id);
    }
    // Older than the last three may come again.
    const older = [CLASSICS[9].id, ...recent];
    const all = new Set(
      Array.from({ length: 10 }, (_, k) => pickSong(older, () => k / 10).id),
    );
    expect(all.has(CLASSICS[9].id)).toBe(true);
  });

  it("변주는 한 음을 16분음표 넷(음·윗음·음·반음 아래)으로 바꿈", () => {
    expect(turnVariation("C5:4 G5:8", 4)).toBe(
      "C5:1 D5:1 C5:1 B4:1 G5:1 A5:1 G5:1 F#5:1 G5:4",
    );
  });
});

describe("체력", () => {
  const many = (n: number) =>
    song(
      Array.from({ length: n }, (_, i) => ({
        beat: i + 1,
        lane: (i % 4) as 0,
      })),
    );

  it("가득 찬 채 시작해서 놓치면 줄고, 맞추면 차오르되 가득 넘게는 안 참", () => {
    const state = createDance(many(4));
    expect(state.health).toBe(HEALTH_MAX);
    press(state, 0, 0.5);
    expect(state.health).toBe(HEALTH_MAX);
    advance(state, 1 + TUNING.good + 0.01);
    expect(state.health).toBe(HEALTH_MAX - HEALTH.miss);
    press(state, 2, 1.5);
    press(state, 3, 2.08);
    expect(state.health).toBe(
      HEALTH_MAX - HEALTH.miss + HEALTH.perfect + HEALTH.good,
    );
  });

  it("길게: 끝까지 누르면 차고, 일찍 떼면 놓친 만큼 줄어듦", () => {
    const held = createDance(song([{ beat: 2, lane: 2, hold: 2 }]));
    held.health = 50;
    press(held, 2, 1);
    advance(held, 2.01);
    expect(held.health).toBe(50 + HEALTH.perfect + HEALTH.hold);
    const early = createDance(song([{ beat: 2, lane: 2, hold: 2 }]));
    early.health = 50;
    press(early, 2, 1);
    release(early, 2, 1.4);
    expect(early.health).toBe(50 + HEALTH.perfect - HEALTH.miss);
  });

  it("다 떨어지면 그 자리에서 끝: 더 판정하지 않고 까미는 비틀", () => {
    const state = createDance(many(20));
    advance(state, 10 * 0.5 + TUNING.good + 0.01);
    expect(state.health).toBe(0);
    expect(state.failed).toBeCloseTo(5 + TUNING.good);
    expect(danceOver(state, 5.2)).toBe(true);
    expect(press(state, 2, 5.5)).toBeNull();
    advance(state, 9);
    expect(state.counts.miss).toBe(HEALTH_MAX / HEALTH.miss);
    expect(poseAt(state, 9).pose).toBe("miss");
  });

  it("0이면 끝을 끄면 0에서 곡 끝까지 계속함", () => {
    const state = createDance(many(20), TUNING, { ...HEALTH, fail: false });
    advance(state, 20);
    expect(state.health).toBe(0);
    expect(state.failed).toBeNull();
    expect(state.counts.miss).toBe(20);
  });
});

describe("보상 (I-078)", () => {
  it("끝까지 추면 남은 체력 20%마다 기본 재료 하나, 다 떨어지면 없음", () => {
    expect(DANCE_FINDS_MAX).toBe(5);
    expect(
      [100, 81, 80, 61, 60, 41, 40, 21, 20, 1, 0.4, 0].map(findsFor),
    ).toEqual([5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 0]);
  });

  it("곡 이름은 열 곡 모두 문구에 있음 (id 순서 그대로)", () => {
    expect(CLASSICS.map((s) => s.id)).toEqual([...CLASSIC_IDS]);
  });
});

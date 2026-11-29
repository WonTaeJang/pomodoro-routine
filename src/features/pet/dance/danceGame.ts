// 댄스 스텝 (I-078) 한 판의 계산: 화살표 판정(완벽·좋아요·놓침), 길게 누르기, 콤보와 특수 동작,
// 피버, 점수와 등급, 체력(놓치면 줄고 맞추면 차오름, 다 떨어지면 끝). 화면·소리와 따로 두어
// 테스트로 확인함. 시간은 곡 시작(0박)부터의 초.

import {
  beatTime,
  timedChart,
  type DanceSong,
  type Lane,
  type TimedNote,
} from "./danceSong";

export type Judgement = "perfect" | "good" | "miss";

/** Timing windows (seconds either side of the beat). Wide on purpose: a casual pet game. */
export type DanceTuning = { perfect: number; good: number };
export const TUNING: DanceTuning = { perfect: 0.08, good: 0.15 };

export const POINTS = { perfect: 100, good: 50, hold: 50 } as const;
/** Every this many in a row, a special move; the fever starts at FEVER_AT. */
export const SPECIAL_EVERY = 10;
export const FEVER_AT = 30;
/** How long a special move or a hit pose shows (s). */
const SPECIAL_TIME = 0.75;
const HIT_TIME = 0.32;
/** Two hits this close (s) count as one move with both lanes. */
const CHORD_GAP = 0.06;

/**
 * Health, out of HEALTH_MAX, full at the start: a miss (or a hold let go
 * early) takes `miss` away, a hit gives some back, a hold kept to the end too.
 * At 0 the dance is over if `fail` (otherwise it only shows).
 */
export type HealthRule = {
  miss: number;
  perfect: number;
  good: number;
  hold: number;
  fail: boolean;
};
export const HEALTH_MAX = 100;
/** Most walk finds a dance brings (one a fifth of health left). */
export const DANCE_FINDS_MAX = 5;
export const HEALTH: HealthRule = {
  miss: 10,
  perfect: 2,
  good: 1,
  hold: 2,
  fail: true,
};

export type SpecialKind = "spin" | "flip" | "fever";
/** The special move for reaching this combo (a multiple of SPECIAL_EVERY). */
export function specialFor(combo: number): SpecialKind {
  if (combo === FEVER_AT) return "fever";
  // Spin and flip take turns, the fever left out: 10 spin, 20 flip, 40 spin, 50 flip…
  const k = combo / SPECIAL_EVERY;
  const turn = combo > FEVER_AT ? k - 1 : k;
  return turn % 2 === 1 ? "spin" : "flip";
}

type NoteState = {
  judgement: Judgement | null;
  /** How early (-) or late (+) it was hit, in seconds. */
  offset: number | null;
  /** A hold: held to the end, let go too soon, or still held. */
  hold: "held" | "done" | "broken" | null;
};

export type HitEvent = {
  time: number;
  lanes: Lane[];
  judgement: Judgement;
  offset: number | null;
};

export type DanceState = {
  song: DanceSong;
  notes: TimedNote[];
  marks: NoteState[];
  /** The first note not yet judged. */
  next: number;
  /** Pads down now. */
  down: [boolean, boolean, boolean, boolean];
  combo: number;
  maxCombo: number;
  score: number;
  counts: Record<Judgement, number>;
  holds: { done: number; broken: number };
  fever: boolean;
  /** The last judgement, for the pose and the word over Kkami. */
  last: HitEvent | null;
  special: { kind: SpecialKind; time: number } | null;
  tune: DanceTuning;
  /** When the song is over (s). */
  end: number;
  /** 0 to HEALTH_MAX. */
  health: number;
  healthRule: HealthRule;
  /** When health ran out (s), which ends the dance. */
  failed: number | null;
};

export function createDance(
  song: DanceSong,
  tune = TUNING,
  healthRule = HEALTH,
): DanceState {
  const notes = timedChart(song);
  return {
    song,
    notes,
    marks: notes.map(() => ({ judgement: null, offset: null, hold: null })),
    next: 0,
    down: [false, false, false, false],
    combo: 0,
    maxCombo: 0,
    score: 0,
    counts: { perfect: 0, good: 0, miss: 0 },
    holds: { done: 0, broken: 0 },
    fever: false,
    last: null,
    special: null,
    tune,
    end: beatTime(song.tempo, song.length),
    health: HEALTH_MAX,
    healthRule,
    failed: null,
  };
}

function heal(state: DanceState, amount: number) {
  state.health = Math.min(HEALTH_MAX, state.health + amount);
}

function landed(state: DanceState, time: number) {
  state.combo++;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  if (state.combo % SPECIAL_EVERY === 0) {
    const kind = specialFor(state.combo);
    state.special = { kind, time };
    if (kind === "fever") state.fever = true;
  }
}

/** A miss or a hold let go: the combo breaks and health drops (to the end, maybe). */
function broke(state: DanceState, time: number) {
  state.combo = 0;
  state.fever = false;
  state.special = null;
  state.health = Math.max(0, state.health - state.healthRule.miss);
  if (state.health === 0 && state.healthRule.fail && state.failed === null)
    state.failed = time;
}

/** Score a judged note and remember it for the pose. */
function judge(
  state: DanceState,
  index: number,
  judgement: Judgement,
  offset: number | null,
  time: number,
) {
  const note = state.notes[index];
  const mark = state.marks[index];
  mark.judgement = judgement;
  mark.offset = offset;
  state.counts[judgement]++;
  if (judgement === "miss") {
    broke(state, time);
    if (note.end !== null) mark.hold = "broken";
  } else {
    state.score += POINTS[judgement];
    heal(state, state.healthRule[judgement]);
    landed(state, time);
    if (note.end !== null) mark.hold = "held";
  }
  // Two lanes on the same beat show as one move (both lanes).
  const last = state.last;
  if (
    last &&
    last.judgement !== "miss" &&
    judgement !== "miss" &&
    Math.abs(last.time - time) < CHORD_GAP &&
    !last.lanes.includes(note.lane)
  )
    last.lanes.push(note.lane);
  else state.last = { time, lanes: [note.lane], judgement, offset };
  while (state.next < state.notes.length && state.marks[state.next].judgement)
    state.next++;
}

/**
 * A pad goes down at `time` (already corrected for delay): the nearest
 * unjudged arrow in that lane within the good window is hit. A press with
 * nothing near does nothing (no penalty).
 */
export function press(state: DanceState, lane: Lane, time: number) {
  state.down[lane] = true;
  if (state.failed !== null) return null;
  let best = -1;
  let bestGap = Infinity;
  for (let i = state.next; i < state.notes.length; i++) {
    const note = state.notes[i];
    if (note.time - time > state.tune.good) break;
    if (note.lane !== lane || state.marks[i].judgement) continue;
    const gap = Math.abs(note.time - time);
    if (gap <= state.tune.good && gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  }
  if (best < 0) return null;
  const offset = time - state.notes[best].time;
  const judgement: Judgement =
    Math.abs(offset) <= state.tune.perfect ? "perfect" : "good";
  judge(state, best, judgement, offset, time);
  return judgement;
}

/** A pad comes up: a hold let go well before its end breaks. */
export function release(state: DanceState, lane: Lane, time: number) {
  state.down[lane] = false;
  if (state.failed !== null) return;
  state.marks.forEach((mark, i) => {
    const note = state.notes[i];
    if (mark.hold !== "held" || note.lane !== lane || note.end === null) return;
    if (time < note.end - state.tune.good) {
      mark.hold = "broken";
      state.holds.broken++;
      broke(state, time);
      state.last = { time, lanes: [lane], judgement: "miss", offset: null };
    } else finishHold(state, i);
  });
}

function finishHold(state: DanceState, index: number) {
  state.marks[index].hold = "done";
  state.holds.done++;
  state.score += POINTS.hold;
  heal(state, state.healthRule.hold);
}

/**
 * Move the song on to `time`: arrows that went by unpressed are missed, and
 * holds still held at their end are done. Nothing moves once health ran out.
 */
export function advance(state: DanceState, time: number) {
  for (let i = state.next; i < state.notes.length; i++) {
    if (state.failed !== null) return;
    const note = state.notes[i];
    const late = note.time + state.tune.good;
    if (late >= time) break;
    if (!state.marks[i].judgement) judge(state, i, "miss", null, late);
  }
  if (state.failed !== null) return;
  state.marks.forEach((mark, i) => {
    const end = state.notes[i].end;
    if (mark.hold === "held" && end !== null && time >= end)
      finishHold(state, i);
  });
}

/**
 * Walk finds for health left at the end (I-078): one for every 20% begun,
 * 81–100% five down to 1–20% one, none once it ran out.
 */
export const findsFor = (health: number) =>
  health <= 0
    ? 0
    : Math.min(
        DANCE_FINDS_MAX,
        Math.ceil(health / (HEALTH_MAX / DANCE_FINDS_MAX) - 1e-9),
      );

/** The song is over (every arrow judged by then), or health ran out. */
export const danceOver = (state: DanceState, time: number) =>
  state.failed !== null ||
  (time >= state.end && state.next >= state.notes.length);

/** Hits over the arrows judged so far (all of them at the end), a good counting half. */
export function accuracy(state: DanceState) {
  const { perfect, good, miss } = state.counts;
  const total = perfect + good + miss;
  if (!total) return 1;
  return (perfect + good / 2) / total;
}

export type Grade = "S" | "A" | "B" | "C";
export function grade(state: DanceState): Grade {
  const a = accuracy(state);
  return a >= 0.95 ? "S" : a >= 0.85 ? "A" : a >= 0.7 ? "B" : "C";
}

// --- Kkami's pose ---------------------------------------------------------------
export type DancePose =
  | "idle"
  | "ready"
  | "left"
  | "right"
  | "crouch"
  | "jump"
  | "land"
  | "sit"
  | "banzai"
  | "hold"
  | "miss"
  | "spin"
  | "flip"
  | "fever";
/** A pose and how it is turned: squashed sideways (spin) or a quarter turn (flip). */
export type PoseFrame = { pose: DancePose; scaleX?: number; turn?: number };

const SPIN = [1, 0.5, 0.15, -0.5, -1, 0.5];

/** What Kkami does at `time`: a special move, the last hit's move, a hold, or idle. */
export function poseAt(state: DanceState, time: number): PoseFrame {
  if (state.failed !== null) return { pose: "miss" };
  const holding = state.marks.some((mark, i) => {
    const end = state.notes[i].end;
    return mark.hold === "held" && end !== null && time < end;
  });
  const { last, special } = state;
  const sinceHit = last ? time - last.time : Infinity;
  const sinceSpecial = special ? time - special.time : Infinity;
  // A special move plays until the next hit takes over.
  if (
    special &&
    sinceSpecial < SPECIAL_TIME &&
    sinceSpecial <= sinceHit + 1e-6
  ) {
    if (special.kind === "spin")
      return {
        pose: "spin",
        scaleX: SPIN[Math.floor(sinceSpecial / 0.07) % SPIN.length],
      };
    if (special.kind === "flip") {
      const k = Math.floor(sinceSpecial / 0.09);
      return k < 1
        ? { pose: "crouch" }
        : k < 5
          ? { pose: "flip", turn: k - 1 }
          : { pose: "land" };
    }
    return { pose: "fever" };
  }
  if (holding) return { pose: "hold" };
  if (last && sinceHit < HIT_TIME) {
    if (last.judgement === "miss") return { pose: "miss" };
    if (last.lanes.length > 1) return { pose: "banzai" };
    const lane = last.lanes[0];
    if (lane === 2)
      return {
        pose: sinceHit < 0.05 ? "crouch" : sinceHit < 0.22 ? "jump" : "land",
      };
    if (lane === 3) return { pose: "sit" };
    return { pose: sinceHit < 0.04 ? "ready" : lane === 0 ? "left" : "right" };
  }
  if (state.fever) return { pose: "fever" };
  return { pose: "idle" };
}

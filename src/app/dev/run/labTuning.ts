// 테스트 페이지 조절판의 값들: 화면에 보이는 단위와 게임 값(RunTuning) 사이 변환, 설정 복사 글.
import { TUNING, type RunTuning } from "@/features/pet/run/runGame";

export type TuneSpec = {
  key: keyof RunTuning;
  label: string;
  /** Shown value = game value × scale. */
  scale: number;
  min: number;
  max: number;
  step: number;
  unit: string;
};

export const TUNE_GROUPS: { title: string; specs: TuneSpec[] }[] = [
  {
    title: "달리기",
    specs: [
      {
        key: "start",
        label: "출발 속도",
        scale: 1,
        min: 120,
        max: 420,
        step: 10,
        unit: "px/초",
      },
      {
        key: "max",
        label: "최고 속도",
        scale: 1,
        min: 200,
        max: 560,
        step: 10,
        unit: "px/초",
      },
      {
        key: "gain",
        label: "빨라지는 정도",
        scale: 1,
        min: 0,
        max: 15,
        step: 1,
        unit: "px/초²",
      },
    ],
  },
  {
    title: "점프",
    specs: [
      {
        key: "jump",
        label: "점프 힘",
        scale: 1,
        min: 300,
        max: 700,
        step: 10,
        unit: "px/초",
      },
      {
        key: "gravity",
        label: "올라갈 때 당기는 힘",
        scale: 1,
        min: 800,
        max: 3000,
        step: 50,
        unit: "px/초²",
      },
      {
        key: "fall",
        label: "떨어질 때 당기는 힘",
        scale: 1,
        min: 800,
        max: 4000,
        step: 50,
        unit: "px/초²",
      },
      {
        key: "doubleJump",
        label: "2단 점프 힘",
        scale: 1,
        min: 200,
        max: 700,
        step: 10,
        unit: "px/초",
      },
    ],
  },
  {
    title: "부딪힘과 힘",
    specs: [
      {
        key: "graze",
        label: "봐주는 스침",
        scale: 1,
        min: 0,
        max: 6,
        step: 1,
        unit: "px",
      },
      {
        key: "hit",
        label: "부딪히면 줄어드는 힘",
        scale: 100,
        min: 0,
        max: 50,
        step: 5,
        unit: "%",
      },
      {
        key: "slow",
        label: "부딪히면 남는 속도",
        scale: 100,
        min: 10,
        max: 100,
        step: 5,
        unit: "%",
      },
      {
        key: "snack",
        label: "간식이 채우는 힘",
        scale: 100,
        min: 0,
        max: 60,
        step: 5,
        unit: "%",
      },
      {
        key: "drain",
        label: "힘이 줄어드는 빠르기",
        scale: 1000,
        min: 0,
        max: 80,
        step: 5,
        unit: "‰/초",
      },
      {
        key: "tire",
        label: "갈수록 더 빨리 줄어드는 정도",
        scale: 10000,
        min: 0,
        max: 30,
        step: 1,
        unit: "‱/초²",
      },
    ],
  },
];
const SPECS = TUNE_GROUPS.flatMap((group) => group.specs);

/** What the slider shows (rounded off float noise). */
export const shown = (spec: TuneSpec, tune: RunTuning) =>
  Math.round(tune[spec.key] * spec.scale * 100) / 100;

export const withShown = (
  tune: RunTuning,
  spec: TuneSpec,
  value: number,
): RunTuning => ({ ...tune, [spec.key]: value / spec.scale });

/** The changes from the game's values, ready to paste back into a request. */
export function tuningText(tune: RunTuning): string {
  const changed = SPECS.filter(
    (spec) => shown(spec, tune) !== shown(spec, TUNING),
  );
  if (changed.length === 0) return "장애물 달리기 설정: 기본값 그대로예요.";
  return [
    "장애물 달리기 설정 (바꾼 값)",
    ...changed.map(
      (spec) =>
        `- ${spec.label}: ${shown(spec, TUNING)} → ${shown(spec, tune)} ${spec.unit} (${spec.key}: ${TUNING[spec.key]} → ${+tune[spec.key].toPrecision(6)})`,
    ),
  ].join("\n");
}

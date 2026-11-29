// 장애물 달리기 단계 (I-080): 한 판은 1단계부터 쉬지 않고 이어 달림. 단계마다 배경과
// 장애물이 다르고, 단계 끝 문 앞의 밥그릇이 힘을 다 채움. 마지막 단계 끝엔 골인.
// 한 단계는 20초쯤: 힘을 채우는 먹이는 단계마다 정해진 자리에 1~2개뿐. 단계마다 발자국
// 도장 하나가 숨어 있고, 하나를 주울 때마다 별 하나 (한 판에 최대 다섯 개).
import type { FoodKind, ObstacleKind, TreatKind } from "./runArt";

export type StageId = 1 | 2 | 3 | 4 | 5;
export type Level = 1 | 2 | 3;
export type Scenery = "park" | "beach" | "forest" | "night" | "snow";

export type Chunk = {
  id: string;
  level: Level;
  length: number;
  obstacles: readonly { kind: ObstacleKind; at: number }[];
  /** Rows of biscuits along the path. */
  lines?: readonly { at: number; count: number }[];
  /** Treats at these spots (`lift` above the path). */
  treats?: readonly { kind: TreatKind; at: number; lift: number }[];
};

/** How often a level comes up: none before `from`, all of `most` by `full` (0 to 1 along the stage). */
type Ramp = readonly [from: number, full: number, most: number];

export type Stage = {
  id: StageId;
  scenery: Scenery;
  /** The stage's colour: its gate banner and its part of the progress bar. */
  accent: string;
  /** From the stage's start to where its gate piece begins (world units). */
  length: number;
  /** Speed: TUNING's start and top speed times this. */
  pace: number;
  /** Energy drain: TUNING's times this. */
  drain: number;
  /** The food that fills the energy bar, and where along the stage it comes (0 to 1). */
  food: FoodKind;
  foodAt: readonly number[];
  /** One more food high over a hard obstacle: worth the risk (0 to 1 along the stage). */
  riskyFoodAt: readonly number[];
  riskyOver: ObstacleKind;
  /** Tomato timers, scarves and the stage's paw stamp, its star (0 to 1 along the stage). */
  tomatoAt: readonly number[];
  scarfAt: readonly number[];
  stampAt: readonly number[];
  /** What the stamp hangs over (a low one: the stamp needs a second jump). */
  stampOver: ObstacleKind;
  /** The first stretch (world units): single, low obstacles only. */
  warmUp: number;
  /** Pieces for the warm-up (the easy ones if not given). */
  gentle?: readonly Chunk[];
  easy: readonly Chunk[];
  normal: readonly Chunk[];
  hard: readonly Chunk[];
  normalRamp: Ramp;
  hardRamp: Ramp;
};

const one = (
  id: string,
  kind: ObstacleKind,
  at: number,
  length: number,
  level: Level = 1,
): Chunk => ({
  id,
  level,
  length,
  obstacles: [{ kind, at }],
});
const two = (
  id: string,
  level: Level,
  length: number,
  [a, at]: [ObstacleKind, number],
  [b, bt]: [ObstacleKind, number],
): Chunk => ({
  id,
  level,
  length,
  obstacles: [
    { kind: a, at },
    { kind: b, at: bt },
  ],
});

// --- 1단계 공원 --------------------------------------------------------------
const PARK_EASY: readonly Chunk[] = [
  {
    id: "rest",
    level: 1,
    length: 300,
    obstacles: [],
    lines: [{ at: 40, count: 6 }],
  },
  one("rock", "rock", 140, 320),
  one("bush", "bush", 140, 320),
  one("puddle", "puddle", 140, 340),
];
const PARK_NORMAL: readonly Chunk[] = [
  two("rocks", 2, 560, ["rock", 120], ["rock", 380]),
  one("bench", "bench", 160, 440, 2),
  two("puddleBush", 2, 560, ["puddle", 120], ["bush", 400]),
  two("bushRock", 2, 500, ["bush", 120], ["rock", 330]),
  // 2단 점프: 높은 안내판, 넓은 통나무 더미
  one("sign", "sign", 160, 460, 2),
  one("logs", "logs", 140, 540, 2),
  // 뛰지 않기: 움직이지 않는 덩굴 아치가 먼저
  one("arch", "arch", 160, 500, 2),
];
const PARK_HARD: readonly Chunk[] = [
  two("rockClose", 3, 460, ["rock", 120], ["rock", 290]),
  two("benchRock", 3, 620, ["bench", 120], ["rock", 460]),
  {
    id: "triple",
    level: 3,
    length: 700,
    obstacles: [
      { kind: "bush", at: 100 },
      { kind: "rock", at: 300 },
      { kind: "puddle", at: 520 },
    ],
  },
  two("puddles", 3, 480, ["puddle", 100], ["puddle", 300]),
  // 뛰지 않기: 날아오는 참새, 그리고 뛰기·참기를 섞은 조각
  one("bird", "bird", 200, 520, 3),
  two("archRock", 3, 640, ["arch", 120], ["rock", 300]),
  two("signBird", 3, 760, ["sign", 120], ["bird", 420]),
];

// --- 2단계 바닷가 -------------------------------------------------------------
const BEACH_EASY: readonly Chunk[] = [
  {
    id: "shore",
    level: 1,
    length: 300,
    obstacles: [],
    lines: [{ at: 40, count: 6 }],
  },
  one("castle", "castle", 140, 320),
  one("starfish", "starfish", 140, 300),
];
const BEACH_NORMAL: readonly Chunk[] = [
  two("castles", 2, 560, ["castle", 120], ["castle", 380]),
  two("starCastle", 2, 520, ["starfish", 120], ["castle", 340]),
  // 2단 점프: 서핑보드
  one("boards", "boards", 160, 460, 2),
  // 뛰지 않기: 파라솔 (움직이지 않음)
  one("parasol", "parasol", 160, 500, 2),
  // 새 동작: 굴러오는 비치볼 (평소보다 일찍 뛰기)
  one("ball", "ball", 260, 560, 2),
];
const BEACH_HARD: readonly Chunk[] = [
  two("castleClose", 3, 470, ["castle", 120], ["castle", 290]),
  two("boardsCastle", 3, 640, ["boards", 120], ["castle", 460]),
  two("parasolCastle", 3, 640, ["parasol", 120], ["castle", 300]),
  two("starBall", 3, 680, ["starfish", 120], ["ball", 380]),
  // 뛰지 않기: 날아오는 갈매기
  one("gull", "gull", 220, 540, 3),
];

// --- 3단계 숲속 캠핑장 --------------------------------------------------------
const CAMP_EASY: readonly Chunk[] = [
  {
    id: "camp",
    level: 1,
    length: 300,
    obstacles: [],
    lines: [{ at: 40, count: 6 }],
  },
  one("stump", "stump", 140, 320),
  one("fire", "fire", 140, 320),
];
const CAMP_NORMAL: readonly Chunk[] = [
  two("stumps", 2, 560, ["stump", 120], ["stump", 380]),
  two("fireStump", 2, 540, ["fire", 120], ["stump", 360]),
  // 2단 점프: 텐트
  one("tent", "tent", 160, 480, 2),
  // 뛰지 않기: 빨랫줄
  one("clothes", "clothes", 160, 500, 2),
  // 달려옴: 다람쥐 (비치볼처럼 일찍 뛰기)
  one("squirrel", "squirrel", 260, 560, 2),
  // 새 동작: 개울. 징검돌에 한 번 디디거나 2단 점프로 건넘
  one("stream", "stream", 160, 600, 2),
];
const CAMP_HARD: readonly Chunk[] = [
  two("stumpClose", 3, 470, ["stump", 120], ["stump", 290]),
  two("tentStump", 3, 660, ["tent", 120], ["stump", 470]),
  two("clothesFire", 3, 640, ["clothes", 120], ["fire", 300]),
  two("streamFire", 3, 760, ["stream", 120], ["fire", 560]),
  two("squirrelTent", 3, 720, ["squirrel", 120], ["tent", 440]),
];

// --- 4단계 밤의 골목 시장 ------------------------------------------------------
const NIGHT_EASY: readonly Chunk[] = [
  {
    id: "alley",
    level: 1,
    length: 300,
    obstacles: [],
    lines: [{ at: 40, count: 6 }],
  },
  one("boxes", "boxes", 140, 320),
  one("trash", "trash", 140, 320),
];
const NIGHT_NORMAL: readonly Chunk[] = [
  two("boxesTrash", 2, 560, ["boxes", 120], ["trash", 380]),
  two("boxesTwice", 2, 540, ["boxes", 120], ["boxes", 360]),
  // 2단 점프: 우유 상자 탑
  one("crates", "crates", 160, 480, 2),
  // 뛰지 않기: 차양막
  one("awning", "awning", 160, 500, 2),
  // 굴러옴: 깡통
  one("tin", "tin", 260, 560, 2),
  // 새 동작: 김 뿜는 맨홀. 뿜을 때만 부딪힘 (그냥 뛰어넘어도 됨)
  one("steam", "steam", 160, 520, 2),
];
const NIGHT_HARD: readonly Chunk[] = [
  // 뛰지 않기: 날아오는 비둘기
  one("pigeon", "pigeon", 220, 540, 3),
  two("trashClose", 3, 470, ["trash", 120], ["trash", 290]),
  two("cratesBoxes", 3, 660, ["crates", 120], ["boxes", 470]),
  two("awningSteam", 3, 640, ["awning", 120], ["steam", 300]),
  two("steamTin", 3, 700, ["steam", 120], ["tin", 400]),
  two("steamTwice", 3, 560, ["steam", 120], ["steam", 330]),
];

// --- 5단계 눈 덮인 언덕 -------------------------------------------------------
const SNOW_EASY: readonly Chunk[] = [
  {
    id: "snowfield",
    level: 1,
    length: 300,
    obstacles: [],
    lines: [{ at: 40, count: 6 }],
  },
  one("pile", "pile", 140, 320),
  one("sled", "sled", 140, 340),
];
const SNOW_NORMAL: readonly Chunk[] = [
  two("piles", 2, 560, ["pile", 120], ["pile", 380]),
  two("sledPile", 2, 560, ["sled", 120], ["pile", 380]),
  // 2단 점프: 눈사람
  one("snowman", "snowman", 160, 480, 2),
  // 뛰지 않기: 고드름 처마
  one("eaves", "eaves", 160, 500, 2),
  // 굴러옴: 눈덩이
  one("snowball", "snowball", 260, 560, 2),
  // 넓은 틈: 얼음 틈 (개울과 같은 규칙)
  one("crack", "crack", 160, 600, 2),
  // 새 동작: 얼음판. 위에선 빨라지고 점프가 멀리 감
  one("ice", "ice", 120, 560, 2),
];
const SNOW_HARD: readonly Chunk[] = [
  two("iceSled", 3, 760, ["ice", 100], ["sled", 520]),
  two("iceSnowman", 3, 760, ["ice", 100], ["snowman", 520]),
  two("eavesPile", 3, 640, ["eaves", 120], ["pile", 300]),
  two("crackPile", 3, 760, ["crack", 120], ["pile", 560]),
  two("snowballSnowman", 3, 720, ["snowball", 120], ["snowman", 440]),
];

export const STAGES: readonly Stage[] = [
  {
    id: 1,
    scenery: "park",
    accent: "#7fb069",
    length: 5500,
    pace: 1,
    drain: 1,
    food: "snack",
    foodAt: [0.33, 0.7],
    riskyFoodAt: [],
    riskyOver: "bench",
    tomatoAt: [],
    scarfAt: [],
    stampAt: [0.55],
    stampOver: "rock",
    warmUp: 900,
    gentle: PARK_EASY.filter((chunk) => chunk.id !== "puddle"),
    easy: PARK_EASY,
    normal: PARK_NORMAL,
    hard: PARK_HARD,
    normalRamp: [0.06, 0.45, 0.5],
    hardRamp: [0.35, 0.95, 0.3],
  },
  {
    id: 2,
    scenery: "beach",
    accent: "#4fa6cc",
    length: 6300,
    pace: 1.1,
    drain: 1.3,
    food: "melon",
    foodAt: [0.3, 0.68],
    riskyFoodAt: [],
    riskyOver: "boards",
    tomatoAt: [0.5],
    scarfAt: [],
    stampAt: [0.6],
    stampOver: "starfish",
    warmUp: 600,
    easy: BEACH_EASY,
    normal: BEACH_NORMAL,
    hard: BEACH_HARD,
    normalRamp: [0, 0.3, 0.5],
    hardRamp: [0.15, 0.8, 0.35],
  },
  {
    id: 3,
    scenery: "forest",
    accent: "#e8894a",
    length: 7000,
    pace: 1.2,
    drain: 1.45,
    food: "potato",
    // One on the way, one over a tent for the brave.
    foodAt: [0.38],
    riskyFoodAt: [0.7],
    riskyOver: "tent",
    tomatoAt: [],
    scarfAt: [0.25],
    stampAt: [0.62],
    stampOver: "stump",
    warmUp: 600,
    easy: CAMP_EASY,
    normal: CAMP_NORMAL,
    hard: CAMP_HARD,
    normalRamp: [0, 0.25, 0.5],
    hardRamp: [0.12, 0.75, 0.38],
  },
  {
    id: 4,
    scenery: "night",
    accent: "#8a78d0",
    length: 7500,
    pace: 1.28,
    drain: 1.6,
    food: "jerky",
    foodAt: [0.4],
    riskyFoodAt: [0.72],
    riskyOver: "crates",
    tomatoAt: [0.56],
    scarfAt: [0.22],
    stampAt: [0.62],
    stampOver: "boxes",
    warmUp: 600,
    easy: NIGHT_EASY,
    normal: NIGHT_NORMAL,
    hard: NIGHT_HARD,
    normalRamp: [0, 0.22, 0.5],
    hardRamp: [0.1, 0.7, 0.4],
  },
  {
    id: 5,
    scenery: "snow",
    accent: "#7fa8d8",
    length: 8100,
    pace: 1.36,
    drain: 1.75,
    food: "porridge",
    foodAt: [0.42],
    riskyFoodAt: [0.74],
    riskyOver: "snowman",
    tomatoAt: [],
    scarfAt: [0.2],
    stampAt: [0.6],
    stampOver: "pile",
    warmUp: 600,
    easy: SNOW_EASY,
    normal: SNOW_NORMAL,
    hard: SNOW_HARD,
    normalRamp: [0, 0.2, 0.5],
    hardRamp: [0.08, 0.65, 0.42],
  },
];

/** The pieces a stage lays at random (not its set pieces). */
export const stageChunks = (stage: Stage): readonly Chunk[] => [
  ...stage.easy,
  ...stage.normal,
  ...stage.hard,
];
/** Which stages lay a piece with this obstacle. */
export const stagesWith = (kind: ObstacleKind) =>
  STAGES.filter((stage) =>
    stageChunks(stage).some((chunk) =>
      chunk.obstacles.some((o) => o.kind === kind),
    ),
  );
/** Every piece any stage lays, for the test page. */
export const ALL_CHUNKS: readonly Chunk[] = STAGES.flatMap(stageChunks);

/** How often each level comes up this far (0 to 1) through a stage. */
export function levelChances(
  stage: Stage,
  along: number,
): Record<Level, number> {
  const ramp = ([from, full, most]: Ramp) =>
    most * Math.min(1, Math.max(0, (along - from) / (full - from)));
  const normal = ramp(stage.normalRamp);
  const hard = ramp(stage.hardRamp);
  return { 1: 1 - normal - hard, 2: normal, 3: hard };
}

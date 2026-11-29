// 장애물 달리기 그림 (I-077): 놀이 고르기 카드의 작은 까미와 공원 그림을 그대로 키워 씀.
// 한 칸은 CELL 단위(1단위 = 화면 1px)이고, 그림은 카드처럼 한 글자가 한 색.
import {
  CLOUD,
  FLOWER,
  KKAMI,
  LEAF,
  PUDDLE,
  SMALL_CLOUD,
  TREE,
  WALK_GAME_COLORS,
} from "../walkGames";

/** One dot is this many units: the card's dog at a size you can play with. */
export const CELL = 6;

export type Art = { rows: readonly string[]; colors: Record<string, string> };

/** Width and height in units. */
export const artSize = ({ rows }: Art) => ({
  width: Math.max(...rows.map((row) => row.length)) * CELL,
  height: rows.length * CELL,
});

/** A rectangle in units. */
export type Box = { x: number; y: number; width: number; height: number };

/**
 * The painted dots as row runs, from the picture's bottom-left corner (y up
 * is negative): what bumps into what is the picture itself.
 */
export function dotRuns({ rows }: Art): Box[] {
  const runs: Box[] = [];
  rows.forEach((row, j) => {
    const y = (j - rows.length) * CELL;
    let start = -1;
    for (let i = 0; i <= row.length; i++) {
      const painted = i < row.length && row[i] !== ".";
      if (painted && start < 0) start = i;
      if (!painted && start >= 0) {
        runs.push({
          x: start * CELL,
          y,
          width: (i - start) * CELL,
          height: CELL,
        });
        start = -1;
      }
    }
  });
  return runs;
}

/** A puddle lies in the path, this far below the paw line. */
export const PUDDLE_SINK = 4;

export const COLORS = {
  ...WALK_GAME_COLORS,
  tongue: "#e58a9a",
  kibble: "#e5a83a",
  kibbleLight: "#f7dc8a",
  meat: "#c46a4a",
  bone: "#fff6dd",
  bench: "#a8792a",
  benchLight: "#c99a4a",
  woodDark: "#7e5a1e",
  woodEnd: "#e3c08a",
  sparrow: "#8a6a4a",
  sparrowWing: "#c9a37a",
  sparrowBelly: "#f4ead8",
  beak: "#f2c94c",
  leafLight: "#8cc56a",
  flower: "#f29bb4",
  puff: "#f7f6e9",
  star: "#f2c94c",
  shadow: "#c4a878",
};

// --- Kkami ------------------------------------------------------------------
// 카드의 까미(14×9칸)에서 머리·몸은 그대로 두고 다리·꼬리·귀만 바꿔 동작을 만듦.
// 위에 두 줄을 비워 두어 귀가 날리고 몸이 튀어도 그림 크기가 같음.
const KKAMI_COLORS = {
  k: WALK_GAME_COLORS.k,
  n: WALK_GAME_COLORS.n,
  w: WALK_GAME_COLORS.w,
  r: WALK_GAME_COLORS.r,
  T: COLORS.tongue,
};
const FRAME_WIDTH = 15;
const FRAME_HEIGHT = 11;
const HEAD = KKAMI.slice(0, 4).map((row) => `..${row.slice(2)}`);
const BODY = KKAMI.slice(4, 7);
const LEGS = KKAMI.slice(7);

type Pose = {
  legs: readonly string[];
  body?: readonly string[];
  /** Rows up: the body bobs on the stride. */
  bob?: number;
  tail?: "down" | "up";
  /** Up: the ear flies back in the air. */
  ear?: "down" | "up";
  eye?: "open" | "shut";
};

function kkamiFrame({
  legs,
  body = BODY,
  bob = 0,
  tail = "down",
  ear = "down",
  eye = "open",
}: Pose): string[] {
  const grid = Array.from({ length: FRAME_HEIGHT }, () =>
    Array<string>(FRAME_WIDTH).fill("."),
  );
  const put = (x: number, y: number, color: string) => {
    if (color !== "." && grid[y]?.[x] !== undefined) grid[y][x] = color;
  };
  const stamp = (rows: readonly string[], y0: number) =>
    rows.forEach((row, y) => [...row].forEach((c, x) => put(x, y0 + y, c)));
  const top = 2 - bob;
  stamp(HEAD, top);
  stamp(body, top + 4);
  stamp(legs, top + 7);
  if (ear === "up") {
    grid[top][10] = ".";
    put(9, top, "k");
    put(8, top - 1, "k");
  }
  if (tail === "down") {
    put(0, top + 2, "k");
    put(1, top + 3, "k");
  } else {
    put(0, top + 1, "k");
    put(1, top + 2, "k");
    put(1, top + 3, "k");
  }
  if (eye === "shut") put(10, top + 3, "k");
  return grid.map((row) => row.join(""));
}

const frame = (pose: Pose): Art => ({
  rows: kkamiFrame(pose),
  colors: KKAMI_COLORS,
});

/** Four strides, then the poses the game switches to. */
export const KKAMI_RUN = [
  frame({ legs: LEGS }),
  frame({ legs: ["..k.k....k.k..", ".k...k..k...k."], tail: "up" }),
  frame({ legs: ["...k.k....k.k.", "...k.k....k.k."], bob: 1 }),
  frame({ legs: ["..kk.....kk...", ".k..k...k..k.."], bob: 1, tail: "up" }),
] as const;
export const KKAMI_POSES = {
  // The card's jumping Kkami: legs stretched out, near the ground.
  jump: frame({
    legs: ["kk.........kk.", ".............."],
    body: ["..kkkkkkkkkkk.", "..kkkkkkkkkr..", ".kkkkkkkkkk..."],
    ear: "up",
    tail: "up",
  }),
  // Higher up: paws tucked under.
  jump2: frame({
    legs: ["...kkk..kkk...", ".............."],
    ear: "up",
    tail: "up",
  }),
  hit: frame({
    legs: ["..k.k....k.k..", ".k..k....k..k."],
    ear: "up",
    eye: "shut",
  }),
  // Worn out: sits down, eyes shut, tongue out.
  tired: {
    rows: [
      "...............",
      "......k........",
      ".....kkk.......",
      ".....kkkkn.....",
      ".....kkkkk.....",
      "....kkkkkT.....",
      "....kkkkr......",
      "k...kkkkk......",
      ".k.kkkkkk......",
      "..kkkkkkk......",
      "..kkkkk.k......",
    ],
    colors: KKAMI_COLORS,
  },
} as const satisfies Record<string, Art>;
export type KkamiPose = keyof typeof KKAMI_POSES | `run${0 | 1 | 2 | 3}`;

const plainArt = (pose: KkamiPose): Art =>
  pose.startsWith("run")
    ? KKAMI_RUN[Number(pose.slice(3))]
    : KKAMI_POSES[pose as keyof typeof KKAMI_POSES];

// 폭신한 목도리를 두른 까미 (I-080): 목에 두껍게 감고, 끝은 등 위로 펄럭이다
// 공중에선 뒤로 날림. 크림색 끝단으로 목도리처럼 보이게.
const SCARF = { m: "#e8574a", M: "#fbe3c8" };
const RUN_BOB = [0, 0, 1, 1];
function scarfed(pose: KkamiPose): Art {
  const art = plainArt(pose);
  const g = art.rows.map((row) => [...row]);
  const put = (x: number, y: number, c: string) => {
    if (g[y]?.[x] !== undefined) g[y][x] = c;
  };
  if (pose === "tired") {
    // Sitting: across the chest, the end hanging down the back.
    for (let x = 5; x <= 8; x++) put(x, 5, "m");
    put(4, 6, "m");
    put(3, 7, "M");
  } else {
    const run = pose.startsWith("run") ? Number(pose.slice(3)) : -1;
    const top = 2 - (run >= 0 ? RUN_BOB[run] : 0);
    for (let x = 9; x <= 12; x++) put(x, top + 4, "m");
    put(10, top + 5, "m");
    put(11, top + 5, "m");
    for (let x = 6; x <= 8; x++) put(x, top + 4, "m");
    if (run < 0) {
      // In the air (or bumped): the end flies back.
      put(5, top + 3, "m");
      put(4, top + 3, "M");
      put(3, top + 2, "M");
      put(2, top + 2, "m");
    } else if (run % 2 === 0) {
      put(5, top + 3, "m");
      put(4, top + 3, "M");
      put(3, top + 3, "m");
    } else {
      put(5, top + 4, "m");
      put(4, top + 4, "M");
      put(3, top + 3, "m");
    }
  }
  return {
    rows: g.map((row) => row.join("")),
    colors: { ...art.colors, ...SCARF },
  };
}
const POSES = [
  ...(["run0", "run1", "run2", "run3"] as const),
  ...(Object.keys(KKAMI_POSES) as (keyof typeof KKAMI_POSES)[]),
];
const SCARFED = Object.fromEntries(
  POSES.map((pose) => [pose, scarfed(pose)]),
) as Record<KkamiPose, Art>;

/** Kkami's picture for a pose, with the scarf on if he wears one. */
export const kkamiArt = (pose: KkamiPose, scarf = false): Art =>
  scarf ? SCARFED[pose] : plainArt(pose);

/** All frames share one size, so poses swap in place. */
export const KKAMI_SIZE = artSize(KKAMI_RUN[0]);

// --- On the path ------------------------------------------------------------
const WOOD = {
  t: COLORS.bench,
  T: COLORS.benchLight,
  d: COLORS.woodDark,
  o: COLORS.woodEnd,
};
const BRIGHT_LEAVES = {
  l: WALK_GAME_COLORS.L,
  G: WALK_GAME_COLORS.g,
  H: COLORS.leafLight,
};
/** Background pictures, a shade darker than the park so they read as behind. */
const SHADE = {
  L: "#4f8a3c",
  g: "#3f7134",
  t: "#76561f",
  T: "#8c6a2c",
  d: "#5c4318",
};

// Pictures drawn dot by dot on a grid of color letters ("." = empty).
type Grid = string[][];
const grid = (width: number, height: number): Grid =>
  Array.from({ length: height }, () => Array<string>(width).fill("."));
const put = (g: Grid, x: number, y: number, c: string) => {
  if (g[y]?.[x] !== undefined) g[y][x] = c;
};
const rowsOf = (g: Grid) => g.map((row) => row.join(""));

/**
 * The arch's roof slopes up from the near post (left, lower on screen) to the
 * far one (right): one dot every `step` columns, over a band `band` dots deep.
 */
const ARCH = { width: 16, band: 4, step: 3 };
const archRise = (x: number) => Math.floor(x / ARCH.step);
const ARCH_RISE = archRise(ARCH.width - 1);
function archRoofRows() {
  // The band of vines, and the wooden beam along its top.
  const height = ARCH.band + 1 + ARCH_RISE;
  const rows = grid(ARCH.width, height);
  for (let x = 0; x < ARCH.width; x++) {
    const bottom = height - 1 - archRise(x);
    for (let k = 0; k < ARCH.band; k++) {
      const y = bottom - k;
      // Leaves, a flower here and there, and a ragged bottom edge.
      const hash = (x * 7 + y * 13) % 11;
      if (k === 0 && hash % 3 !== 0) continue;
      if (k === 1 && hash === 4) continue;
      rows[y][x] =
        hash === 2 ? "F" : hash === 5 ? "H" : hash % 4 === 0 ? "G" : "l";
    }
    rows[bottom - ARCH.band][x] = "t";
  }
  return rowsOf(rows);
}
const SPARROW = {
  b: COLORS.sparrow,
  B: COLORS.sparrowWing,
  w: COLORS.sparrowBelly,
  y: COLORS.beak,
  k: WALK_GAME_COLORS.k,
};

// 2단계 바닷가
const SAND = { A: "#e2b86a", a: "#b98f4f", d: "#8a6a40", r: "#e8574a" };
const STARFISH = { o: "#f08a5d", O: "#f7b48a" };
const BOARD = {
  b: "#2f9fb8",
  B: "#6fd0dc",
  c: "#e8574a",
  C: "#f59a7a",
  W: "#ffffff",
  A: SAND.A,
};
const STRIPES = { r: "#e8574a", w: "#fff6ea" };
const GULL = {
  w: "#ffffff",
  g: "#9aa6b2",
  G: "#c9d1d9",
  y: "#f2b134",
  k: WALK_GAME_COLORS.k,
};
const BALL = {
  r: "#e8574a",
  b: "#3d8fd6",
  y: "#f2c94c",
  g: "#5bbf6a",
  w: "#ffffff",
};

// 3단계 숲속 캠핑장
const STUMP = {
  o: "#e3c08a",
  O: "#c99a4a",
  t: "#8a6232",
  T: "#a8792a",
  d: "#5c4318",
};
const FIRE = {
  y: "#fde27a",
  r: "#f39a3a",
  R: "#e8574a",
  d: "#6b4a22",
  T: "#a8792a",
  s: "#9a948a",
};
const TENT = {
  o: "#e07a3a",
  O: "#f2a05a",
  d: "#7a3a1a",
  w: "#fbd9a5",
  y: "#fde27a",
};
const CLOTHES = {
  l: "#7a6a5a",
  s: "#e8574a",
  B: "#5aa0d8",
  b: "#3d7fb8",
  y: "#f2c94c",
};
const SQUIRREL = {
  b: "#b8743a",
  k: WALK_GAME_COLORS.k,
  T: "#d9945a",
  w: "#f4e2c8",
};
/** The stream: water across the path, a stepping stone in the middle (drawn in runDraw). */
const STREAM = { w: "#5ab0d4", s: "#b0aa9e" };
export const STREAM_SPAN = { width: 34, bank: 1, stone: 6 };

/** A tent: two shades of canvas rising to a point, the door flap at the bottom. */
function tentRows() {
  const width = 12;
  const height = 11;
  const g = Array.from({ length: height }, () =>
    Array<string>(width).fill("."),
  );
  for (let j = 0; j < height; j++) {
    const half = Math.floor((j + 1) / 2);
    for (let x = width / 2 - half - (j > 0 ? 1 : 0); x < width / 2 + half; x++)
      if (x >= 0 && x < width) g[j][x] = x < width / 2 ? "o" : "O";
  }
  for (let j = 6; j < height; j++) {
    g[j][5] = "d";
    g[j][6] = "d";
    if (j % 2) g[j][4] = "w";
  }
  g[0][5] = "y";
  return g.map((row) => row.join(""));
}
function streamRows() {
  const { width, bank, stone } = STREAM_SPAN;
  const row = [...Array(width)].map((_, x) => {
    const from = (width - stone) / 2;
    if (x < bank || x >= width - bank) return ".";
    return x >= from && x < from + stone ? "s" : "w";
  });
  return [row.join("")];
}

// 4단계 밤의 골목 시장
const BOX = { B: "#d9a862", b: "#a8783a" };
const TRASH = { G: "#9fc0c8", g: "#6a8a94", k: "#4a5a64" };
const CRATES = {
  Y: "#f2c94c",
  y: "#c99a2a",
  R: "#e8574a",
  r: "#a83a2a",
  B: "#5aa0d8",
  b: "#3d6f98",
};
const crate = (c: "Y" | "R" | "B") =>
  ["cccccc", "chcchc", "chcchc", "cccccc"].map((row) =>
    row.replace(/c/g, c).replace(/h/g, c.toLowerCase()),
  );
const AWNING = { g: "#4fae7a", w: "#f6ecd2" };
const PIGEON = {
  p: "#9aa3bb",
  P: "#c6cde0",
  B: "#c6cde0",
  n: "#6fb09a",
  k: WALK_GAME_COLORS.k,
  d: "#5a5a6a",
};
const TIN = { s: "#b8c2cc", S: "#eef2f6", r: "#e8574a" };
const STEAM_COLORS = { s: "#f4f6fb", S: "#dfe4f0" };

// 5단계 눈 덮인 언덕
const SNOW = { w: "#ffffff", W: "#9fb3d8" };
const SNOWMAN = {
  h: "#3a3a4a",
  r: "#e8574a",
  w: "#ffffff",
  W: "#9fb3d8",
  k: WALK_GAME_COLORS.k,
  o: "#f39a3a",
  b: "#7a5a3a",
};
const SLED = { r: "#c0392b", R: "#e8574a", k: "#6b5a4a" };
const EAVES = {
  w: "#ffffff",
  t: "#8a6232",
  T: "#a8792a",
  i: "#bfe8f5",
  I: "#e8f8fd",
};
const CRACK = { w: "#2f5a8a", s: "#e8f6fd" };
const ICE = { i: "#c4ecf8", I: "#ffffff" };
/** An ice patch's length in dots (a surface: it never bumps). */
const ICE_LENGTH = 50;

export const OBSTACLE_ART = {
  // The card's rock, one dot narrower so a single jump clears it.
  rock: {
    rows: ["..RR..", ".RRRR.", "RRRqRR", "RqRRRq"],
    colors: WALK_GAME_COLORS,
  },
  puddle: { rows: PUDDLE, colors: WALK_GAME_COLORS },
  bush: {
    rows: [".LLL.", "LLgLL", "LgLLL", "LLLLg"],
    colors: WALK_GAME_COLORS,
  },
  // A park bench with a backrest: too tall for one jump at first.
  bench: {
    rows: [
      "tttttttttt",
      "TTTTTTTTTT",
      ".t......t.",
      "tttttttttt",
      "TTTTTTTTTT",
      ".t......t.",
      ".t......t.",
      ".t......t.",
    ],
    colors: { t: COLORS.bench, T: COLORS.benchLight },
  },
  // 2단 점프: 기둥 위 높은 안내판. 한 번 점프 높이와 거의 같아서 늘 2단.
  sign: {
    rows: [
      "dddddd",
      "dTTTTd",
      "dToTod",
      "dTTTTd",
      "dddddd",
      "..tT..",
      "..tT..",
      "..tT..",
      "..tT..",
      "..tT..",
      "..tT..",
      ".dddd.",
    ],
    colors: WOOD,
  },
  // 2단 점프: 낮지만 아주 넓은 통나무 더미. 빨라지면 한 번으로도 겨우.
  logs: {
    rows: [
      "....oTTTTTTTTTo...",
      "...ooddddddddddo..",
      ".oTTTTTTToTTTTTTTo",
      "ooddddddoodddddddo",
    ],
    colors: WOOD,
  },
  // 뛰지 않기: 머리 바로 위로 날아오는 참새 (날갯짓은 OBSTACLE_FRAMES).
  bird: {
    rows: ["...BB.", "..BB..", "ykbbbb", ".bwwbb", "..bb..", "......"],
    colors: SPARROW,
  },
  // 뛰지 않기: 덩굴과 꽃이 덮인 나무 아치. 지붕은 가까운 왼쪽에서 먼 오른쪽으로
  // 비스듬히 올라감. 기둥은 길 앞뒤 가장자리에 서서 막지 않고(OBSTACLE_LAYERS),
  // 덩굴 지붕과 가로대에 닿으면 부딪힘. 닿지 않고 2단 점프로 넘는 건 괜찮음.
  arch: {
    rows: archRoofRows(),
    colors: { ...BRIGHT_LEAVES, F: COLORS.flower, t: COLORS.bench },
  },
  // --- 2단계 바닷가 ---
  // 뛰기: 깃발 꽂은 모래성, 납작한 불가사리
  castle: {
    rows: ["...rr.", "...d..", "A.AA.A", "AAAAAA", "AaAAaA", "AAAAAA"],
    colors: SAND,
  },
  starfish: { rows: ["..o..", "ooOoo", ".o.o."], colors: STARFISH },
  // 2단: 모래에 꽂아 세운 서핑보드 둘 (안내판만큼 높음)
  boards: {
    rows: [
      ".b....",
      "bBb...",
      "bBb.c.",
      "bWbcCc",
      "bBbcCc",
      "bBbcWc",
      "bWbcCc",
      "bBbcCc",
      "bBbcCc",
      "bBbcWc",
      "bBbcCc",
      "AAAAAA",
    ],
    colors: BOARD,
  },
  // 참기: 줄무늬 파라솔 지붕 (기둥은 길 뒤쪽 가장자리, OBSTACLE_LAYERS)
  parasol: {
    rows: [
      "....rrwwrrww....",
      "..wwrrwwrrwwrr..",
      ".rrwwrrwwrrwwrrw",
      "rrwwrrwwrrwwrrww",
      "r.w.r.w.r.w.r.w.",
    ],
    colors: STRIPES,
  },
  // 참기: 머리 위로 날아오는 갈매기 (날갯짓은 OBSTACLE_FRAMES)
  gull: {
    rows: ["..gg...", "...gg..", "ykwwwgg", ".wwwwwg", "..ww...", "......."],
    colors: GULL,
  },
  // 굴러옴: 까미 쪽으로 굴러오는 비치볼 (돌아가는 모습은 OBSTACLE_FRAMES)
  ball: {
    rows: [".rrb.", "rrrbb", "wwwww", "yyygg", ".yyg."],
    colors: BALL,
  },
  // --- 3단계 숲속 캠핑장 ---
  // 뛰기: 나이테가 보이는 그루터기, 일렁이는 모닥불
  stump: { rows: [".oOOo.", "ttTTtt", "tTttTt", "dtTttd"], colors: STUMP },
  fire: {
    rows: ["...y..", "..yry.", ".yrRr.", ".rRRr.", "sTdTds"],
    colors: FIRE,
  },
  // 2단: 뾰족한 텐트 (안내판만큼 높음)
  tent: { rows: tentRows(), colors: TENT },
  // 참기: 빨랫줄과 빨래 (기둥은 덩굴 아치처럼 앞 왼쪽·뒤 오른쪽, OBSTACLE_LAYERS)
  clothes: {
    rows: [
      "llllllllllllllll",
      ".ss..BBBB..yy...",
      ".ss..BbbB..yy...",
      "..s..B..B...y...",
    ],
    colors: CLOTHES,
  },
  // 달려옴: 까미 쪽으로 달려오는 다람쥐 (발놀림은 OBSTACLE_FRAMES)
  squirrel: { rows: [".b..T", "kbbTT", "bwbbT", "b.b.."], colors: SQUIRREL },
  // 넓은 틈: 길을 가로지르는 개울, 가운데 징검돌. 물에 발이 닿으면 부딪힘 (runGame).
  stream: { rows: streamRows(), colors: STREAM },
  // --- 4단계 밤의 골목 시장 ---
  // 뛰기: 쌓인 상자, 쓰레기통
  boxes: { rows: ["..BBB", "..BbB", "BBBBB", "BbBBb"], colors: BOX },
  trash: {
    rows: [".kkk.", "GGGGG", ".gGg.", ".gGg.", ".gGg."],
    colors: TRASH,
  },
  // 2단: 우유 상자 셋을 쌓은 탑 (안내판만큼 높음)
  crates: {
    rows: [...crate("Y"), ...crate("R"), ...crate("B")],
    colors: CRATES,
  },
  // 참기: 가게 차양막 (기둥은 빨랫줄처럼 앞 왼쪽·뒤 오른쪽, OBSTACLE_LAYERS)
  awning: {
    rows: [
      "ggwwggwwggwwggww",
      "ggwwggwwggwwggww",
      "ggwwggwwggwwggww",
      "g.w.g.w.g.w.g.w.",
    ],
    colors: AWNING,
  },
  // 참기: 머리 위로 날아오는 비둘기 (날갯짓은 OBSTACLE_FRAMES)
  pigeon: {
    rows: ["...BB.", "..BB..", "dkpppp", ".nppPp", "..pp..", "......"],
    colors: PIGEON,
  },
  // 굴러옴: 까미 쪽으로 굴러오는 깡통
  tin: { rows: [".sss.", "sSrSs", ".sss."], colors: TIN },
  // 켜졌다 꺼짐: 맨홀에서 뿜는 김. 뿜을 때만 부딪힘 (runGame의 steamOn), 덮개는 runDraw.
  steam: {
    rows: ["..s.S..", ".SsSsS.", ".sSsSs.", "SsSsSsS", ".SsSsS.", "..sSs.."],
    colors: STEAM_COLORS,
  },
  // --- 5단계 눈 덮인 언덕 ---
  // 뛰기: 낮은 눈 더미, 길쭉한 썰매
  pile: { rows: [".wwww.", "wwwwwW", "WWWWWW"], colors: SNOW },
  sled: {
    rows: ["..rrrrrr", ".rRRRRRr", "k.k...k.", "kkkkkkkk"],
    colors: SLED,
  },
  // 2단: 모자 쓴 눈사람 (안내판만큼 높음)
  snowman: {
    rows: [
      "..hhh..",
      "..hhh..",
      ".hrrrh.",
      "..wwW..",
      ".wkwkW.",
      "oowwwW.",
      "..wwW..",
      "bwwwwWb",
      "wwwkwwW",
      "wwwwwwW",
      "wwwkwwW",
      ".WWWWW.",
    ],
    colors: SNOWMAN,
  },
  // 참기: 고드름 달린 처마 (기둥은 앞 왼쪽·뒤 오른쪽, OBSTACLE_LAYERS)
  eaves: {
    rows: [
      "wwwwwwwwwwwwwwww",
      "TTTTTTTTTTTTTTTT",
      "tttttttttttttttt",
      "i.I..i.I.i..I.i.",
    ],
    colors: EAVES,
  },
  // 굴러옴: 까미 쪽으로 굴러오는 눈덩이
  snowball: { rows: [".ww.", "wwwW", "wWww", ".WW."], colors: SNOW },
  // 넓은 틈: 얼음이 갈라진 틈과 가운데 얼음 조각 (개울과 같은 규칙)
  crack: { rows: streamRows(), colors: CRACK },
  // 미끄러짐: 길에 깔린 얼음판. 부딪히지 않고, 위에서는 빨라져 점프가 멀리 감 (runGame)
  ice: {
    rows: [
      [...Array(ICE_LENGTH)].map((_, x) => (x % 9 === 3 ? "I" : "i")).join(""),
    ],
    colors: ICE,
  },
} as const satisfies Record<string, Art>;
export type ObstacleKind = keyof typeof OBSTACLE_ART;

/**
 * Obstacles that move as they go: frames in turn, this many a second. The
 * first frame is OBSTACLE_ART's and what bumps; the others keep its outline
 * or only move feathers.
 */
export const OBSTACLE_FRAMES: Partial<
  Record<ObstacleKind, { frames: readonly Art[]; fps: number }>
> = {
  bird: {
    frames: [
      OBSTACLE_ART.bird,
      {
        rows: ["......", "......", "ykbbbb", ".bwwbb", "..BBb.", "...BB."],
        colors: SPARROW,
      },
    ],
    fps: 8,
  },
  gull: {
    frames: [
      OBSTACLE_ART.gull,
      {
        rows: [
          ".......",
          ".......",
          "ykwwwgg",
          ".wwwwwg",
          "..wGgg.",
          "....gg.",
        ],
        colors: GULL,
      },
    ],
    fps: 6,
  },
  ball: {
    frames: [
      OBSTACLE_ART.ball,
      { rows: [".rwy.", "rrwyy", "rrwyy", "bbwgg", ".bwg."], colors: BALL },
      { rows: [".gyy.", "ggyyy", "wwwww", "bbrrr", ".brr."], colors: BALL },
      { rows: [".gwb.", "ggwbb", "yywbb", "yywrr", ".ywr."], colors: BALL },
    ],
    fps: 12,
  },
  // The fire flickers in the same outline.
  fire: {
    frames: [
      OBSTACLE_ART.fire,
      {
        rows: ["...r..", "..ryr.", ".ryRy.", ".rRRr.", "sTdTds"],
        colors: FIRE,
      },
    ],
    fps: 6,
  },
  pigeon: {
    frames: [
      OBSTACLE_ART.pigeon,
      {
        rows: ["......", "......", "dkpppp", ".nppPp", "..BBp.", "...BB."],
        colors: PIGEON,
      },
    ],
    fps: 7,
  },
  tin: {
    frames: [
      OBSTACLE_ART.tin,
      { rows: [".sss.", "srSrs", ".sss."], colors: TIN },
    ],
    fps: 12,
  },
  snowball: {
    frames: [
      OBSTACLE_ART.snowball,
      { rows: [".ww.", "Wwww", "wwWw", ".WW."], colors: SNOW },
    ],
    fps: 10,
  },
  // The steam churns in the same outline.
  steam: {
    frames: [
      OBSTACLE_ART.steam,
      {
        rows: [
          "..S.s..",
          ".sSsSs.",
          ".SsSsS.",
          "sSsSsSs",
          ".sSsSs.",
          "..SsS..",
        ],
        colors: STEAM_COLORS,
      },
    ],
    fps: 10,
  },
  squirrel: {
    frames: [
      OBSTACLE_ART.squirrel,
      { rows: [".b..T", "kbbTT", "bwbbT", ".b.b."], colors: SQUIRREL },
    ],
    fps: 10,
  },
};
/** Fliers cast a small shadow on the path, to show how high they are. */
export const STREAMS: readonly ObstacleKind[] = ["stream", "crack"];
/** Surfaces on the path: never bump, change how Kkami runs on them. */
export const SURFACES: readonly ObstacleKind[] = ["ice"];
export const FLIERS: readonly ObstacleKind[] = ["bird", "gull", "pigeon"];

/**
 * Overhead obstacles hang this high (bottom, px above the path): just over
 * the head of Kkami running (54px), well under a jump.
 */
const OVERHEAD_LIFT = 62;
export const OVERHEAD: Partial<Record<ObstacleKind, number>> = {
  bird: OVERHEAD_LIFT,
  arch: OVERHEAD_LIFT,
  parasol: OVERHEAD_LIFT,
  gull: OVERHEAD_LIFT,
  clothes: OVERHEAD_LIFT,
  awning: OVERHEAD_LIFT,
  pigeon: OVERHEAD_LIFT,
  eaves: OVERHEAD_LIFT,
};
/** The clothesline's top (px above the paw line). */
const LINE_TOP = OVERHEAD_LIFT + 4 * CELL;

// 장애물과 함께 그리지만 부딪히지 않는 그림: 까미 뒤(back)나 앞(front).
/** A post wound with vines, `height` dots tall, in the background shade. */
function archPost(height: number, wood: string): Art {
  const g = grid(3, height);
  for (let y = 0; y < height; y++) {
    put(g, 1, y, wood);
    if (y % 3 === 1) put(g, y % 6 === 1 ? 0 : 2, y, y % 2 ? "L" : "g");
  }
  put(g, 0, height - 1, "d");
  put(g, 2, height - 1, "d");
  return { rows: rowsOf(g), colors: SHADE };
}
/** A plain pole, `height` dots tall, in the background shade (the near one a shade lighter). */
function pole(height: number, side: "far" | "near" = "far"): Art {
  const g = grid(3, height);
  const [wood, ring] = side === "near" ? ["T", "t"] : ["t", "T"];
  for (let y = 0; y < height; y++) put(g, 1, y, y % 4 === 0 ? ring : wood);
  put(g, 0, height - 1, "d");
  put(g, 2, height - 1, "d");
  return { rows: rowsOf(g), colors: SHADE };
}
/** The beam's top at each end (px above the paw line). */
const BEAM_LEFT = OVERHEAD_LIFT + (ARCH.band + 1) * CELL;
const BEAM_RIGHT = BEAM_LEFT + ARCH_RISE * CELL;
/** Feet: the near post on the path's front edge, the far one on its back edge. */
const NEAR_FOOT = -36;
const FAR_FOOT = 18;

/** `x`: from the obstacle's left (px). `foot`: the picture's bottom above the paw line (px). */
export type Layer = { art: Art; x: number; foot: number };
/** Poles at both ends of a line across the path, up to its top. */
const LINE_POSTS: { back: Layer[]; front: Layer[] } = {
  back: [
    {
      art: pole(Math.ceil((LINE_TOP - FAR_FOOT) / CELL)),
      x: 14 * CELL,
      foot: FAR_FOOT,
    },
  ],
  front: [
    {
      art: pole(Math.ceil((LINE_TOP - NEAR_FOOT) / CELL), "near"),
      x: -CELL,
      foot: NEAR_FOOT,
    },
  ],
};
export const OBSTACLE_LAYERS: Partial<
  Record<ObstacleKind, { back?: Layer[]; front?: Layer[] }>
> = {
  // One post on each side of the path: the far one stands on its back edge,
  // the near one on its front edge (so it looks closer and passes in front).
  arch: {
    back: [
      {
        art: archPost(Math.ceil((BEAM_RIGHT - FAR_FOOT) / CELL), "t"),
        x: (ARCH.width - 2) * CELL,
        foot: FAR_FOOT,
      },
    ],
    front: [
      {
        art: archPost(Math.ceil((BEAM_LEFT - NEAR_FOOT) / CELL), "T"),
        x: 0,
        foot: NEAR_FOOT,
      },
    ],
  },

  // A line across the path (clothesline, eaves, awning): a near pole on the
  // left, a far one on the right.
  clothes: LINE_POSTS,
  eaves: LINE_POSTS,
  awning: LINE_POSTS,
  // The parasol's pole stands in the sand at the back edge of the path.
  parasol: {
    back: [
      {
        art: pole(Math.ceil((OVERHEAD_LIFT - FAR_FOOT) / CELL) + 1),
        x: 6 * CELL,
        foot: FAR_FOOT,
      },
    ],
  },
};
export const OBSTACLE_KINDS = Object.keys(OBSTACLE_ART) as ObstacleKind[];

export const TREAT_ART = {
  // A biscuit: points.
  kibble: {
    rows: [".ff.", "fFff", ".ff."],
    colors: { f: COLORS.kibble, F: COLORS.kibbleLight },
  },
  // A meaty snack: fills the energy bar.
  snack: {
    rows: [".MM..", "MMMW.", ".MM.W"],
    colors: { M: COLORS.meat, W: COLORS.bone },
  },
  // The beach's energy food: a slice of watermelon.
  melon: {
    rows: ["rrkrrkr", "rrrrrrr", ".wwwww.", "..GGG.."],
    colors: { r: "#ef5a5a", k: WALK_GAME_COLORS.k, w: "#f6f0d0", G: "#4f9a4a" },
  },
  // The camp's energy food: a roasted sweet potato.
  potato: {
    rows: [".pppp.", "pyyYyp", ".pppp."],
    colors: { p: "#8a3a6a", y: "#f2c94c", Y: "#fde27a" },
  },
  // The night market's energy food: a strip of jerky.
  jerky: {
    rows: [".jjjjj", "jJjJjj", "jjjjJ."],
    colors: { j: "#9a4a2e", J: "#c06a42" },
  },
  // The snowy hill's energy food: a warm bowl of chicken porridge.
  porridge: {
    rows: ["..s..", ".s.s.", "wwwww", "bBBBb", ".bbb."],
    colors: { s: "#ffffff", w: "#f6e7c1", b: "#3d8fd6", B: "#6fb0e8" },
  },
  // The soft scarf: Kkami wears it, and it takes the next bump for him.
  scarf: {
    rows: [".mMmM.", "mMmMmM", "...mM.", "...m.m"],
    colors: { m: "#e8574a", M: "#fbe3c8" },
  },
  // Kkami's bowl before each stage's gate: energy all the way up.
  bowl: {
    rows: [
      "..W..W..",
      "..WWWW..",
      ".ffFffF.",
      "fFffFffF",
      "rrrrrrrr",
      ".RrrrrR.",
    ],
    colors: {
      f: COLORS.kibble,
      F: COLORS.kibbleLight,
      W: COLORS.bone,
      r: "#d0383a",
      R: "#a82a2c",
    },
  },
  // The tomato timer: everything slows down for a few seconds.
  tomato: {
    rows: ["..G..", ".gGg.", "rRrrr", "rrhrr", "rrhhr", ".rrr."],
    colors: {
      G: "#3f8a3a",
      g: "#5bbf6a",
      r: "#e8574a",
      R: "#f6a090",
      h: "#ffffff",
    },
  },
  // A paw stamp: three hide high up in each stage.
  stamp: {
    rows: [".p.p.", "p...p", "..p..", ".ppp.", ".ppp."],
    colors: { p: "#f2b134" },
  },
} as const satisfies Record<string, Art>;
export type TreatKind = keyof typeof TREAT_ART;
/** Treats that fill the energy bar (one per stage scenery). */
export type FoodKind = Extract<
  TreatKind,
  "snack" | "melon" | "potato" | "jerky" | "porridge"
>;

export const EFFECT_ART = {
  // Under the paws on the second jump.
  puff: { rows: [".cc.cc.", "cccccc.", ".ccccc."], colors: { c: COLORS.puff } },
  // A bump.
  star: {
    rows: ["..s..", ".sss.", "sssss", ".sss.", "..s.."],
    colors: { s: COLORS.star },
  },
} as const satisfies Record<string, Art>;

// --- The park ---------------------------------------------------------------
export const SCENERY_ART = {
  cloud: { rows: CLOUD, colors: WALK_GAME_COLORS },
  smallCloud: { rows: SMALL_CLOUD, colors: WALK_GAME_COLORS },
  tree: { rows: TREE, colors: WALK_GAME_COLORS },
  leaf: { rows: LEAF, colors: WALK_GAME_COLORS },
  flower: { rows: FLOWER, colors: WALK_GAME_COLORS },
} as const satisfies Record<string, Art>;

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

export const kkamiArt = (pose: KkamiPose): Art =>
  pose.startsWith("run")
    ? KKAMI_RUN[Number(pose.slice(3))]
    : KKAMI_POSES[pose as keyof typeof KKAMI_POSES];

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
  // 뛰지 않기: 머리 바로 위로 날아오는 참새 (날갯짓은 BIRD_FLAP과 번갈아).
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
} as const satisfies Record<string, Art>;
export type ObstacleKind = keyof typeof OBSTACLE_ART;

/** The sparrow's other wing beat. */
export const BIRD_FLAP: Art = {
  rows: ["......", "......", "ykbbbb", ".bwwbb", "..BBb.", "...BB."],
  colors: SPARROW,
};

/**
 * Overhead obstacles hang this high (bottom, px above the path): just over
 * the head of Kkami running (54px), well under a jump.
 */
const OVERHEAD_LIFT = 62;
export const OVERHEAD: Partial<Record<ObstacleKind, number>> = {
  bird: OVERHEAD_LIFT,
  arch: OVERHEAD_LIFT,
};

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
/** The beam's top at each end (px above the paw line). */
const BEAM_LEFT = OVERHEAD_LIFT + (ARCH.band + 1) * CELL;
const BEAM_RIGHT = BEAM_LEFT + ARCH_RISE * CELL;
/** Feet: the near post on the path's front edge, the far one on its back edge. */
const NEAR_FOOT = -36;
const FAR_FOOT = 18;

/** `x`: from the obstacle's left (px). `foot`: the picture's bottom above the paw line (px). */
export type Layer = { art: Art; x: number; foot: number };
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
} as const satisfies Record<string, Art>;
export type TreatKind = keyof typeof TREAT_ART;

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

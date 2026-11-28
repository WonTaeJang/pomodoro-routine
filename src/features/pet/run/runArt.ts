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
} as const satisfies Record<string, Art>;
export type ObstacleKind = keyof typeof OBSTACLE_ART;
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

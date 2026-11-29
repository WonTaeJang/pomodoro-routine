// 산책 놀이 (I-076): 산책하기를 누르면 게임기 화면 안에서 놀이를 고름.
// 친밀도 레벨 n이 되면 n번째 놀이가 열림(1~5). 아직 만드는 중인 놀이는 보이기만 함

export const WALK_GAMES = [
  // 지금의 재료 모으기 산책
  { id: "walk", level: 1, ready: true },
  // 장애물 달리기 (I-077)
  { id: "run", level: 2, ready: true },
  // 댄스 스텝 (I-078)
  { id: "dance", level: 3, ready: true },
] as const satisfies readonly { id: string; level: number; ready: boolean }[];

export type WalkGame = (typeof WALK_GAMES)[number];
export type WalkGameId = WalkGame["id"];

/** The game is open at this affinity level. */
export const isGameOpen = (game: WalkGame, level: number) =>
  level >= game.level;

/** What a game's card says it is: locked, open but not made yet, or ready. */
export function gameState(game: WalkGame, level: number) {
  if (!isGameOpen(game, level)) return "locked";
  return game.ready ? "ready" : "soon";
}

// 카드 그림: 42×26칸의 공원 산책길에 까미
const W = 42;
const H = 26;
type Grid = string[][];
const stamp = (grid: Grid, rows: readonly string[], x0: number, y0: number) =>
  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      if (cell !== "." && grid[y0 + y]?.[x0 + x] !== undefined)
        grid[y0 + y][x0 + x] = cell;
    }),
  );

// 옆에서 본 까미(오른쪽을 봄): 걷기와 점프. 장애물 달리기(run/runArt)도 이 그림으로 달림
export const KKAMI = [
  "..........k...",
  ".........kkk..",
  "k........kkkkn",
  ".k.......kwkkk",
  "..kkkkkkkkkkk.",
  "..kkkkkkkkkr..",
  "..kkkkkkkkk...",
  "..k.k....k.k..",
  "..k.k....k.k..",
];
const KKAMI_JUMP = [
  "..........k...",
  ".........kkk..",
  "k........kkkkn",
  ".k.......kwkkk",
  "..kkkkkkkkkkk.",
  "..kkkkkkkkkr..",
  ".kkkkkkkkkk...",
  "kk.........kk.",
];
export const LEAF = [".L.", "LLL", ".g."];
export const FLOWER = [".F.", "FfF", ".F."];
export const TREE = [".LLL.", "LLLLL", "LgLLL", ".LLL.", "..t..", "..t.."];
export const ROCK = ["..RRR..", ".RRRRR.", "RRRRqRR", "RqRRRRq"];
export const PUDDLE = [".BBBBBB.", "BbBBBBbB"];
export const CLOUD = ["..cccc..", ".cccccc.", "cccccccc"];
export const SMALL_CLOUD = [".ccc.", "ccccc"];
const SPEED = ["c.c", "...", "c.c"];

/** Sky above, a grass strip, the path, grass below; specks on the path. */
function park(): Grid {
  const grid = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (): string =>
      y < 8 ? "S" : y < 16 ? "s" : y < 18 ? "G" : y < 23 ? "p" : "G",
    ),
  );
  for (let x = 1; x < W; x += 5) grid[20 + (x % 3)][x] = "P";
  stamp(grid, CLOUD, 4, 2);
  stamp(grid, SMALL_CLOUD, 28, 4);
  return grid;
}

// 댄스 스텝 카드: 막이 걸린 보라 무대, 조명 아래 폴짝 뛰는 까미, 떠다니는 음표와 관객
const NOTE_MARK = ["..##", "..#.", ".##.", "##.."];
const FAN = ["A.A", "eAe"];
function stage(): Grid {
  const grid = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x): string =>
      y < 3
        ? x % 4 < 2
          ? "U"
          : "u"
        : y < 19
          ? y < 11
            ? "V"
            : "v"
          : y < 22
            ? (x >> 2) % 3 === 0
              ? "Y"
              : "D"
            : "Q",
    ),
  );
  // The spotlight widens down to the floor.
  for (let y = 3; y < 19; y++)
    for (let x = 0; x < W; x++)
      if (Math.abs(x - 21) < 3 + (y - 3) * 0.55) grid[y][x] = "l";
  return grid;
}

export const WALK_GAME_COLORS = {
  k: "#2b2320",
  n: "#1a1412",
  w: "#ffffff",
  r: "#d0383a",
  S: "#e8f4f8",
  s: "#cfe8f2",
  c: "#ffffff",
  G: "#7dbf6a",
  g: "#5a9a4c",
  L: "#6fae4a",
  t: "#a8792a",
  p: "#d9c29a",
  P: "#c4a878",
  F: "#f29bb4",
  f: "#f2c94c",
  R: "#9a948a",
  q: "#7d776d",
  B: "#6aa9d8",
  b: "#4f8ac0",
  // The dance stage
  U: "#d04a5e",
  u: "#b8324a",
  V: "#3c2f6e",
  v: "#4f3d86",
  l: "#64519a",
  Y: "#f6d27a",
  D: "#4a3a7c",
  Q: "#2a2050",
  A: "#4a3d80",
  e: "#fff3c4",
  N: "#9fd39a",
  M: "#f4b6bf",
};

/** A game's picture on its card: Kkami out on the park path. */
export function walkGameArt(id: WalkGameId): string[] {
  if (id === "dance") {
    const grid = stage();
    stamp(grid, KKAMI_JUMP, 14, 9);
    stamp(
      grid,
      NOTE_MARK.map((r) => r.replaceAll("#", "Y")),
      5,
      6,
    );
    stamp(
      grid,
      NOTE_MARK.map((r) => r.replaceAll("#", "N")),
      33,
      5,
    );
    stamp(
      grid,
      NOTE_MARK.map((r) => r.replaceAll("#", "M")),
      36,
      12,
    );
    for (let x = 3; x < W - 2; x += 7) stamp(grid, FAN, x, 23);
    return grid.map((row) => row.join(""));
  }
  const grid = park();
  if (id === "walk") {
    stamp(grid, KKAMI, 12, 12);
    stamp(grid, LEAF, 30, 18);
    stamp(grid, FLOWER, 36, 19);
    stamp(grid, LEAF, 4, 19);
    stamp(grid, TREE, 34, 10);
  } else {
    stamp(grid, KKAMI_JUMP, 13, 6);
    stamp(grid, SPEED, 7, 10);
    stamp(grid, ROCK, 17, 16);
    stamp(grid, PUDDLE, 32, 19);
    stamp(grid, LEAF, 3, 18);
  }
  return grid.map((row) => row.join(""));
}

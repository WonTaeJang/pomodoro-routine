import type { EditionId, Material, Slot } from "../furniture";
import type { ItemId } from "../items";
import type { DailyBox } from "../profile";
import { blackKeyAfter, JAZZ, STARRY } from "../roomArt";
import { KKAMI_POSES, TREAT_ART } from "../run/runArt";
import { WALK_GAME_COLORS, walkGameArt, type WalkGameId } from "../walkGames";

// 돌봄 기계의 도트 아이콘. 한 글자가 한 칸이고 '.'은 비워 둡니다.
// 색은 방 그림과 같은 고정 팔레트라 라이트/다크 모드에서 바뀌지 않습니다.

type Pixels = { rows: string[]; colors: Record<string, string> };

// 금빛 아이콘(레벨업·궁전)과 궁전 왕관이 함께 쓰는 색
const GOLD = "#d79a2b";
const GOLD_SHADE = "#a8792a";
const RUBY = "#c8283f";
// VIP 에디션 리본 (_device.scss의 $stage-pink와 같은 핫핑크)
const RIBBON = { P: "#d93f86", p: "#ff6fb1", h: "#ffc2df", K: "#b82a6c" };
// VIP 선물 상자 (I-070): VIP 에디션과 같은 연보라 상자에 핫핑크 리본, 금 반짝이
const GIFT_COLORS = {
  P: RIBBON.P,
  p: "#ff8fc6",
  K: RIBBON.p,
  L: "#5a3fa8",
  l: "#c2adf2",
  B: "#6d52c4",
  b: "#a58be6",
  h: "#e6ddfb",
  s: "#ffd66b",
  w: "#fff6c8",
};

/** One path per colour; `cellClass` names the cells of a colour (a blinking nose). */
function pixelPaths(
  { rows, colors }: Pixels,
  cellClass?: Record<string, string | undefined>,
) {
  return Object.entries(colors).map(([key, color]) => {
    let d = "";
    rows.forEach((row, y) =>
      [...row].forEach((cell, x) => {
        if (cell === key) d += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return <path key={key} d={d} fill={color} className={cellClass?.[key]} />;
  });
}

function PixelIcon({
  art,
  size = 14,
  cellClass,
}: {
  art: Pixels;
  size?: number;
  cellClass?: Record<string, string | undefined>;
}) {
  const width = art.rows[0].length;
  const height = art.rows.length;
  return (
    <svg
      width={(size * width) / height}
      height={size}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {pixelPaths(art, cellClass)}
    </svg>
  );
}

const HEART_ROWS = [
  ".##.##.",
  "#o#####",
  "#######",
  ".#####.",
  "..###..",
  "...#...",
];
const HEART = { rows: HEART_ROWS, colors: { "#": "#d9707c", o: "#ffd1d6" } };
const BONE = {
  rows: [".##...##.", "#oo###oo#", ".#ooooo#.", "#oo###oo#", ".##...##."],
  colors: { "#": "#b07a3c", o: "#e6b766" },
};
const PAW = {
  rows: [
    ".#.#.#.",
    ".#.#.#.",
    "#.....#",
    "#.###.#",
    "..###..",
    ".#####.",
    ".##.##.",
  ],
  colors: { "#": "#4f7a55" },
};

const STATUS = {
  idle: {
    rows: [
      "..####..",
      ".######.",
      "##o##o##",
      "########",
      "#o####o#",
      "##oooo##",
      ".######.",
      "..####..",
    ],
    colors: { "#": "#e3a842", o: "#7a4e14" },
  },
  happy: HEART,
  sleeping: {
    rows: [
      ".....###",
      "......#.",
      ".....###",
      "#####...",
      "...#....",
      "..#.....",
      ".#......",
      "#####...",
    ],
    colors: { "#": "#7486ad" },
  },
  startled: {
    rows: ["##", "##", "##", "##", "##", "..", "##", "##"],
    colors: { "#": "#d08a2b" },
  },
  snacking: BONE,
  walk: PAW,
  decorate: {
    rows: [
      "......##",
      ".....###",
      "....###.",
      "...###..",
      "..oo#...",
      ".oooo...",
      "oooo....",
      "oo......",
    ],
    colors: { "#": "#a6735a", o: "#d0703f" },
  },
  // 궁전 에디션 안내 (I-067)
  palace: {
    rows: [
      "#..##..#",
      "##.##.##",
      "########",
      "##o##o##",
      "########",
      "ssssssss",
    ],
    colors: { "#": GOLD, o: RUBY, s: GOLD_SHADE },
  },
  // VIP 에디션 안내: 핑크 리본
  stage: {
    rows: [
      "PP....PP",
      "PpPKKPpP",
      "PppKKppP",
      "PPPKKPPP",
      "..P..P..",
      ".P....P.",
    ],
    colors: RIBBON,
  },
  // 별빛 천문대 에디션 안내 (I-082): 반짝이는 금빛 별
  star: {
    rows: [
      "...Y...y",
      "..YWY...",
      "YYYWYYY.",
      ".YYYYY..",
      ".YY.YY.y",
      "Y.....Y.",
    ],
    colors: { Y: STARRY.brass, W: STARRY.glow, y: STARRY.brassLight },
  },
  // 재즈 클럽 에디션 안내 (I-083): 금빛 8분음표 (방 위로 떠오르는 음표도 같은 그림)
  jazz: {
    rows: [
      "...Yy...",
      "...YYy..",
      "...Y.Yy.",
      "...Y..Y.",
      ".YYY....",
      "YYYY....",
      ".YY.....",
    ],
    colors: { Y: JAZZ.brassLight, y: JAZZ.brass },
  },
  // 크리스마스 에디션 안내 (I-075): 빨간 코 루돌프
  christmas: {
    rows: [
      "T.T..T.T",
      ".TT..TT.",
      "..DDDD..",
      ".DeDDeD.",
      "..DDDD..",
      "...NN...",
    ],
    colors: { T: "#c9a06a", D: "#8a5a35", e: "#2b2320", N: "#e0353b" },
  },
  // 눈송이 상자 안내: 작은 눈송이
  snow: {
    rows: [".#.#.#.", "..###..", "###.###", "..###..", ".#.#.#."],
    colors: { "#": "#4f8fc8" },
  },
  // VIP 선물 상자 안내: 작은 선물 상자
  gift: {
    rows: [
      "..P..P..",
      "...PP...",
      "LLLKKLLL",
      ".bbKKbb.",
      ".bbKKbb.",
      ".BBKKBB.",
    ],
    colors: GIFT_COLORS,
  },
  levelUp: {
    rows: [
      "...##...",
      "...##...",
      "..####..",
      "########",
      "########",
      "..####..",
      "...##...",
      "...##...",
    ],
    colors: { "#": GOLD },
  },
} satisfies Record<string, Pixels>;

export type PetStatusIcon = keyof typeof STATUS;

const BOX = {
  rows: [
    ".######.",
    "#oooooo#",
    "#oooooo#",
    "########",
    "#ooyyoo#",
    "#ooyyoo#",
    "#oooooo#",
    "########",
  ],
  colors: { "#": "#6a4a2c", o: "#c48a4f", y: "#f2c94c" },
};

const ITEM_ART = {
  leaf: {
    rows: [
      "......##",
      "....####",
      "..####o#",
      ".###o###",
      ".##o####",
      "##o####.",
      "#o###...",
      "o.......",
    ],
    colors: { "#": "#79a85f", o: "#4f7a3f" },
  },
  twig: {
    rows: [
      "......##",
      ".....#..",
      "..#.##..",
      "...##...",
      "...#....",
      "..#.....",
      ".#......",
      "#.......",
    ],
    colors: { "#": "#8a6239" },
  },
  stone: {
    rows: [
      "........",
      "..####..",
      ".#oo###.",
      "#o######",
      "########",
      "########",
      ".######.",
      "........",
    ],
    colors: { "#": "#8f8c86", o: "#c4c0b8" },
  },
  pinecone: {
    rows: [
      "...##...",
      "..#oo#..",
      ".#o##o#.",
      ".##oo##.",
      "#o#oo#o#",
      ".#o##o#.",
      "..#oo#..",
      "...##...",
    ],
    colors: { "#": "#6e4a2a", o: "#b07a45" },
  },
  flower: {
    rows: [
      "..#.#..",
      ".#####.",
      "##yyy##",
      ".#yyy#.",
      "##yyy##",
      ".#####.",
      "...g...",
      "..gg...",
    ],
    colors: { "#": "#e48aa0", y: "#f2c94c", g: "#6f9c5a" },
  },
  // 야구공: 다른 아이템보다 한 칸 큰 10×10이라 휜 솔기가 또렷합니다.
  ball: {
    rows: [
      "...####...",
      ".##rwwr##.",
      ".#rwwwwr#.",
      "#wrwwwwrw#",
      "#wwrwwrww#",
      "#wwrwwrww#",
      "#wrwwwwrw#",
      ".#rwwwwr#.",
      ".##rssr##.",
      "...####...",
    ],
    colors: { "#": "#8a7f72", w: "#fbf8f1", r: "#d9534f", s: "#ddd3c2" },
  },
  // 별 조각 (I-081, 시안 C): 반짝 꼬리를 단 별똥별. 장애물 달리기마다 하나.
  star: {
    rows: [
      "......#.",
      "..##.#o#",
      ".#oo#.#.",
      "#oyyo#..",
      "#oyyo#..",
      ".#oo#...",
      "..##....",
      "........",
    ],
    colors: { "#": "#e0a52a", o: "#f6d264", y: "#fff6cc" },
  },
  // 음표 (I-078, 시안 A): 무대 보라색 8분음표. 댄스 스텝마다 하나.
  note: {
    rows: [
      "....##..",
      "....#o#.",
      "....#.o#",
      "....#..#",
      "..###...",
      ".#oyo#..",
      ".#ooo#..",
      "..###...",
    ],
    colors: { "#": "#6a4bb0", o: "#a58be0", y: "#e9e0fb" },
  },
} satisfies Record<ItemId, Pixels>;

const silhouette = ({ rows, colors }: Pixels): Pixels => ({
  rows,
  colors: Object.fromEntries(
    Object.keys(colors).map((key) => [key, "#6b5f55"]),
  ),
});

/** A found item, or its silhouette while it has not been found yet. */
export function ItemIcon({
  item,
  size = 14,
  unknown = false,
}: {
  item: ItemId;
  size?: number;
  unknown?: boolean;
}) {
  const art = ITEM_ART[item];
  return <PixelIcon art={unknown ? silhouette(art) : art} size={size} />;
}

/** A heart earned by reaching a level, or its silhouette before the first. */
// 사이클 보상 발바닥 도장: 금색 동전에 찍힌 발바닥 (할 일의 🐾 개수와 헷갈리지 않게 동전 모양)
const PAW_COIN = {
  rows: [
    "....###....",
    "..##ooo##..",
    ".#hxoxoxo#.",
    ".#oxoxoxo#.",
    "#oxoooooxo#",
    "#oxoxxxoxo#",
    "#oooxxxooo#",
    ".#oxxxxxo#.",
    ".#oxxoxxo#.",
    "..##ooo##..",
    "....###....",
  ],
  colors: { "#": "#b8862b", o: "#f2c45a", h: "#fbe3a0", x: "#8a5a2b" },
};

/** The paw stamp from finishing a cycle (I-066). */
export function PawItemIcon({
  size = 14,
  unknown = false,
}: {
  size?: number;
  unknown?: boolean;
}) {
  return (
    <PixelIcon art={unknown ? silhouette(PAW_COIN) : PAW_COIN} size={size} />
  );
}

// 말풍선 장식 (I-066): 뭉게구름, 우표 소인, 게임 대화창의 ▼
const BUBBLE_DECOR = {
  cloud: {
    rows: [
      "....####....",
      "..##oooo#...",
      ".#oooooooo#.",
      "#ooooooooo#.",
      "#oooooooooo#",
      ".##########.",
    ],
    colors: { "#": "#b9c7d8", o: "#ffffff" },
  },
  postmark: {
    rows: [
      "....#####....",
      "..##.....##..",
      ".##.......##.",
      ".#..#.#.#..#.",
      "#...#.#.#...#",
      "#..#.....#..#",
      "#..#.###.#..#",
      "#....###....#",
      "#...#####...#",
      ".#..##.##..#.",
      ".##.......##.",
      "..##.....##..",
      "....#####....",
    ],
    colors: { "#": "#c8664a" },
  },
  more: {
    rows: ["#####", ".###.", "..#.."],
    colors: { "#": "#f2c45a" },
  },
  // 크리스마스 말풍선: 위에 쌓인 눈, 호랑가시
  snowCap: {
    rows: [
      "....######......",
      "..##oooooo##....",
      ".#oooooooooo###.",
      "#oooooooooooooo#",
      "oooooooooooooooo",
    ],
    colors: { "#": "#d3e3ef", o: "#ffffff" },
  },
  holly: {
    rows: [
      "gg.......gg",
      "gdgg...ggdg",
      ".gddg.gddg.",
      "..ggdrdgg..",
      "....rrr....",
      ".....r.....",
    ],
    colors: { g: "#4f8a5b", d: "#2f6b45", r: "#d0383a" },
  },
  // 오선지 말풍선 (음표, I-083): 까만 8분음표
  note: {
    rows: ["..##", "..#.", "..#.", ".##.", "##..", "##.."],
    colors: { "#": "#2b2523" },
  },
  // 밤하늘 말풍선 (별 조각, I-082): 초승달
  moon: {
    rows: ["..###", ".##..", "##...", "##...", "##...", ".##..", "..###"],
    colors: { "#": "#f6d264" },
  },
  sparkle: {
    rows: [
      "...#...",
      "...#...",
      "..#o#..",
      "##ooo##",
      "..#o#..",
      "...#...",
      "...#...",
    ],
    colors: { "#": "#ffc94a", o: "#fff6c8" },
  },
} satisfies Record<string, Pixels>;

/** A decoration drawn on a speech bubble. */
export function BubbleDecorIcon({
  decor,
  size,
}: {
  decor: keyof typeof BUBBLE_DECOR;
  size: number;
}) {
  return <PixelIcon art={BUBBLE_DECOR[decor]} size={size} />;
}

export function HeartItemIcon({
  size = 14,
  unknown = false,
}: {
  size?: number;
  unknown?: boolean;
}) {
  return <PixelIcon art={unknown ? silhouette(HEART) : HEART} size={size} />;
}

/** Anything a recipe needs: a walk find, a heart or a paw stamp, about the same size. */
export function MaterialIcon({ material }: { material: Material }) {
  if (material === "heart") return <HeartItemIcon size={10} />;
  if (material === "stamp") return <PawItemIcon size={12} />;
  if (material === "snow") return <SnowflakeIcon size={12} />;
  return <ItemIcon item={material} size={12} />;
}

const MAP = {
  home: {
    rows: ["...#...", "..###..", ".#####.", "#######", ".##o##.", ".##o##."],
    colors: { "#": "#a6735a", o: "#5e5246" },
  },
  find: {
    rows: ["..#..", "..#..", "#####", "..#..", "..#.."],
    colors: { "#": "#e0a92b" },
  },
} satisfies Record<string, Pixels>;

/** Stops on the walk map: home (A, C) and the find (B). */
export function MapIcon({ stop }: { stop: keyof typeof MAP }) {
  return <PixelIcon art={MAP[stop]} size={stop === "home" ? 11 : 9} />;
}

export function WalkerIcon() {
  return <PixelIcon art={PAW} size={11} />;
}

export function StatusIcon({ status }: { status: PetStatusIcon }) {
  return <PixelIcon art={STATUS[status]} />;
}

/** The energy bar's bone in the run (I-077). */
export function EnergyIcon() {
  return <PixelIcon art={BONE} size={12} />;
}

/** An empty stamp slot: the header's shade, so it reads as not yet found. */
const STAMP_EMPTY = "#d8cfb0";
/** A paw stamp in the run's header: gold once found, a pale outline before (I-080). */
export function RunStampIcon({ found }: { found: boolean }) {
  const { rows, colors } = TREAT_ART.stamp;
  return (
    <PixelIcon
      art={{ rows: [...rows], colors: found ? colors : { p: STAMP_EMPTY } }}
      size={11}
    />
  );
}

/** The soft scarf in the run's header while Kkami wears it (I-080). */
export function RunScarfIcon() {
  const { rows, colors } = TREAT_ART.scarf;
  return <PixelIcon art={{ rows: [...rows], colors }} size={13} />;
}

/** The tomato timer in the run's header while time runs slow (I-080). */
export function RunTomatoIcon() {
  const { rows, colors } = TREAT_ART.tomato;
  return <PixelIcon art={{ rows: [...rows], colors }} size={13} />;
}

/** The run's result card: the small Kkami sitting, worn out (I-077). */
export function RunTiredIcon({ size = 66 }: { size?: number }) {
  const { rows, colors } = KKAMI_POSES.tired;
  return <PixelIcon art={{ rows: [...rows], colors }} size={size} />;
}

// 궁전 에디션 본체 윗변에 앉는 왕관: 본체 금테(_device.scss의 $palace-gold)와
// 같은 밝은 금, 더 밝은 금 장식, 루비 두 알
const PALACE_CROWN = {
  rows: [
    "g....g....g",
    "gg..ggg..gg",
    "ggg.glg.ggg",
    "ggggrgrgggg",
    "sssssssssss",
  ],
  colors: { g: "#e2b54c", l: "#f6dc8a", r: RUBY, s: GOLD_SHADE },
};
// VIP 에디션 본체 윗변에 묶은 큰 리본: 고리 둘, 매듭, 아래로 꼬리 둘
const STAGE_RIBBON = {
  rows: [
    ".PPP.....PPP.",
    "PpppP...PpppP",
    "PphppPKPpphpP",
    "PpppppKpppppP",
    "PpppPPKPPpppP",
    ".PPP.PpP.PPP.",
    ".....P.P.....",
    "....PP.PP....",
  ],
  colors: RIBBON,
};
// VIP 선물 상자: 닫힌 상자(방 바닥)와 뚜껑이 열린 상자(여는 팝업)
const GIFT_BOX = {
  rows: [
    "...PPP..PPP...",
    "..PpppPPpppP..",
    "...PPPKKPPP...",
    "LLLLLLKKLLLLLL",
    "LhllllKKllllhL",
    "LLLLLLKKLLLLLL",
    ".BBBBBKKBBBBB.",
    ".BhbbbKKbbbbB.",
    ".BbbbbKKbbbbB.",
    ".BbbbbKKbbbbB.",
    ".BbbbbKKbbbbB.",
    ".BBBBBKKBBBBB.",
  ],
  colors: GIFT_COLORS,
};
const GIFT_OPEN = {
  rows: [
    "..s........s....",
    ".sws......sws...",
    "..s..PPP.PPP.s..",
    "....PpppPpppP...",
    "..LLLLLLKKLLLLLL",
    "..LhllllKKllllhL",
    "..LLLLLLKKLLLLLL",
    "......s.........",
    ".....sws...s....",
    ".s....s...sws...",
    "sws........s....",
    ".s.BBBBBKKBBBBB.",
    "...BbbbbKKbbbbB.",
    "...BbbbbKKbbbbB.",
    "...BbbbbKKbbbbB.",
    "...BBBBBKKBBBBB.",
  ],
  colors: GIFT_COLORS,
};
// 눈송이 상자 (I-074): VIP 상자와 같은 모양, 파란 상자에 빨간 리본
const SNOW_BOX_COLORS = {
  ...GIFT_COLORS,
  P: "#a82a2f",
  p: "#e0504a",
  K: "#d83a3a",
  L: "#3f78ad",
  l: "#a9d3ee",
  B: "#5b93c6",
  b: "#8fc1e6",
  h: "#e3f3fb",
  s: "#ffffff",
  w: "#cfe6f5",
};
// 눈송이: 가지마다 V자 잔가지가 달린 결정
const SNOWFLAKE = {
  rows: [
    "......#......",
    "...#..#..#...",
    "....#.#.#....",
    ".#...###...#.",
    "..#...#...#..",
    "...#.o#o.#...",
    "######o######",
    "...#.o#o.#...",
    "..#...#...#..",
    ".#...###...#.",
    "....#.#.#....",
    "...#..#..#...",
    "......#......",
  ],
  colors: { "#": "#4f8fc8", o: "#a9d3ee" },
};
/** A snowflake: the winter material from snow boxes (I-074). */
export function SnowflakeIcon({ size = 14 }: { size?: number }) {
  return <PixelIcon art={SNOWFLAKE} size={size} />;
}

const BOX_ART: Record<DailyBox, { closed: Pixels; open: Pixels }> = {
  gift: { closed: GIFT_BOX, open: GIFT_OPEN },
  snow: {
    closed: { rows: GIFT_BOX.rows, colors: SNOW_BOX_COLORS },
    open: { rows: GIFT_OPEN.rows, colors: SNOW_BOX_COLORS },
  },
};
/** A daily box (VIP gift, winter snow), closed or opened: one shape, two colours. */
export function BoxIcon({
  box,
  open = false,
  size,
}: {
  box: DailyBox;
  open?: boolean;
  size: number;
}) {
  const art = BOX_ART[box];
  return <PixelIcon art={open ? art.open : art.closed} size={size} />;
}

/** What sits on the device's top edge in each edition. */
export function EditionMark({
  edition,
}: {
  edition: Exclude<EditionId, "christmas" | "star" | "jazz">;
}) {
  return edition === "palace" ? (
    <PixelIcon art={PALACE_CROWN} size={20} />
  ) : (
    <PixelIcon art={STAGE_RIBBON} size={32} />
  );
}

// 크리스마스 에디션 (I-075): 게임기가 썰매. 위에 선물 짐과 고삐 맨 루돌프, 아래에 금빛 썰매 날.
// 방에서는 1분에 한 번쯤 산타 썰매가 날아감. 루돌프 코(N)는 깜빡임
const SLEIGH_COLORS = {
  R: "#c8343a",
  r: "#8e1f28",
  S: "#e04848",
  Y: "#e2b54c",
  y: GOLD_SHADE,
  W: "#fbf7ee",
  s: "#f2c7a0",
  m: "#f29b9b",
  e: "#2b2320",
  B: "#a3713f",
  b: "#71492a",
  T: "#d8b47a",
  G: "#4f8a5b",
  g: "#2f6b45",
  P: "#4a7fd0",
  p: "#2f5aa0",
  L: "#f2c94c",
  D: "#8a5a35",
  d: "#5e3b22",
  c: "#e3c79b",
  h: "#3a2a1c",
  N: "#ff3b3b",
};
// 선물 짐: 초록 상자를 얹은 빨간 상자, 선물 자루, 파란 상자
const SLEIGH_CARGO = [
  "..R.R..............",
  ".GGRGG.............",
  ".RRRRR...b..b......",
  ".GGRGG....bb.......",
  ".ggRgg..bBBBBb.....",
  "RRRLRRRbBBBBBBb....",
  "LLLLLLLbBBBBBBb....",
  "RRRLRRRbBBBTBBPPWPP",
  "RRRLRRRbBBBBBBWWWWW",
  "RRRLRRRbBBBBBBPPWPP",
  "rrrLrrrbbbbbbbppWpp",
];
// 오른쪽을 보는 루돌프: 뿔, 빨간 코, 크림빛 배
const REINDEER = [
  ".........T..T.....",
  ".........TT.T.T...",
  "..........TTTT....",
  "..........DDDd....",
  ".........DDDDDDD..",
  ".........DDeDDDDDN",
  ".........DDDDDD...",
  "d.......DDDD......",
  "DDDDDDDDDDDD......",
  "DDDDDDDDDDDD......",
  ".DcccccccDDD......",
  ".D.D.....D.D......",
  ".d.d.....d.d......",
];
// 썰매 날의 앞머리: 바닥에서 말려 올라감
const SLEIGH_CURL = [
  "...YYY..",
  "..Y...Y.",
  "..Y....Y",
  "...YY..Y",
  ".......Y",
  ".......Y",
  "......Yy",
  "YYYYYYy.",
  "yyyyyy..",
];
// 방을 날아가는 썰매: 선물 자루를 싣고 산타가 탐
const SLEIGH = [
  "....bBBb.........SSSW......",
  "...bBBBBb.......SSSS.......",
  "...bBBBBBb.....WWWWWW......",
  "..GGgbBBBb.....sesses......",
  "..GLGPPLPb.....WmssmW......",
  "..GLGPLPPb.....WWWWWW......",
  "YRRRRRRRRRRRRRSSWWSSRR.....",
  "yRRRRRRRRRRRRRSSSeSSSRRR...",
  ".rRRRRRRRRRRRRRRRRRRRRRRR..",
  "..rRRRRRRRRRRRRRRRRRRRRRrRR",
  "...YYYYYYYYYYYYYYYYYYY..rR.",
  "....y....y.......y....y....",
  "..YYYYYYYYYYYYYYYYYYYYYYY..",
];
// 날아가는 썰매 행렬: 썰매, 고삐(가운데 빈칸), 한 칸 높이 선 루돌프
const REIN = { row: 8, from: 24, to: 32 };
const SLEIGH_TEAM = Array.from({ length: REINDEER.length + 1 }, (_, y) => {
  const sleigh = (SLEIGH[y - 1] ?? "").padEnd(REIN.to, ".");
  const rein = sleigh.slice(REIN.from);
  return (
    sleigh.slice(0, REIN.from) +
    (y === REIN.row ? rein.replaceAll(".", "h") : rein) +
    (REINDEER[y] ?? "")
  );
});
const SLEIGH_PARTS = {
  cargo: SLEIGH_CARGO,
  deer: REINDEER,
  curl: SLEIGH_CURL,
  team: SLEIGH_TEAM,
};

/**
 * A piece of the Christmas sleigh, `cell` pixels per cell (3 on the device).
 * Rudolph's nose takes `noseClass`.
 */
export function SleighArt({
  part,
  cell = 3,
  noseClass,
}: {
  part: keyof typeof SLEIGH_PARTS;
  cell?: number;
  noseClass?: string;
}) {
  const rows = SLEIGH_PARTS[part];
  return (
    <PixelIcon
      art={{ rows, colors: SLEIGH_COLORS }}
      size={rows.length * cell}
      cellClass={{ N: noseClass }}
    />
  );
}

// 별빛 천문대 에디션 (I-082): 본체 오른쪽 위 배지의 강아지 별자리(왼쪽을 보고 선 강아지:
// 코·이마·늘어진 귀·등·말려 올라간 꼬리·앞발·뒷발), 방을 가끔 지나가는 별똥별
const STARRY_COLORS = {
  Y: STARRY.glow,
  y: STARRY.brassLight,
  o: STARRY.brass,
  l: STARRY.line,
  f: STARRY.far,
};
const DOG_CONSTELLATION = [
  ".............................y..",
  "....f.......................yYy.",
  ".........y........f..........y..",
  "........yYy..................l..",
  ".......llyll..........f.....l...",
  "......l.....y...............y...",
  ".....y......ll.............l....",
  "...ll.......l.l...........yl....",
  ".yl..........l.ylllllylllyYy....",
  "yYy..........l............y.....",
  ".yll.........o............l.....",
  "....lyl.....oYo...........l.....",
  ".......lll.o.o............l....f",
  "..........oYolllllllyll...l.....",
  "...........o...........llly.....",
  "...........l..............l.....",
  "...........l..............l.....",
  "..f........l.............l......",
  "...........l.............l......",
  "...........y.....f.......y......",
  "..........yYy...........yYy.....",
  "...........y.............y......",
];
/** Falling to the lower left: a bright head, its tail fading up and right. */
const SHOOTING_STAR = [
  "..............ttt",
  "...........tttT..",
  "........ssTTT....",
  ".....sSSS........",
  "..yyS............",
  "YYy..............",
  "Yy...............",
];
const SHOOTING_COLORS = {
  Y: STARRY.glow,
  y: STARRY.brassLight,
  S: "rgb(246 210 100 / 80%)",
  s: "rgb(246 210 100 / 60%)",
  T: "rgb(246 210 100 / 40%)",
  t: "rgb(246 210 100 / 20%)",
};
export function ConstellationArt({ cell = 2 }: { cell?: number }) {
  return (
    <PixelIcon
      art={{ rows: DOG_CONSTELLATION, colors: STARRY_COLORS }}
      size={DOG_CONSTELLATION.length * cell}
    />
  );
}
export function ShootingStarArt({ cell = 2 }: { cell?: number }) {
  return (
    <PixelIcon
      art={{ rows: SHOOTING_STAR, colors: SHOOTING_COLORS }}
      size={SHOOTING_STAR.length * cell}
    />
  );
}

// 산책 놀이 카드 (I-076): 공원 산책길의 까미, 잠긴 놀이의 자물쇠
const gameArt = (game: WalkGameId): Pixels => ({
  rows: walkGameArt(game),
  colors: WALK_GAME_COLORS,
});
const WALK_GAME_ART: Record<WalkGameId, Pixels> = {
  walk: gameArt("walk"),
  run: gameArt("run"),
  dance: gameArt("dance"),
};
/** A walk game's picture, 2px per cell. */
export const WalkGameArt = ({ game }: { game: WalkGameId }) => (
  <PixelIcon
    art={WALK_GAME_ART[game]}
    size={WALK_GAME_ART[game].rows.length * 2}
  />
);
const LOCK = {
  rows: [
    "..ddddd..",
    ".d.....d.",
    ".d.....d.",
    "YYYYYYYYY",
    "YlllllllY",
    "YlllklllY",
    "YlllklllY",
    "YlllllllY",
    "yyyyyyyyy",
  ],
  colors: {
    d: "#8a8f99",
    Y: "#e2b54c",
    y: GOLD_SHADE,
    l: "#f2d27a",
    k: "#5e5246",
  },
};
export const LockIcon = () => <PixelIcon art={LOCK} size={36} />;

// 꾸미기 모드 버튼: 이전·다음·고르기·취소
const KEY_INK = { "#": "#5e5246" };
const PREV = {
  rows: ["...#", "..##", ".###", "####", ".###", "..##", "...#"],
  colors: KEY_INK,
};
const NEXT = {
  rows: ["#...", "##..", "###.", "####", "###.", "##..", "#..."],
  colors: KEY_INK,
};
const OK = {
  rows: [
    "......##",
    ".....##.",
    "#...##..",
    "##.##...",
    ".###....",
    "..#.....",
  ],
  colors: { "#": "#3f6b45" },
};
const CANCEL = {
  rows: ["##...##", ".##.##.", "..###..", ".##.##.", "##...##"],
  colors: { "#": "#a24f5c" },
};

const SKIP = {
  rows: [
    "#...#...",
    "##..##..",
    "###.###.",
    "########",
    "###.###.",
    "##..##..",
    "#...#...",
  ],
  colors: { "#": "#3f6b45" },
};

export type PadKind =
  "pet" | "feed" | "walk" | "skip" | "box" | "prev" | "next" | "ok" | "cancel";

/** 버튼 위 큰 아이콘 */
export function PadIcon({ kind }: { kind: PadKind }) {
  const art = {
    pet: HEART,
    feed: BONE,
    walk: PAW,
    box: BOX,
    skip: SKIP,
    prev: PREV,
    next: NEXT,
    ok: OK,
    cancel: CANCEL,
  }[kind];
  return (
    <PixelIcon art={art} size={kind === "ok" || kind === "cancel" ? 16 : 20} />
  );
}

// 친밀도 하트: 빈 칸, 왼쪽 절반, 가득. 칠하지 않은 칸은 흐린 색으로 남깁니다.
const HALF = Math.ceil(HEART_ROWS[0].length / 2);
const meterHeart = (filled: (x: number) => boolean): Pixels => ({
  rows: HEART_ROWS.map((row) =>
    [...row]
      .map((cell, x) => (cell === "." || filled(x) ? cell : "e"))
      .join(""),
  ),
  colors: { ...HEART.colors, e: "#cdbea4" },
});
const METER = {
  0: meterHeart(() => false),
  0.5: meterHeart((x) => x < HALF),
  1: meterHeart(() => true),
};

// 체크 표시: 글자색(currentColor)을 따라 칠함
const CHECK = {
  rows: ["......#", ".....##", "#...##.", "##.##..", ".###...", "..#...."],
  colors: { "#": "currentColor" },
};
/** A pixel check mark in the text colour (what is in the room now). */
export function CheckIcon({ size = 10 }: { size?: number }) {
  return <PixelIcon art={CHECK} size={size} />;
}

/** 친밀도 설명의 간식 줄 앞 작은 뼈 */
export function SnackRuleIcon() {
  return <PixelIcon art={BONE} size={9} />;
}

/** 친밀도 하트 한 칸. fill은 0(빈 칸), 0.5(왼쪽 절반), 1(가득) */
export function MeterHeart({ fill }: { fill: keyof typeof METER }) {
  return <PixelIcon art={METER[fill]} size={11} />;
}

// 꾸미기 탭의 자리 아이콘: 벽·바닥, 창문, 화분, 카펫, 옷
const SLOT_ART = {
  room: {
    rows: [
      "wwlwwlwwlw",
      "wwlwwlwwlw",
      "wwlwwlwwlw",
      "wwlwwlwwlw",
      "wwlwwlwwlw",
      "kkkkkkkkkk",
      "ffffbfffff",
      "ffffffffff",
      "fbffffffbf",
      "ffffffffff",
    ],
    colors: {
      w: "#f4efdf",
      l: "#d8cbb0",
      k: "#a98660",
      f: "#d3b388",
      b: "#b8956a",
    },
  },
  window: {
    rows: [
      "#########",
      "#sss#sss#",
      "#sss#sss#",
      "#sss#sss#",
      "#########",
      "#sss#sss#",
      "#ggg#ggg#",
      "#ggg#ggg#",
      "#########",
      "bbbbbbbbb",
    ],
    colors: { "#": "#fdf9ed", s: "#c4dbd7", g: "#a3c1a4", b: "#a6735a" },
  },
  pot: {
    rows: [
      "...g.g...",
      "..ggg.g..",
      ".g.ggg.g.",
      "..g.g.g..",
      "....g....",
      ".PPPPPPP.",
      ".PPPPPPd.",
      "..PPPPd..",
      "..PPPPd..",
      "..PPPPd..",
    ],
    colors: { g: "#8fbf7a", P: "#cd9a80", d: "#ab755f" },
  },
  rug: {
    rows: [
      "...rrrrr...",
      ".rrcccccrr.",
      "rcccrrrcccr",
      "rcccrrrcccr",
      ".rrcccccrr.",
      "...rrrrr...",
    ],
    colors: { r: "#c98a6a", c: "#ead5ab" },
  },
  outfit: {
    rows: [
      "..##..##..",
      ".#cc##cc#.",
      "#cccccccc#",
      "#c#cccc#c#",
      "..#cccc#..",
      "..#cccc#..",
      "..#cccc#..",
      "..######..",
    ],
    colors: { "#": "#3f4f75", c: "#c9d8ee" },
  },
  bubble: {
    rows: [
      ".########.",
      "#pppppppp#",
      "#pkkkkkkp#",
      "#pppppppp#",
      "#pkkkkppp#",
      "#pppppppp#",
      ".###.####.",
      "...#.#....",
      "....##....",
    ],
    colors: { "#": "#8a7a62", p: "#fffcf5", k: "#c9b99a" },
  },
} satisfies Record<Slot, Pixels>;

export function SlotIcon({ slot }: { slot: Slot }) {
  const art = SLOT_ART[slot];
  // The same 2px cell for all, so the rug stays low and flat.
  return <PixelIcon art={art} size={art.rows.length * 2} />;
}

// 재즈 클럽 에디션 (I-083): 게임기 윗변의 피아노 건반 뚜껑과 방 위로 떠오르는 금빛 음표
const PIANO_WHITE_KEYS = 18;
/**
 * The keys on the device's lid: white keys 3 cells wide with a seam between,
 * and black keys over the seams as on the piano rug.
 */
const PIANO_LID = (() => {
  const width = PIANO_WHITE_KEYS * 4 - 1;
  const blackAfter = (key: number) =>
    blackKeyAfter(key) && key < PIANO_WHITE_KEYS - 1;
  const row = (black: boolean) =>
    Array.from({ length: width }, (_, x) => {
      const key = Math.floor(x / 4);
      const at = x % 4;
      if (black) {
        // A black key is 3 cells: the last of one key, the seam, the next's first.
        if (at >= 2 && blackAfter(key)) return "k";
        if (at === 0 && key > 0 && blackAfter(key - 1)) return "k";
      }
      return at === 3 ? "s" : "w";
    }).join("");
  return [...Array(4).fill(row(true)), ...Array(3).fill(row(false))];
})();
export function PianoLidArt({ cell = 2 }: { cell?: number }) {
  return (
    <PixelIcon
      art={{
        rows: PIANO_LID,
        colors: { w: JAZZ.ivory, s: JAZZ.keyLine, k: JAZZ.ebony },
      }}
      size={PIANO_LID.length * cell}
    />
  );
}
export function GoldNoteArt({ cell = 2 }: { cell?: number }) {
  return <PixelIcon art={STATUS.jazz} size={STATUS.jazz.rows.length * cell} />;
}

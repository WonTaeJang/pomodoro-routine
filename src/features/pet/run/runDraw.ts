// 장애물 달리기 화면 그리기 (I-077, 단계 I-080): 단계마다 배경을 바꿔 그리고, 그 위에
// 코스와 까미. 문을 지나면 땅은 문에서 바로, 하늘과 먼 배경은 천천히 다음 단계로 바뀜.
// 도트는 기기 픽셀에 맞춰 반올림해 칠해서 크기가 소수여도 이음새 없이 또렷함.
import {
  artSize,
  CELL,
  COLORS,
  EFFECT_ART,
  FLIERS,
  KKAMI_SIZE,
  kkamiArt,
  OBSTACLE_ART,
  OBSTACLE_FRAMES,
  OBSTACLE_LAYERS,
  PUDDLE_SINK,
  SCENERY_ART,
  STREAMS,
  SURFACES,
  TREAT_ART,
  type Art,
  type ObstacleKind,
  type TreatKind,
} from "./runArt";
import { isObstacle, type Thing } from "./runCourse";
import {
  kkamiBlinks,
  kkamiPose,
  RUN,
  sliding,
  SLOW,
  STEAM,
  steamBeat,
  steamOn,
  streamParts,
  type RunState,
} from "./runGame";
import { STAGES, type Scenery } from "./runStages";

/** Leaves knocked off: sideways drift and how high each pops first. */
const LEAF_BITS = [
  [-1, 1.2],
  [-0.4, 1.6],
  [0.3, 1.4],
  [0.9, 1],
  [1.4, 0.6],
] as const;
/** The sky and far things turn to the next stage over this long (s). */
const SKY_TURN = 1;

/** What the screen shows: `width` world units across, `pixels` device px per unit. */
export type RunView = { width: number; pixels: number };

/**
 * Size a canvas to its box in device pixels: the run's height fills it and
 * the width shows as much path as fits. Null while the box has no size.
 */
export function fitRunCanvas(canvas: HTMLCanvasElement): RunView | null {
  const { clientWidth, clientHeight } = canvas;
  if (clientWidth === 0 || clientHeight === 0) return null;
  const dpr = window.devicePixelRatio || 1;
  const scale = clientHeight / RUN.height;
  canvas.width = Math.round(clientWidth * dpr);
  canvas.height = Math.round(clientHeight * dpr);
  return { width: clientWidth / scale, pixels: scale * dpr };
}

const SKY_TOP = 96;
const GRASS = RUN.ground - 30;
const PATH = RUN.ground - 18;
const VERGE = RUN.ground + 36;
const mod = (a: number, b: number) => ((a % b) + b) % b;

function painter(ctx: CanvasRenderingContext2D, pixels: number) {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    const x0 = Math.round(x * pixels);
    const y0 = Math.round(y * pixels);
    ctx.fillStyle = color;
    ctx.fillRect(
      x0,
      y0,
      Math.round((x + w) * pixels) - x0,
      Math.round((y + h) * pixels) - y0,
    );
  };
  /** Pixel art with its bottom-left corner at (x, bottom). */
  const art = (
    { rows, colors }: Art,
    x: number,
    bottom: number,
    cell = CELL,
  ) => {
    const top = bottom - rows.length * cell;
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        const color = (colors as Record<string, string>)[c];
        if (color) rect(x + i * cell, top + j * cell, cell, cell, color);
      }),
    );
  };
  /** A round blob of whole dots. */
  const disc = (cx: number, cy: number, r: number, color: string) => {
    for (let dy = -r; dy <= r; dy += CELL) {
      const half =
        Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) / CELL) * CELL;
      rect(cx - half, cy + dy, half * 2, CELL, color);
    }
  };
  /** Clip what follows to the columns between x0 and x1 (world units). */
  const clip = (x0: number, x1: number) => {
    ctx.beginPath();
    ctx.rect(
      Math.round(x0 * pixels),
      0,
      Math.round((x1 - x0) * pixels),
      ctx.canvas.height,
    );
    ctx.clip();
  };
  return { ctx, rect, art, disc, clip };
}
type Paint = ReturnType<typeof painter>;

/** Specks on the path, a step apart. */
function specks(paint: Paint, width: number, distance: number, color: string) {
  const first = Math.floor(distance / 30);
  for (let k = -1; k * 30 < width + 30; k++) {
    const x = k * 30 - mod(distance, 30);
    paint.rect(x, RUN.ground + 6 + mod(first + k, 3) * 6, CELL, CELL, color);
  }
}

// --- 1단계 공원: 카드의 공원을 키운 배경 -----------------------------------------
function parkBack({ rect, art }: Paint, width: number, distance: number) {
  rect(0, 0, width, SKY_TOP, COLORS.S);
  rect(0, SKY_TOP, width, GRASS - SKY_TOP, COLORS.s);
  // Far things drift slowly, near things pass at running speed.
  const span = width + 160;
  art(SCENERY_ART.cloud, mod(30 - distance * 0.05, span) - 60, 48);
  art(SCENERY_ART.smallCloud, mod(230 - distance * 0.05, span) - 60, 66);
  const trees = Math.ceil(span / 120);
  for (let k = 0; k < trees; k++)
    art(
      SCENERY_ART.tree,
      mod(20 + k * 120 + (k % 2) * 10 - distance * 0.4, trees * 120) - 60,
      GRASS,
    );
  rect(0, GRASS, width, PATH - GRASS, COLORS.G);
}
function parkGround(paint: Paint, width: number, distance: number) {
  const { rect, art } = paint;
  rect(0, PATH, width, VERGE - PATH, COLORS.p);
  rect(0, VERGE, width, RUN.height - VERGE, COLORS.G);
  specks(paint, width, distance, COLORS.P);
  // A leaf or a flower on the verge.
  const firstPlant = Math.floor(distance / 120);
  for (let k = -1; k * 120 < width + 120; k++) {
    const x = k * 120 - mod(distance, 120) + 20;
    art(
      mod(firstPlant + k, 2) ? SCENERY_ART.leaf : SCENERY_ART.flower,
      x,
      VERGE + 28,
    );
  }
}

// --- 2단계 바닷가: 한낮의 바다, 섬, 야자나무 ---------------------------------------
const BEACH = {
  sky: "#d8eff9",
  skyLow: "#c4e6f5",
  sun: "#fff4c0",
  sea: "#5ab0d4",
  seaLight: "#8ccfe6",
  seaDeep: "#4aa0c6",
  foam: "#ffffff",
  island: "#7fa898",
  dune: "#ecd39a",
  sand: "#f3dfae",
  speck: "#e0c283",
  wet: "#e2c48a",
  shell: "#d9a48a",
  weed: "#c9ad78",
  trunk: "#8a6a48",
  trunkLight: "#9a7a54",
  frond: "#3f7a5a",
  frondLight: "#4f8f68",
};
const SEA_TOP = 150;
const SEA_BOTTOM = 200;
const FRONDS = [
  [-30, 6],
  [-24, 0],
  [-18, -6],
  [-6, -6],
  [6, -6],
  [18, 0],
  [24, 6],
] as const;
function beachBack(paint: Paint, width: number, distance: number, t: number) {
  const { rect, art, disc } = paint;
  rect(0, 0, width, SKY_TOP, BEACH.sky);
  rect(0, SKY_TOP, width, SEA_TOP - SKY_TOP, BEACH.skyLow);
  disc(width - 70, 52, 20, BEACH.sun);
  const span = width + 160;
  art(SCENERY_ART.cloud, mod(90 - distance * 0.05, span) - 60, 44);
  art(SCENERY_ART.smallCloud, mod(330 - distance * 0.05, span) - 60, 70);
  rect(0, SEA_TOP, width, SEA_BOTTOM - SEA_TOP, BEACH.sea);
  rect(0, SEA_TOP, width, CELL, BEACH.seaLight);
  rect(0, SEA_TOP + 18, width, CELL, BEACH.seaDeep);
  // An island far out, and little waves.
  const ix = mod(260 - distance * 0.03, width + 300) - 150;
  rect(ix, SEA_TOP - 12, 72, 12, BEACH.island);
  rect(ix + 12, SEA_TOP - 18, 42, CELL, BEACH.island);
  for (let k = 0; k * 48 < width + 48; k++) {
    const x = mod(k * 48 + 10 - distance * 0.1 - t * 12, width + 48) - 24;
    rect(x, SEA_TOP + 30 + (k % 3) * CELL, 12, 3, BEACH.foam);
  }
  rect(0, SEA_BOTTOM, width, PATH - SEA_BOTTOM, BEACH.dune);
  // Palms on the dune behind the path.
  const palms = Math.ceil(span / 170);
  for (let k = 0; k < palms; k++) {
    const x = mod(60 + k * 170 - distance * 0.4, palms * 170) - 60;
    for (let j = 0; j < 9; j++)
      rect(
        x + Math.round(j * j * 0.12),
        PATH - (j + 1) * CELL,
        CELL,
        CELL,
        j % 2 ? BEACH.trunk : BEACH.trunkLight,
      );
    const tx = x + 10;
    const ty = PATH - 60;
    FRONDS.forEach(([dx, dy], i) =>
      rect(tx + dx, ty + dy, 12, CELL, i % 2 ? BEACH.frond : BEACH.frondLight),
    );
    rect(tx - 36, ty + 12, CELL, CELL, BEACH.frond);
    rect(tx + 30, ty + 12, CELL, CELL, BEACH.frond);
  }
}
function beachGround(paint: Paint, width: number, distance: number) {
  const { rect } = paint;
  rect(0, PATH, width, VERGE - PATH, BEACH.sand);
  rect(0, VERGE, width, RUN.height - VERGE, BEACH.wet);
  specks(paint, width, distance, BEACH.speck);
  // A shell or a strand of weed on the wet sand.
  const first = Math.floor(distance / 110);
  for (let k = -1; k * 110 < width + 110; k++) {
    const x = k * 110 - mod(distance, 110) + 30;
    if (mod(first + k, 2)) {
      rect(x, VERGE + 16, 12, CELL, BEACH.shell);
      rect(x + 3, VERGE + 10, CELL, CELL, BEACH.shell);
    } else rect(x, VERGE + 20, 18, 4, BEACH.weed);
  }
}

// --- 3단계 숲속 캠핑장: 노을, 먼 산 두 겹, 어두운 소나무 ----------------------------
const FOREST = {
  sky: ["#f19a78", "#f6b486", "#fbd3a0", "#fde3b8"],
  sun: "#fff0c2",
  far: "#c49aaa",
  near: "#9a7c98",
  pine: "#55695a",
  pineLight: "#5f7364",
  bark: "#6b4a32",
  grass: "#7aa35a",
  dirt: "#cfa679",
  speck: "#b88d60",
  verge: "#6f9a50",
  cap: "#c8604a",
  stalk: "#efe0c8",
  fern: "#5a8a44",
};
/** A pine of stacked tiers, `size` sets how tall (background: no bumping). */
function pine(
  paint: Paint,
  x: number,
  bottom: number,
  size: number,
  leaf: string,
  /** Snow on every other tier (the left half). */
  snow?: string,
) {
  const middle = x + size * CELL;
  paint.rect(middle - CELL, bottom - 2 * CELL, CELL * 2, 2 * CELL, FOREST.bark);
  const tiers = size + 2;
  for (let j = 0; j < tiers; j++) {
    const w = Math.ceil((j + 1) * 1.1);
    const left = middle - (w / 2) * CELL;
    const y = bottom - 2 * CELL - (tiers - j) * CELL;
    paint.rect(left, y, w * CELL, CELL, leaf);
    if (snow && j % 2 === 0)
      paint.rect(left, y, Math.max(CELL, (w * CELL) / 2), CELL, snow);
  }
}
/** A stepped ridge of hills drifting at `drift` of the running speed. */
function ridge(
  paint: Paint,
  width: number,
  distance: number,
  drift: number,
  base: number,
  height: number,
  seed: number,
  color: string,
) {
  for (let x = 0; x < width; x += CELL) {
    const wx = x + distance * drift;
    const h =
      height *
      (0.55 + 0.45 * Math.sin(wx / 70 + seed) * Math.cos(wx / 130 + seed * 2));
    const top = Math.round((base - h) / CELL) * CELL;
    paint.rect(x, top, CELL, GRASS - top, color);
  }
}
function forestBack(paint: Paint, width: number, distance: number) {
  const { rect, disc } = paint;
  FOREST.sky.forEach((color, i) => rect(0, i * 52, width, 53, color));
  disc(width * 0.68, 168, 26, FOREST.sun);
  ridge(paint, width, distance, 0.05, 190, 70, 1, FOREST.far);
  ridge(paint, width, distance, 0.12, 205, 44, 4, FOREST.near);
  const span = width + 160;
  const pines = Math.ceil(span / 70);
  for (let k = 0; k < pines; k++)
    pine(
      paint,
      mod(10 + k * 70 + (k % 3) * 14 - distance * 0.4, pines * 70) - 60,
      PATH,
      2 + (k % 2),
      k % 2 ? FOREST.pineLight : FOREST.pine,
    );
  rect(0, GRASS, width, PATH - GRASS, FOREST.grass);
}
function forestGround(paint: Paint, width: number, distance: number) {
  const { rect } = paint;
  rect(0, PATH, width, VERGE - PATH, FOREST.dirt);
  rect(0, VERGE, width, RUN.height - VERGE, FOREST.verge);
  specks(paint, width, distance, FOREST.speck);
  // A mushroom or a fern on the verge.
  const first = Math.floor(distance / 100);
  for (let k = -1; k * 100 < width + 100; k++) {
    const x = k * 100 - mod(distance, 100) + 40;
    if (mod(first + k, 2)) {
      rect(x, VERGE + 12, 12, CELL, FOREST.cap);
      rect(x + 3, VERGE + 18, CELL, CELL, FOREST.stalk);
    } else {
      rect(x, VERGE + 18, CELL, CELL, FOREST.fern);
      rect(x + 6, VERGE + 12, CELL, CELL, FOREST.fern);
      rect(x + 12, VERGE + 18, CELL, CELL, FOREST.fern);
    }
  }
}

// --- 4단계 밤의 골목 시장: 별과 달, 먼 건물 창문, 불 켜진 가게, 줄 전구, 가로등 ------------
const NIGHT = {
  sky: "#232a4e",
  skyLow: "#2c3460",
  star: "#e8e4c8",
  moon: "#fdf3c4",
  far: "#343a63",
  window: "#f7d58a",
  shop: "#7a6f9c",
  shopLit: "#f3c27a",
  shopDark: "#5d5480",
  shopTrim: "#e6a75e",
  awnings: ["#e07a5f", "#5aa0d8", "#7fb069"],
  bulbs: ["#f7d58a", "#f29bb4", "#9fe0c0"],
  sidewalk: "#a39cb2",
  lamp: "#4a4466",
  lampLight: "#fff2c0",
  cobble: "#b9a690",
  seam: "#a5917a",
  curb: "#c8c2d6",
  gutter: "#8f88a0",
};
/** A steady pseudo-random number for the k-th thing (same every frame). */
function noise(k: number) {
  let x = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
/** Stars scattered over the top of the sky, drifting very slowly. */
function stars(
  paint: Paint,
  width: number,
  distance: number,
  seed: number,
  color: string,
) {
  for (let k = 0; k < 40; k++) {
    const x =
      mod(noise(k + seed) * (width + 200) - distance * 0.02, width + 200) - 100;
    paint.rect(x, 6 + noise(k * 3 + seed) * 92, 3, 3, color);
  }
}
function nightBack(paint: Paint, width: number, distance: number) {
  const { rect, disc } = paint;
  rect(0, 0, width, 120, NIGHT.sky);
  rect(0, 120, width, GRASS - 120, NIGHT.skyLow);
  stars(paint, width, distance, 7, NIGHT.star);
  disc(width - 60, 40, 15, NIGHT.moon);
  disc(width - 54, 36, 9, NIGHT.sky);
  // Far buildings with a few lit windows.
  const far = distance * 0.1;
  for (let k = -1; k * 54 < width + 108; k++) {
    const i = k + Math.floor(far / 54);
    const x = k * 54 - mod(far, 54);
    const h = 60 + Math.floor(noise(i) * 6) * 12;
    rect(x, 200 - h, 48, h, NIGHT.far);
    for (let wy = 200 - h + 12; wy < 190; wy += 18)
      for (let wx = CELL; wx < 42; wx += 12)
        if (noise(i * 31 + wy + wx) > 0.55)
          rect(x + wx, wy, CELL, CELL, NIGHT.window);
  }
  // Shops behind the path, lit from inside (so Kkami stands out against them).
  const near = distance * 0.3;
  for (let k = -1; k * 96 < width + 192; k++) {
    const i = k + Math.floor(near / 96);
    const x = k * 96 - mod(near, 96);
    rect(x, 132, 90, GRASS - 132, NIGHT.shop);
    rect(x + CELL, 150, 36, 36, NIGHT.shopLit);
    rect(x + 48, 150, 36, 36, noise(i) > 0.4 ? NIGHT.shopLit : NIGHT.shopDark);
    rect(x + CELL, 150, 36, CELL, NIGHT.shopTrim);
    rect(x, 126, 90, CELL, NIGHT.awnings[mod(i, 3)]);
  }
  // String lights.
  for (let x = -mod(near, 24); x < width; x += 24) {
    const i = Math.floor((x + near) / 24);
    rect(x, 118 + (mod(i, 2) ? 3 : 0), 4, 4, NIGHT.bulbs[mod(i, 3)]);
  }
  rect(0, GRASS, width, PATH - GRASS, NIGHT.sidewalk);
  // Street lamps on the back edge of the path.
  for (let k = -1; k * 260 < width + 260; k++) {
    const x = k * 260 - mod(distance, 260) + 150;
    rect(x, 120, CELL, PATH - 120, NIGHT.lamp);
    rect(x - CELL, 114, 18, CELL, NIGHT.lamp);
    rect(x - 3, 120, 12, CELL, NIGHT.lampLight);
  }
}
function nightGround(paint: Paint, width: number, distance: number) {
  const { rect } = paint;
  rect(0, PATH, width, VERGE - PATH, NIGHT.cobble);
  rect(0, VERGE, width, CELL, NIGHT.curb);
  rect(0, VERGE + CELL, width, RUN.height - VERGE - CELL, NIGHT.gutter);
  // Cobble seams.
  const first = Math.floor(distance / 36);
  for (let k = -1; k * 36 < width + 36; k++) {
    const x = k * 36 - mod(distance, 36);
    const odd = mod(first + k, 2);
    rect(x, PATH + CELL + odd * 24, 18, 3, NIGHT.seam);
    rect(x + 18, PATH + 30 - odd * 18, 12, 3, NIGHT.seam);
  }
}

// --- 김 뿜는 맨홀: 덮개는 늘, 김은 뿜을 때만 (그 전에 실 같은 김이 살짝) ---------------------
const MANHOLE = { lid: "#4a4a58", ring: "#6a6a7a", wisp: "#dfe4f0" };
function manhole(paint: Paint, state: RunState, thing: Thing, x: number) {
  const { rect, art, ctx } = paint;
  const { width } = artSize(OBSTACLE_ART.steam);
  rect(x, RUN.ground, width, CELL, MANHOLE.lid);
  rect(x + CELL, RUN.ground, width - 2 * CELL, 3, MANHOLE.ring);
  if (steamOn(state, thing)) {
    const { frames, fps } = OBSTACLE_FRAMES.steam!;
    art(frames[Math.floor(state.t * fps) % frames.length], x, RUN.ground);
    return;
  }
  // About to puff: a wisp rises, so the beat can be read.
  const toPuff = STEAM.period - steamBeat(state, thing);
  if (toPuff < STEAM.warn) {
    const k = 1 - toPuff / STEAM.warn;
    ctx.globalAlpha = 0.5 + 0.5 * k;
    rect(
      x + width / 2 - 3,
      RUN.ground - CELL - k * 18,
      CELL,
      CELL,
      MANHOLE.wisp,
    );
    rect(
      x + width / 2 - 9,
      RUN.ground - CELL - k * 8,
      CELL,
      CELL,
      MANHOLE.wisp,
    );
    ctx.globalAlpha = 1;
  }
}

// --- 5단계 눈 덮인 언덕: 눈 오는 밤, 달빛 받은 언덕, 오두막 불빛, 눈 쌓인 소나무 ------------
const SNOWY = {
  sky: "#2c3763",
  skyLow: "#415089",
  star: "#e8e4c8",
  moon: "#fdf6dc",
  hill: "#9fb0d6",
  hillTop: "#c3cfe9",
  cabin: "#6a5a7a",
  roof: "#eef3fa",
  window: "#f7c96a",
  pine: "#50608c",
  cap: "#e8eef7",
  bank: "#dfe7f4",
  // Trodden snow, a shade darker so white things on it stand out.
  path: "#dbe3ef",
  speck: "#c3cfe2",
  verge: "#d9e3f2",
  lump: "#c4d1e8",
  flake: "#ffffff",
};
const ICE_LINE = "#ffffff";
function snowBack(paint: Paint, width: number, distance: number) {
  const { rect, disc } = paint;
  rect(0, 0, width, 100, SNOWY.sky);
  rect(0, 100, width, GRASS - 100, SNOWY.skyLow);
  stars(paint, width, distance, 3, SNOWY.star);
  disc(60, 38, 14, SNOWY.moon);
  for (let x = 0; x < width; x += CELL) {
    const wx = x + distance * 0.06;
    const h = 50 + 30 * Math.sin(wx / 110) * Math.cos(wx / 53);
    const top = Math.round((205 - h) / CELL) * CELL;
    rect(x, top, CELL, GRASS - top, SNOWY.hill);
    rect(x, top, CELL, CELL, SNOWY.hillTop);
  }
  // A cabin far off with a warm window.
  const cx = mod(720 - distance * 0.2, width + 400) - 200;
  rect(cx, 168, 54, 42, SNOWY.cabin);
  rect(cx - CELL, 156, 66, 12, SNOWY.roof);
  rect(cx + 18, 180, 12, 12, SNOWY.window);
  rect(cx + 36, 144, CELL, 12, SNOWY.cabin);
  const pines = Math.ceil((width + 160) / 80);
  for (let k = 0; k < pines; k++) {
    const x =
      mod(30 + k * 80 + (k % 2) * 20 - distance * 0.35, pines * 80) - 60;
    pine(paint, x, PATH, 2 + (k % 2), SNOWY.pine, SNOWY.cap);
  }
  rect(0, GRASS, width, PATH - GRASS, SNOWY.bank);
}
function snowGround(paint: Paint, width: number, distance: number) {
  const { rect } = paint;
  rect(0, PATH, width, VERGE - PATH, SNOWY.path);
  rect(0, VERGE, width, RUN.height - VERGE, SNOWY.verge);
  specks(paint, width, distance, SNOWY.speck);
  const first = Math.floor(distance / 90);
  for (let k = -1; k * 90 < width + 90; k++) {
    const x = k * 90 - mod(distance, 90) + 20;
    rect(x, VERGE + 18, 24, CELL, SNOWY.lump);
    if (mod(first + k, 2)) rect(x + CELL, VERGE + 12, 12, CELL, SNOWY.lump);
  }
}
/** Flakes drifting down and a little back (in front of everything). */
function snowfall(paint: Paint, width: number, t: number) {
  for (let k = 0; k < 46; k++) {
    const x =
      mod(noise(k) * (width + 60) - t * (20 + noise(k * 7) * 25), width + 60) -
      30;
    const y = mod(
      noise(k * 5) * RUN.height + t * (40 + noise(k * 11) * 30),
      RUN.height,
    );
    paint.rect(x, y, 3, 3, SNOWY.flake);
  }
}
/** An ice patch across the path, glinting. */
function ice(paint: Paint, x: number) {
  const { rect } = paint;
  const length = artSize(OBSTACLE_ART.ice).width;
  rect(x, PATH + 4, length, VERGE - PATH - 10, "#c4ecf8");
  for (let k = 0; k * 60 < length - 30; k++) {
    rect(x + 18 + k * 60, PATH + 12 + (k % 2) * 18, 24, 3, ICE_LINE);
    rect(x + 30 + k * 60, PATH + 18 + (k % 2) * 18, 9, 3, ICE_LINE);
  }
}

const BACKS: Record<
  Scenery,
  (paint: Paint, width: number, distance: number, t: number) => void
> = {
  park: parkBack,
  beach: beachBack,
  forest: forestBack,
  night: nightBack,
  snow: snowBack,
};
const GROUNDS: Record<
  Scenery,
  (paint: Paint, width: number, distance: number) => void
> = {
  park: parkGround,
  beach: beachGround,
  forest: forestGround,
  night: nightGround,
  snow: snowGround,
};

// --- 개울: 길을 가로지르는 물, 가운데 징검돌 ------------------------------------------
/** A stream's water, or an ice crack's dark water and floating ice. */
const WATERS = {
  stream: {
    water: "#5ab0d4",
    ripple: "#8fd0e8",
    bank: "#7a5a3a",
    stone: "#b0aa9e",
    stoneDark: "#8a847a",
  },
  crack: {
    water: "#2f5a8a",
    ripple: "#4f7fb0",
    bank: "#b9c8e4",
    stone: "#ffffff",
    stoneDark: "#bfe0f2",
  },
} as const;
const DROP = "#bfe6f5";
function stream(paint: Paint, thing: Thing, left: number, t: number) {
  const { rect } = paint;
  const WATER = WATERS[thing.kind as keyof typeof WATERS];
  const { stone, water } = streamParts(thing);
  const x0 = water[0][0] - left;
  const x1 = water[1][1] - left;
  rect(x0 - CELL, PATH, CELL, VERGE - PATH, WATER.bank);
  rect(x1, PATH, CELL, VERGE - PATH, WATER.bank);
  rect(x0, PATH, x1 - x0, VERGE - PATH, WATER.water);
  for (let k = 0; k < 4; k++)
    rect(
      x0 + 12 + mod(k * 47 + t * 30, x1 - x0 - 36),
      PATH + 8 + k * 11,
      14,
      3,
      WATER.ripple,
    );
  // The stone's top sits at the paw line.
  const s0 = stone[0] - left;
  rect(
    s0 - CELL,
    RUN.ground,
    stone[1] - stone[0] + 2 * CELL,
    12,
    WATER.stoneDark,
  );
  rect(s0, RUN.ground - CELL, stone[1] - stone[0], CELL, WATER.stone);
}

/** The sky turns at the gate; the ground changes right at it. */
function scenery(paint: Paint, state: RunState, width: number) {
  const { ctx } = paint;
  const { distance, t } = state;
  const scene = STAGES[state.stage].scenery;
  const since = t - state.stageAt;
  if (state.stage > state.firstStage && since < SKY_TURN) {
    BACKS[STAGES[state.stage - 1].scenery](paint, width, distance, t);
    ctx.globalAlpha = since / SKY_TURN;
    BACKS[scene](paint, width, distance, t);
    ctx.globalAlpha = 1;
  } else BACKS[scene](paint, width, distance, t);
  const spans = state.course.stages;
  spans.forEach((span, i) => {
    const from = i === 0 ? -Infinity : span.from - distance;
    const to = i === spans.length - 1 ? Infinity : spans[i + 1].from - distance;
    if (to < 0 || from > width) return;
    ctx.save();
    paint.clip(Math.max(-1, from), Math.min(width + 1, to));
    GROUNDS[STAGES.find((s) => s.id === span.id)!.scenery](
      paint,
      width,
      distance,
    );
    ctx.restore();
  });
}

// --- 문과 골인 ----------------------------------------------------------------
const DIGITS: Record<number, readonly string[]> = {
  1: [".w.", "ww.", ".w.", ".w.", "www"],
  2: ["ww.", "..w", ".w.", "w..", "www"],
  3: ["ww.", "..w", ".w.", "..w", "ww."],
  4: ["w.w", "w.w", "www", "..w", "..w"],
  5: ["www", "w..", "ww.", "..w", "ww."],
};
const GATE = {
  /** The banner's bottom, high above any jump; posts at the path's edges. */
  banner: 156,
  width: 16,
  far: 18,
  near: -36,
  post: "#8a6a48",
  postNear: "#a8792a",
};
/** The far post and the banner: behind everything that runs. */
function gateBack(
  paint: Paint,
  x: number,
  color: string,
  label: readonly string[] | null,
) {
  const { rect, art } = paint;
  const top = RUN.ground - GATE.banner;
  rect(
    x + (GATE.width - 2) * CELL,
    top,
    CELL,
    GATE.banner - GATE.far,
    GATE.post,
  );
  if (label) {
    rect(x - CELL, top - 30, (GATE.width + 2) * CELL, 30, color);
    rect(x - CELL, top - 30, (GATE.width + 2) * CELL, 4, "#ffffff55");
    art(
      { rows: label, colors: { w: "#ffffff" } },
      x + 6 * CELL + 3,
      top - 5,
      4,
    );
    return;
  }
  // The goal: a checked banner.
  for (let i = 0; i < GATE.width + 2; i++)
    for (let j = 0; j < 4; j++)
      rect(
        x - CELL + i * CELL,
        top - 24 + j * CELL,
        CELL,
        CELL,
        (i + j) % 2 ? COLORS.k : "#ffffff",
      );
}
/** The near post (and the goal tape until Kkami breaks it): in front of him. */
function gateFront(paint: Paint, x: number, goal: boolean, broken: number) {
  const { rect } = paint;
  const top = RUN.ground - GATE.banner;
  rect(x, top, CELL, GATE.banner - GATE.near, GATE.postNear);
  if (!goal) return;
  const y = RUN.ground - 40;
  const tape = "#e8574a";
  if (broken < 0) rect(x + CELL, y, (GATE.width - 3) * CELL, 4, tape);
  else {
    const k = Math.min(1, broken / 0.6);
    rect(x + CELL, y + k * 34, 30, 4, tape);
    rect(x + (GATE.width - 7) * CELL, y + k * 34, 30, 4, tape);
  }
}

// --- 아이템 반짝임 -------------------------------------------------------------
/** Special treats glow a little so they catch the eye. */
const GLOWS: readonly TreatKind[] = ["bowl", "tomato", "stamp", "scarf"];
const BOBS: readonly TreatKind[] = [
  "snack",
  "melon",
  "potato",
  "tomato",
  "stamp",
  "scarf",
];
function sparkle(paint: Paint, since: number, cx: number, cy: number) {
  if (since < 0 || since > 0.8) return;
  const k = since / 0.8;
  paint.ctx.globalAlpha = 1 - k;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 20 + k * 40;
    paint.art(
      EFFECT_ART.star,
      cx + Math.cos(a) * r - 7,
      cy + Math.sin(a) * r + 7,
      3,
    );
  }
  paint.ctx.globalAlpha = 1;
}

/** Draw the run as it is now. */
export function drawRun(
  ctx: CanvasRenderingContext2D,
  state: RunState,
  { width, pixels }: RunView,
) {
  const paint = painter(ctx, pixels);
  const { rect, art, disc } = paint;
  scenery(paint, state, width);
  const left = state.distance;
  const { course } = state;
  // Gates (and the goal) at the stage ends laid so far.
  const gates = course.stages.flatMap((span, i) => {
    if (span.to === null) return [];
    const goal = span.to === course.goal;
    const next = STAGES.find((s) => s.id === course.stages[i + 1]?.id);
    return [{ x: span.to - left - (GATE.width / 2) * CELL, goal, next }];
  });
  const visible = (x: number) => x < width + 40 && x > -(GATE.width + 2) * CELL;
  for (const gate of gates)
    if (visible(gate.x))
      gateBack(
        paint,
        gate.x,
        gate.next?.accent ?? "#e8574a",
        gate.goal || !gate.next ? null : DIGITS[gate.next.id],
      );
  const layers = (side: "back" | "front") => {
    for (const thing of state.things.filter(isObstacle))
      for (const { art: picture, x: dx, foot } of OBSTACLE_LAYERS[thing.kind]?.[
        side
      ] ?? []) {
        const x = thing.x - left + dx;
        if (x > width + 20 || x + artSize(picture).width < 0) continue;
        art(picture, x, RUN.ground - foot);
      }
  };
  // What stands behind the path comes before anything that runs past it.
  layers("back");
  // Streams and ice lie across the path, under everything else.
  for (const thing of state.things.filter(isObstacle)) {
    const flat = STREAMS.includes(thing.kind) || SURFACES.includes(thing.kind);
    const x = thing.x - left;
    if (
      !flat ||
      x > width ||
      x + artSize(OBSTACLE_ART[thing.kind]).width < -CELL
    )
      continue;
    if (STREAMS.includes(thing.kind)) stream(paint, thing, left, state.t);
    else ice(paint, x);
  }
  for (const thing of state.things) {
    const x = thing.x - left;
    if (x > width + 20 || x < -80) continue;
    if (
      STREAMS.includes(thing.kind as ObstacleKind) ||
      SURFACES.includes(thing.kind as ObstacleKind)
    )
      continue;
    if (thing.kind === "steam") {
      manhole(paint, state, thing, x);
      continue;
    }
    if (!isObstacle(thing)) {
      if (thing.done) continue;
      const kind = thing.kind as TreatKind;
      const picture = TREAT_ART[kind];
      const bob = BOBS.includes(kind)
        ? Math.round(Math.sin(state.t * 6 + thing.id) * 2)
        : 0;
      const bottom = RUN.ground - thing.lift + bob;
      if (GLOWS.includes(kind)) {
        const { width: w, height: h } = artSize(picture);
        ctx.globalAlpha = 0.3 + 0.12 * Math.sin(state.t * 8);
        disc(x + w / 2, bottom - h / 2, 24, "#fff6c8");
        ctx.globalAlpha = 1;
      }
      art(picture, x, bottom);
      continue;
    }
    let picture: Art = OBSTACLE_ART[thing.kind];
    const moving = OBSTACLE_FRAMES[thing.kind];
    if (moving)
      picture =
        moving.frames[Math.floor(state.t * moving.fps) % moving.frames.length];
    // A small shadow on the path tells how high a flier is.
    if (FLIERS.includes(thing.kind))
      rect(x + 6, RUN.ground, 24, 4, COLORS.shadow);
    // A puddle lies in the path, a little below the paw line.
    const sink = thing.kind === "puddle" ? PUDDLE_SINK : 0;
    art(picture, x, RUN.ground + sink - thing.lift);
  }
  // Kkami's shadow shrinks as he goes up.
  const kx = RUN.kkamiX;
  const shadow = Math.max(0.4, 1 + state.y / 160) * KKAMI_SIZE.width * 0.6;
  rect(
    kx + KKAMI_SIZE.width / 2 - shadow / 2,
    RUN.ground,
    shadow,
    4,
    COLORS.shadow,
  );
  const feet = RUN.ground + Math.round(state.y);
  if (!kkamiBlinks(state))
    art(kkamiArt(kkamiPose(state), state.scarf), kx, feet);
  // Sliding on the ice: lines streaming off behind.
  if (sliding(state))
    for (let j = 0; j < 3; j++)
      rect(kx - 20 - j * 8, feet - 18 - j * 12, 18, 3, ICE_LINE);
  // What stands on the near side of the path passes in front of him.
  layers("front");
  for (const gate of gates)
    if (visible(gate.x))
      gateFront(
        paint,
        gate.x,
        gate.goal,
        state.cleared && state.overAt !== null ? state.t - state.overAt : -1,
      );
  const sinceDouble = state.t - state.doubleAt;
  if (sinceDouble < 0.3) {
    const k = sinceDouble / 0.3;
    art(EFFECT_ART.puff, kx + 20, feet + 12 + k * 10, 4);
  }
  const sinceHit = state.t - state.hitAt;
  // Into the stream (or the crack): a splash.
  if (
    state.hitKind !== null &&
    STREAMS.includes(state.hitKind) &&
    sinceHit < 0.6
  ) {
    const k = sinceHit / 0.6;
    for (let i = 0; i < 6; i++)
      rect(
        kx + 24 + (i - 2.5) * 14 * (0.4 + k),
        RUN.ground - 8 - Math.sin(Math.PI * k) * (24 + (i % 3) * 10),
        5,
        5,
        DROP,
      );
  }
  // The scarf takes the bump: a soft puff, and the scarf flies off.
  const sinceGuard = state.t - state.guardAt;
  if (sinceGuard < 1) {
    const k = sinceGuard;
    if (sinceGuard < 0.35) art(EFFECT_ART.puff, kx + 96, feet - 30, 6);
    ctx.globalAlpha = 1 - k;
    art(
      TREAT_ART.scarf,
      kx + 40 - k * 70,
      feet - 60 - Math.sin(k * Math.PI) * 60 + k * 30,
    );
    ctx.globalAlpha = 1;
  }
  // Bumping the leaves sends a few flying.
  if (state.hitKind === "arch" && sinceHit < 0.7) {
    const k = sinceHit / 0.7;
    LEAF_BITS.forEach(([dx, rise], i) =>
      rect(
        kx + 56 + dx * k * 40,
        feet - 70 - rise * k * 30 + k * k * 90,
        5,
        5,
        i % 2 ? COLORS.L : COLORS.g,
      ),
    );
  }
  if (sinceHit < 0.5) {
    const k = sinceHit / 0.5;
    const height = EFFECT_ART.star.rows.length * 3;
    art(
      EFFECT_ART.star,
      kx + KKAMI_SIZE.width - 6 + k * 8,
      feet - KKAMI_SIZE.height + height + 12 - k * 10,
      3,
    );
  }
  // The bowl, a tomato timer or a stamp: a burst of sparkles.
  if (state.ate && GLOWS.includes(state.ate))
    sparkle(paint, state.t - state.ateAt, kx + 50, feet - 40);
  // Snow falls in front of everything on the snowy hill.
  if (STAGES[state.stage].scenery === "snow") snowfall(paint, width, state.t);
  // The tomato timer: a warm tint at the edges while time runs slow.
  if (state.slow > 0) {
    const k = Math.min(1, (SLOW.time - state.slow) / 0.3, state.slow / 0.3);
    const w = width * pixels;
    const h = RUN.height * pixels;
    const glow = ctx.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.3,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.8,
    );
    glow.addColorStop(0, "rgb(255 170 120 / 0%)");
    glow.addColorStop(1, `rgb(232 87 74 / ${Math.round(36 * k)}%)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
}

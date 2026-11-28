// 장애물 달리기 화면 그리기 (I-077): 카드의 공원을 키운 배경 위에 코스와 까미.
// 도트는 기기 픽셀에 맞춰 반올림해 칠해서 크기가 소수여도 이음새 없이 또렷함.
import {
  artSize,
  BIRD_FLAP,
  CELL,
  OBSTACLE_LAYERS,
  COLORS,
  EFFECT_ART,
  KKAMI_SIZE,
  kkamiArt,
  OBSTACLE_ART,
  PUDDLE_SINK,
  SCENERY_ART,
  TREAT_ART,
  type Art,
} from "./runArt";
import { isObstacle } from "./runCourse";
import { kkamiBlinks, kkamiPose, RUN, type RunState } from "./runGame";

/** Leaves knocked off: sideways drift and how high each pops first. */
const LEAF_BITS = [
  [-1, 1.2],
  [-0.4, 1.6],
  [0.3, 1.4],
  [0.9, 1],
  [1.4, 0.6],
] as const;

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
  return { rect, art };
}

function scenery(
  paint: ReturnType<typeof painter>,
  width: number,
  distance: number,
) {
  const { rect, art } = paint;
  const sky = COLORS;
  rect(0, 0, width, SKY_TOP, sky.S);
  rect(0, SKY_TOP, width, GRASS - SKY_TOP, sky.s);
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
  rect(0, GRASS, width, PATH - GRASS, sky.G);
  rect(0, PATH, width, VERGE - PATH, sky.p);
  rect(0, VERGE, width, RUN.height - VERGE, sky.G);
  // Specks on the path, a leaf or a flower on the verge.
  const first = Math.floor(distance / 30);
  for (let k = -1; k * 30 < width + 30; k++) {
    const x = k * 30 - mod(distance, 30);
    rect(x, RUN.ground + 6 + mod(first + k, 3) * 6, CELL, CELL, sky.P);
  }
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

/** Draw the run as it is now. */
export function drawRun(
  ctx: CanvasRenderingContext2D,
  state: RunState,
  { width, pixels }: RunView,
) {
  const paint = painter(ctx, pixels);
  const { rect, art } = paint;
  scenery(paint, width, state.distance);
  const left = state.distance;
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
  for (const thing of state.things) {
    const x = thing.x - left;
    if (x > width + 20 || x < -80) continue;
    if (thing.kind === "kibble" || thing.kind === "snack") {
      if (thing.done) continue;
      // The snack bobs so it catches the eye.
      const bob =
        thing.kind === "snack" ? Math.round(Math.sin(state.t * 6) * 2) : 0;
      art(TREAT_ART[thing.kind], x, RUN.ground - thing.lift + bob);
    } else {
      let picture: Art = OBSTACLE_ART[thing.kind];
      if (thing.kind === "bird") {
        // A small shadow on the path tells how high it flies; wings beat.
        rect(x + 6, RUN.ground, 24, 4, COLORS.shadow);
        if (Math.floor(state.t * 8) % 2) picture = BIRD_FLAP;
      }
      // A puddle lies in the path, a little below the paw line.
      const sink = thing.kind === "puddle" ? PUDDLE_SINK : 0;
      art(picture, x, RUN.ground + sink - thing.lift);
    }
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
  if (!kkamiBlinks(state)) art(kkamiArt(kkamiPose(state)), kx, feet);
  // What stands on the near side of the path passes in front of him.
  layers("front");
  const sinceDouble = state.t - state.doubleAt;
  if (sinceDouble < 0.3) {
    const k = sinceDouble / 0.3;
    art(EFFECT_ART.puff, kx + 20, feet + 12 + k * 10, 4);
  }
  const sinceHit = state.t - state.hitAt;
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
}

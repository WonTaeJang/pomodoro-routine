// 댄스 스텝 (I-078) 화면: 왼쪽은 무대와 춤추는 까미, 오른쪽은 화살표 네 줄(아래에서 올라와
// 맨 위 판정 칸에서 누름). 줄 색은 게임기 버튼 색과 같음. 캔버스 하나에 도트로 그림.

import {
  poseAt,
  type DanceState,
  type Judgement,
  type PoseFrame,
} from "./danceGame";
import { DOG_FLOOR, kkamiBoxes, liftOf } from "./danceKkami";
import { beatTime, timeBeat, type Lane } from "./danceSong";

/** The four lanes in the pads' colours: fill and outline. */
export const LANE_COLORS = [
  { fill: "#f4b6bf", edge: "#b85a6c" },
  { fill: "#f6d27a", edge: "#b8862a" },
  { fill: "#9fd39a", edge: "#4a8f4e" },
  { fill: "#a9c8ee", edge: "#4f78b8" },
] as const;
const DIRS = ["left", "right", "up", "down"] as const;

/** An arrow pointing up, 9 x 9 dots: outline, fill and a shine. */
const ARROW = [
  "....#....",
  "...#o#...",
  "..#ooo#..",
  ".#ooooo#.",
  "#ooohooo#",
  "###ooo###",
  "..#ooo#..",
  "..#ooo#..",
  "..#####..",
];
function turned(dir: (typeof DIRS)[number]) {
  const n = ARROW.length;
  const at = (x: number, y: number) => ARROW[y][x];
  return Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) =>
      dir === "up"
        ? at(x, y)
        : dir === "down"
          ? at(x, n - 1 - y)
          : dir === "left"
            ? at(y, x)
            : at(y, n - 1 - x),
    ).join(""),
  );
}
export const ARROWS = DIRS.map(turned);

/** Stage colours (the test page's pose cards use them too). */
export const STAGE = {
  top: "#3c2f6e",
  bottom: "#6a4f9e",
  floor: "#4a3a7c",
  pit: "#2a2050",
  crowd: "#4a3d80",
  crowdEyes: "#fff3c4",
  curtain: ["#d04a5e", "#b8324a"],
  lanes: "rgb(20 14 40 / 72%)",
  ink: "#2a1d4f",
  light: "#fffaf0",
};
const WORDS: Record<Judgement, string> = {
  perfect: "완벽!",
  good: "좋아요",
  miss: "놓침",
};
const WORD_COLORS: Record<Judgement, string> = {
  perfect: "#ffe27a",
  good: "#bfe6ff",
  miss: "#c9c2d8",
};
const FONT = "'Apple SD Gothic Neo','Noto Sans KR',sans-serif";

export type DanceView = {
  /** Arrows rise this fast (px a second). */
  speed: number;
  /** Shade the timing windows around the receptors (test page). */
  windows?: boolean;
  /** No moving light or colour (reduced motion). */
  still?: boolean;
  /** "준비", 3, 2, 1 before the first beat (off on a ready screen). */
  countIn?: boolean;
};

export function fitDanceCanvas(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { width, height, dpr };
}

/** Kkami in a pose, `scale` px a unit, his feet on `floor`. */
export function drawKkami(
  ctx: CanvasRenderingContext2D,
  frame: PoseFrame,
  cx: number,
  floor: number,
  scale: number,
  bob = 0,
) {
  const lift = liftOf(frame.pose);
  ctx.fillStyle = "rgb(0 0 0 / 28%)";
  ctx.beginPath();
  ctx.ellipse(
    cx,
    floor,
    (62 - lift * 0.5) * scale,
    9 * scale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  const oy = floor - DOG_FLOOR * scale - bob;
  ctx.save();
  if (frame.scaleX !== undefined) {
    ctx.translate(cx, 0);
    ctx.scale(frame.scaleX, 1);
    ctx.translate(-cx, 0);
  }
  if (frame.turn) {
    const cy = oy - lift * scale;
    ctx.translate(cx, cy);
    ctx.rotate((frame.turn * Math.PI) / 2);
    ctx.translate(-cx, -cy);
  }
  for (const [x, y, w, h, color] of kkamiBoxes(frame.pose)) {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(cx + x * scale),
      Math.round(oy + y * scale),
      Math.ceil(w * scale),
      Math.ceil(h * scale),
    );
  }
  ctx.restore();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  x: number,
  y: number,
  cell: number,
  mode: "note" | "receptor" | "down" | "flash" | "faded",
) {
  const { fill, edge } = LANE_COLORS[lane];
  const colors: Record<string, string> =
    mode === "receptor"
      ? { "#": fill, o: "rgb(255 255 255 / 6%)", h: "rgb(255 255 255 / 6%)" }
      : mode === "down"
        ? { "#": fill, o: `${fill}66`, h: `${fill}66` }
        : mode === "flash"
          ? { "#": STAGE.light, o: STAGE.light, h: STAGE.light }
          : mode === "faded"
            ? { "#": "#6b6680", o: "#4b4660", h: "#6b6680" }
            : { "#": edge, o: fill, h: STAGE.light };
  ARROWS[lane].forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c === ".") return;
      ctx.fillStyle = colors[c];
      ctx.fillRect(
        Math.round(x + i * cell),
        Math.round(y + j * cell),
        cell,
        cell,
      );
    }),
  );
}

/** One frame of the dance at song time `time` (s). */
export function drawDance(
  ctx: CanvasRenderingContext2D,
  size: { width: number; height: number; dpr: number },
  state: DanceState,
  time: number,
  view: DanceView,
) {
  const { width: W, height: H, dpr } = size;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const px = (
    x: number,
    y: number,
    w: number,
    h: number,
    c: string | CanvasGradient,
  ) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const beatNow = timeBeat(state.song.tempo, Math.max(0, time));
  const beat = Math.floor(beatNow);
  const pulse =
    view.still || time < 0 ? 0 : Math.max(0, 1 - (beatNow % 1) * 2.2);

  // Stage (left) and its light
  const stageW = Math.round(W * 0.46);
  const floorY = Math.round(H * 0.74);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (state.fever && !view.still) {
    const hue = (time * 120) % 360;
    bg.addColorStop(0, `hsl(${hue} 55% 38%)`);
    bg.addColorStop(1, `hsl(${(hue + 60) % 360} 55% 52%)`);
  } else {
    bg.addColorStop(0, STAGE.top);
    bg.addColorStop(1, STAGE.bottom);
  }
  px(0, 0, W, H, bg);
  for (let x = 0; x < stageW; x += 12) {
    const c = STAGE.curtain[(x / 12) % 2];
    px(x, 0, 12, 8, c);
    px(x + 3, 8, 6, 3, c);
  }
  const tile = 18;
  for (let x = 0, i = 0; x < stageW; x += tile, i++) {
    const lit = !view.still && time >= 0 && (i + beat) % 4 === 0;
    px(x, floorY, tile - 2, 22, lit ? LANE_COLORS[i % 4].fill : STAGE.floor);
    px(x, floorY, tile - 2, 2, "rgb(255 255 255 / 25%)");
  }
  px(0, floorY + 24, stageW, H - floorY - 24, STAGE.pit);
  for (let x = 10, i = 0; x < stageW - 6; x += 22, i++) {
    const up = !view.still && time >= 0 && (i + beat) % 2 ? 2 : 0;
    const y = H - 16 - up;
    px(x + 2, y, 2, 2, STAGE.crowd);
    px(x + 8, y, 2, 2, STAGE.crowd);
    px(x, y + 2, 12, 6, STAGE.crowd);
    px(x + 2, y + 4, 2, 2, STAGE.crowdEyes);
    px(x + 8, y + 4, 2, 2, STAGE.crowdEyes);
  }
  const cx = stageW / 2;
  ctx.fillStyle = `rgb(255 243 196 / ${0.18 + pulse * 0.12})`;
  ctx.beginPath();
  ctx.moveTo(cx - 10, 10);
  ctx.lineTo(cx + 10, 10);
  ctx.lineTo(cx + 46, floorY + 4);
  ctx.lineTo(cx - 46, floorY + 4);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 4, 46, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lanes (right)
  const laneX = stageW;
  const laneW = W - stageW;
  ctx.save();
  ctx.beginPath();
  ctx.rect(laneX, 0, laneW, H);
  ctx.clip();
  px(laneX, 0, laneW, H, STAGE.lanes);
  const cell = 3;
  const aw = 9 * cell;
  const gap = (laneW - 4 * aw) / 5;
  const lx = (lane: number) => Math.round(laneX + gap + lane * (aw + gap));
  const ry = 10;
  const yAt = (t: number) => ry + (t - time) * view.speed;
  for (let lane = 0; lane < 4; lane++)
    px(lx(lane) + aw / 2 - 1, 0, 2, H, "rgb(255 255 255 / 5%)");
  for (let b = Math.max(0, beat); b < beat + 8; b++) {
    const y = yAt(beatTime(state.song.tempo, b)) + aw / 2;
    if (y > ry + aw / 2 && y < H)
      px(laneX + 4, y, laneW - 8, 1, "rgb(255 255 255 / 12%)");
  }
  if (view.windows) {
    const band = (w: number, c: string) =>
      px(laneX, ry + aw / 2 - w * view.speed, laneW, w * 2 * view.speed, c);
    band(state.tune.good, "rgb(120 180 255 / 14%)");
    band(state.tune.perfect, "rgb(255 226 122 / 18%)");
  }
  // Receptors: lit while a pad is down, white on a hit
  const hit = state.last;
  for (let lane = 0; lane < 4; lane++) {
    const flash =
      hit &&
      hit.judgement !== "miss" &&
      hit.lanes.includes(lane as Lane) &&
      time - hit.time < 0.12;
    drawArrow(
      ctx,
      lane as Lane,
      lx(lane),
      ry,
      cell,
      flash ? "flash" : state.down[lane] ? "down" : "receptor",
    );
  }
  // Arrows, last first so earlier ones sit on top
  for (let i = state.notes.length - 1; i >= state.next - 8 && i >= 0; i--) {
    const note = state.notes[i];
    const mark = state.marks[i];
    const y = yAt(note.time);
    if (note.end !== null) {
      const ye = yAt(note.end);
      const held = mark.hold === "held";
      const from = held ? ry + aw / 2 : y + aw / 2;
      if (ye > from && from < H && mark.hold !== "done") {
        const c =
          mark.hold === "broken" || mark.judgement === "miss"
            ? "#6b6680aa"
            : `${LANE_COLORS[note.lane].fill}aa`;
        px(lx(note.lane) + aw / 2 - 5, from, 10, Math.min(H, ye) - from, c);
      }
    }
    if (mark.judgement && mark.judgement !== "miss") continue;
    if (y > H || y < -aw) continue;
    // Two at once: a line to the partner (the notes are in time order, then lane).
    const mate = state.notes[i + 1];
    if (
      !mark.judgement &&
      mate &&
      Math.abs(mate.time - note.time) < 1e-6 &&
      !state.marks[i + 1].judgement
    )
      px(
        lx(note.lane) + aw / 2,
        y + aw / 2 - 1,
        lx(mate.lane) - lx(note.lane),
        3,
        STAGE.light,
      );
    drawArrow(
      ctx,
      note.lane,
      lx(note.lane),
      y,
      cell,
      mark.judgement === "miss" ? "faded" : "note",
    );
  }
  ctx.restore();

  // Kkami
  const frame = poseAt(state, time);
  const bob = frame.pose === "idle" && pulse > 0.5 ? 3 : 0;
  drawKkami(ctx, frame, cx, floorY + 4, 0.75, bob);

  // Words: the judgement over Kkami, the combo at the top, the fever
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  const word = (
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
  ) => {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.lineWidth = Math.max(3, size / 4);
    ctx.strokeStyle = STAGE.ink;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  if (hit && time - hit.time < 0.45) {
    const age = time - hit.time;
    word(
      WORDS[hit.judgement],
      cx,
      floorY - 128 - (view.still ? 0 : age * 20),
      15,
      WORD_COLORS[hit.judgement],
    );
  }
  if (state.combo >= 2) word(`${state.combo} 콤보`, cx, 40, 12, STAGE.light);
  if (state.fever) {
    word("FEVER!", cx, 58, 11, "#ffe27a");
    if (!view.still)
      for (let k = 0; k < 5; k++) {
        const hx = 14 + k * 26;
        const hy = H - 30 - ((time * 60 + k * 17) % 60);
        px(hx + 2, hy, 2, 2, "#f2929d");
        px(hx + 6, hy, 2, 2, "#f2929d");
        px(hx, hy + 2, 10, 2, "#f2929d");
        px(hx + 2, hy + 4, 6, 2, "#f2929d");
        px(hx + 4, hy + 6, 2, 2, "#f2929d");
      }
  }
  if (state.failed !== null) {
    px(0, 0, W, H, "rgb(20 14 40 / 55%)");
    word("체력이 다 떨어졌어요", W / 2, H / 2, 16, STAGE.light);
  }
  if (time < 0 && view.countIn !== false)
    word(
      time < -1.5 ? "준비" : String(Math.ceil(-time / 0.5)),
      W / 2,
      H / 2,
      22,
      STAGE.light,
    );
}

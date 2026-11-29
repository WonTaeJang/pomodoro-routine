// 댄스 스텝 (I-078)의 까미: 집 까미 그림(homeScene의 dog)을 그대로 쓰고 자세만 바꿈.
// 까미는 앉아 있는 모습이라 아래 가운데 두 발이 앞발(가슴에서 곧게 내려옴), 양옆 볼록한 곳이
// 접힌 뒷다리예요. 앞발을 들면 그 발이 바닥에서 떨어져 가슴에서 몸 앞으로 올라감.
// 좌표는 장면 단위(4단위 = 도트 한 칸), 기준점은 까미 몸 가운데, 바닥은 y = 76.

import type { Rect, SceneItem, SceneNode } from "../pixel/scene";
import { HOME_SCENE } from "../sprites/homeScene";
import type { DancePose } from "./danceGame";

/** A filled rectangle in dog units: x, y, width, height, colour. */
export type Box = readonly [number, number, number, number, string];

/** Where his feet touch the floor, below the dog's origin. */
export const DOG_FLOOR = 76;

const INK = "#292a30",
  FUR = "#414249",
  LIGHT = "#575962",
  LINE = "rgb(255 250 240 / 75%)",
  SPARK = "#ffe27a",
  SWEAT = "#9fd0f5";

const mirror = (boxes: readonly Box[]): Box[] =>
  boxes.map(([x, y, w, h, c]) => [-x - w, y, w, h, c]);

/** A front paw raised from the chest to beside his ear (left; mirrored for the right). */
const PAW_UP: Box[] = [
  [-32, 28, 16, 20, INK],
  [-44, 8, 16, 24, INK],
  [-56, -16, 16, 28, INK],
  [-72, -44, 28, 32, INK],
  [-28, 32, 8, 12, FUR],
  [-40, 12, 8, 16, FUR],
  [-52, -12, 8, 20, FUR],
  [-68, -40, 20, 24, FUR],
  [-64, -36, 4, 4, LIGHT],
  [-56, -36, 4, 4, LIGHT],
];
/** A front paw up at chin height (a high five). */
const PAW_HIGH: Box[] = [
  [-28, 28, 16, 24, INK],
  [-40, 8, 16, 24, INK],
  [-60, -16, 28, 28, INK],
  [-24, 32, 8, 16, FUR],
  [-36, 12, 8, 16, FUR],
  [-56, -12, 20, 20, FUR],
  [-52, -8, 4, 4, LIGHT],
  [-44, -8, 4, 4, LIGHT],
];
/** With a front paw off the floor, the hind foot on that side shows. */
const HIND: Box[] = [
  [-52, 64, 24, 12, INK],
  [-48, 64, 16, 8, FUR],
];
/** Sitting down: haunches out to the sides, front paws together. */
const SIT: Box[] = [
  [-72, 52, 36, 24, INK],
  [36, 52, 36, 24, INK],
  [-68, 56, 28, 12, FUR],
  [40, 56, 28, 12, FUR],
  [-28, 60, 24, 16, INK],
  [4, 60, 24, 16, INK],
  [-24, 60, 16, 8, FUR],
  [8, 60, 16, 8, FUR],
  [-20, 68, 4, 4, LIGHT],
  [12, 68, 4, 4, LIGHT],
];
const GLASSES: Box[] = [
  [-36, -12, 24, 16, INK],
  [12, -12, 24, 16, INK],
  [-12, -8, 24, 4, INK],
  [-32, -8, 16, 8, "#1b1b20"],
  [16, -8, 16, 8, "#1b1b20"],
  [-28, -8, 4, 4, "#fffaf0"],
  [20, -8, 4, 4, "#fffaf0"],
];
// Effects around him
const SWOOSH: Box[] = [
  [64, -12, 16, 4, LINE],
  [68, 4, 20, 4, LINE],
  [64, 20, 12, 4, LINE],
];
const SPRING: Box[] = [
  [-36, 84, 4, 12, LINE],
  [32, 84, 4, 12, LINE],
  [-8, 88, 4, 8, LINE],
  [4, 88, 4, 8, LINE],
];
const SPARKLES: Box[] = [
  [-96, -84, 4, 12, SPARK],
  [-100, -80, 12, 4, SPARK],
  [88, -92, 4, 12, SPARK],
  [84, -88, 12, 4, SPARK],
  [-4, -108, 4, 4, SPARK],
];
const DIZZY: Box[] = [
  [-24, -100, 4, 4, SPARK],
  [0, -108, 4, 4, SPARK],
  [24, -100, 4, 4, SPARK],
  [56, -84, 8, 12, SWEAT],
  [52, -76, 8, 8, SWEAT],
];

type Face = "eyes" | "happyFace" | "sleepingEyes";
type PoseSpec = {
  /** Whole dog moved (units). */
  dx?: number;
  dy?: number;
  head?: readonly [number, number];
  tail?: readonly [number, number];
  /** Front paws (the feet at the bottom middle) moved or taken off the floor. */
  pawL?: readonly [number, number] | "up";
  pawR?: readonly [number, number] | "up";
  /** Body (not the paws) moved down. */
  body?: number;
  sit?: boolean;
  face: Face;
  /** Drawn behind the body, in front of the body, on the head, and around him. */
  back?: readonly Box[];
  front?: readonly Box[];
  onHead?: readonly Box[];
  fx?: readonly Box[];
};

const POSES: Record<DancePose, PoseSpec> = {
  idle: { face: "eyes" },
  // A small dip before a step
  ready: { body: 4, head: [0, 8], face: "eyes" },
  left: {
    dx: -16,
    head: [-8, 4],
    pawL: [-14, -8],
    pawR: [2, 0],
    tail: [8, -4],
    face: "happyFace",
    fx: SWOOSH,
  },
  right: {
    dx: 16,
    head: [8, 4],
    pawR: [14, -8],
    pawL: [-2, 0],
    tail: [-2, 4],
    face: "happyFace",
    fx: mirror(SWOOSH),
  },
  crouch: { body: 8, head: [0, 14], face: "happyFace" },
  jump: {
    dy: -44,
    head: [0, -4],
    pawL: [-10, -4],
    pawR: [10, -4],
    tail: [4, -10],
    face: "happyFace",
    fx: SPRING,
  },
  land: {
    body: 6,
    head: [0, 10],
    pawL: [-4, 0],
    pawR: [4, 0],
    face: "happyFace",
  },
  sit: { body: 14, head: [0, 22], sit: true, tail: [0, 18], face: "happyFace" },
  banzai: {
    face: "happyFace",
    pawL: "up",
    pawR: "up",
    back: [...HIND, ...mirror(HIND)],
    front: [...PAW_UP, ...mirror(PAW_UP)],
    fx: SPARKLES,
  },
  hold: {
    face: "happyFace",
    head: [-4, 0],
    pawR: "up",
    back: mirror(HIND),
    front: mirror(PAW_HIGH),
  },
  miss: { dx: -6, head: [8, 6], face: "sleepingEyes", fx: DIZZY },
  spin: { face: "happyFace" },
  flip: {
    dy: -56,
    face: "happyFace",
    pawL: [-6, -8],
    pawR: [6, -8],
    fx: SPARKLES,
  },
  fever: {
    face: "happyFace",
    head: [-4, 0],
    pawR: "up",
    back: mirror(HIND),
    front: mirror(PAW_UP),
    onHead: GLASSES,
  },
};
/** How high a pose lifts him off the floor (units), for the shadow. */
export const liftOf = (pose: DancePose) => -(POSES[pose].dy ?? 0);

const DOG = HOME_SCENE.items.find(
  (item): item is SceneNode => item.kind === "node" && item.id === "dog",
)!;
const FACES = new Set(["eyes", "sleepingEyes", "happyFace", "snackFace"]);
/** Feet are the rectangles at the bottom (the front paws). */
const isPaw = (rect: Rect) => rect.y >= 60;

/** Every rectangle of the dog in one pose, back to front, in dog units. */
function build(pose: DancePose): Box[] {
  const spec = POSES[pose];
  const out: Box[] = [];
  const at = (boxes: readonly Box[] | undefined, x0 = 0, y0 = 0) =>
    boxes?.forEach(([x, y, w, h, c]) => out.push([x0 + x, y0 + y, w, h, c]));
  const walk = (
    item: SceneItem,
    x0: number,
    y0: number,
    part: "body" | "head" | "tail",
  ) => {
    if (item.kind === "rect") {
      let { x, y } = item;
      if (part === "body" && isPaw(item)) {
        if (spec.sit) return;
        const paw = item.x < 0 ? spec.pawL : spec.pawR;
        if (paw === "up") return;
        if (paw) {
          x += paw[0];
          y += paw[1];
        }
      } else if (part === "body") y += spec.body ?? 0;
      out.push([x0 + x, y0 + y, item.width, item.height, item.color]);
      return;
    }
    const id = item.id ?? "";
    if (id.includes(":")) return; // outfits are not worn while dancing
    if (FACES.has(id) ? id !== spec.face : item.opacity === 0) return;
    let x = x0 + item.x;
    let y = y0 + item.y;
    let inner = part;
    if (id === "head") {
      x += spec.head?.[0] ?? 0;
      y += spec.head?.[1] ?? 0;
      inner = "head";
    } else if (id === "tail") {
      x += spec.tail?.[0] ?? 0;
      y += spec.tail?.[1] ?? 0;
      inner = "tail";
    }
    for (const child of item.children) walk(child, x, y, inner);
  };
  const head = DOG.children.find(
    (item): item is SceneNode => item.kind === "node" && item.id === "head",
  )!;
  at(spec.back);
  for (const item of DOG.children) if (item !== head) walk(item, 0, 0, "body");
  if (spec.sit) at(SIT);
  walk(head, 0, 0, "head");
  at(
    spec.onHead,
    head.x + (spec.head?.[0] ?? 0),
    head.y + (spec.head?.[1] ?? 0),
  );
  at(spec.front);
  at(spec.fx);
  const dx = spec.dx ?? 0;
  const dy = spec.dy ?? 0;
  return out.map(([x, y, w, h, c]) => [x + dx, y + dy, w, h, c]);
}

const cache = new Map<DancePose, Box[]>();
/** The dog in a pose (built once). */
export function kkamiBoxes(pose: DancePose): readonly Box[] {
  let boxes = cache.get(pose);
  if (!boxes) cache.set(pose, (boxes = build(pose)));
  return boxes;
}

export const DANCE_POSES = Object.keys(POSES) as DancePose[];

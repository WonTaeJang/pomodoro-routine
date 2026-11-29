/** Things Kkami finds on a walk, in box order. Weights are relative chances. */
export const ITEMS = [
  { id: "leaf", weight: 25 },
  { id: "twig", weight: 25 },
  { id: "stone", weight: 20 },
  { id: "pinecone", weight: 12 },
  { id: "flower", weight: 12 },
  { id: "ball", weight: 6 },
] as const;

/** What a walk can bring home (the gift box gives one of each). */
export type WalkItemId = (typeof ITEMS)[number]["id"];
/**
 * The star piece (I-081): every obstacle run brings one home in place of a
 * walk find. Never found on a plain walk; what it makes is decided later.
 */
export const STAR_PIECE = "star";
/**
 * The note (I-078): every dance step brings one home in place of a walk find.
 * Never found on a plain walk.
 */
export const NOTE = "note";
export type ItemId = WalkItemId | typeof STAR_PIECE | typeof NOTE;
export type ItemCounts = Partial<Record<ItemId, number>>;

const TOTAL_WEIGHT = ITEMS.reduce((sum, item) => sum + item.weight, 0);

/** Chance of finding an item on one walk, in whole percent. */
export function itemPercent(id: WalkItemId): number {
  const item = ITEMS.find((entry) => entry.id === id)!;
  return Math.round((item.weight / TOTAL_WEIGHT) * 100);
}

/** How often an item comes up, in words: 20% or more often, 10% or more sometimes. */
export function itemRarity(id: WalkItemId): "often" | "sometimes" | "rarely" {
  const percent = itemPercent(id);
  return percent >= 20 ? "often" : percent >= 10 ? "sometimes" : "rarely";
}

export function isWalkItemId(value: unknown): value is WalkItemId {
  return ITEMS.some((item) => item.id === value);
}

export function isItemId(value: unknown): value is ItemId {
  return value === STAR_PIECE || value === NOTE || isWalkItemId(value);
}

/** Pick one item by weight. `random` returns [0, 1) like Math.random. */
export function pickItem(random: () => number = Math.random): WalkItemId {
  let roll = random() * TOTAL_WEIGHT;
  for (const item of ITEMS) {
    roll -= item.weight;
    if (roll < 0) return item.id;
  }
  return ITEMS[ITEMS.length - 1].id;
}

/** Each item once, with how many times it came, in the order first seen. */
export function countEach<T extends ItemId>(
  items: readonly T[],
): [T, number][] {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts];
}

export function totalItems(items: ItemCounts): number {
  return Object.values(items).reduce((sum, count) => sum + (count ?? 0), 0);
}

export function isItemCounts(value: unknown): value is ItemCounts {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([id, count]) =>
      isItemId(id) && Number.isSafeInteger(count) && (count as number) > 0,
  );
}

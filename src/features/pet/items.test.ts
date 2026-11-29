import { describe, expect, it } from "vitest";
import {
  countEach,
  isItemCounts,
  isItemId,
  isWalkItemId,
  itemPercent,
  itemRarity,
  ITEMS,
  pickItem,
  STAR_PIECE,
  NOTE,
  totalItems,
} from "./items";
import {
  addSnacks,
  addWalks,
  createPetProfile,
  DAILY_SNACKS,
  DAILY_WALKS,
  seeItems,
  snacksOn,
  walksOn,
} from "./profile";
import { decodePet, PetStorageError } from "./repository";

describe("산책 아이템", () => {
  it.each([
    [0, "leaf"],
    [0.2499, "leaf"],
    [0.25, "twig"],
    [0.5, "stone"],
    [0.7, "pinecone"],
    [0.82, "flower"],
    [0.94, "ball"],
    [0.9999, "ball"],
  ])("확률 %s → %s", (roll, item) => {
    expect(pickItem(() => roll)).toBe(item);
  });

  it("6종의 가중치 합은 100이고 공이 가장 드묾", () => {
    expect(ITEMS).toHaveLength(6);
    expect(ITEMS.reduce((sum, item) => sum + item.weight, 0)).toBe(100);
    expect(Math.min(...ITEMS.map((item) => item.weight))).toBe(6);
  });

  it("보유 수량은 알려진 아이템의 양의 정수만 허용", () => {
    expect(isItemCounts({ leaf: 2, ball: 1 })).toBe(true);
    expect(isItemCounts({})).toBe(true);
    for (const bad of [{ shoe: 1 }, { leaf: 0 }, { leaf: 1.5 }, [], null])
      expect(isItemCounts(bad)).toBe(false);
    expect(totalItems({ leaf: 2, ball: 1 })).toBe(3);
  });

  it("산책마다 아이템 하나, 확인 표시는 찾은 수를 넘지 않고 되돌아가지 않음", () => {
    let pet = createPetProfile("a", 1);
    pet = addWalks(pet, "leaf", 2, 5);
    pet = addWalks(pet, "ball", 1, 6);
    expect(pet).toMatchObject({
      walks: 3,
      items: { leaf: 2, ball: 1 },
      updatedAt: 6,
    });
    expect(seeItems(pet, 99).itemsSeen).toBe(3);
    const seen = seeItems(pet, 2);
    expect(seeItems(seen, 1)).toBe(seen);
  });
});

describe("산책 아이템 확률 (얻는 방법)", () => {
  it("무게로 정한 확률이고, 모두 더하면 100%", () => {
    expect(itemPercent("leaf")).toBe(25);
    expect(itemPercent("ball")).toBe(6);
    expect(ITEMS.reduce((sum, { id }) => sum + itemPercent(id), 0)).toBe(100);
  });

  it("20% 이상은 자주, 10% 이상은 가끔, 그 아래는 드물게", () => {
    expect(itemRarity("leaf")).toBe("often");
    expect(itemRarity("stone")).toBe("often");
    expect(itemRarity("flower")).toBe("sometimes");
    expect(itemRarity("ball")).toBe("rarely");
  });
});

describe("아이템 저장 형식", () => {
  const encode = (version: number, pet: object) =>
    JSON.stringify({ version, state: { pet } });

  it("v3 기록은 산책 0번·빈 상자로 이전", () => {
    const { walks, items, itemsSeen, ...v3 } = createPetProfile("old", 1);
    void walks;
    void items;
    void itemsSeen;
    expect(decodePet(encode(3, v3))).toEqual(createPetProfile("old", 1));
  });

  it("v4 기록을 그대로 복원", () => {
    const pet = {
      ...addWalks(createPetProfile("a", 1), "pinecone", 2, 3),
      itemsSeen: 1,
    };
    expect(decodePet(encode(4, pet))).toEqual({
      ...pet,
      walkDay: null,
      walksOnDay: 0,
      snackDay: null,
      snacksOnDay: 0,
    });
  });

  it.each([
    { walks: 1, items: {}, itemsSeen: 0 }, // walk without its item
    { walks: 1, items: { shoe: 1 }, itemsSeen: 0 },
    { walks: 1, items: { leaf: 1 }, itemsSeen: 2 },
    { walks: -1, items: {}, itemsSeen: 0 },
  ])("손상된 v4 산책 기록을 거부: %j", (broken) => {
    const pet = { ...createPetProfile("a", 1), ...broken };
    expect(() => decodePet(encode(4, pet))).toThrow(PetStorageError);
  });
});

describe("하루 산책 횟수", () => {
  const encode = (version: number, pet: object) =>
    JSON.stringify({ version, state: { pet } });
  const day = (d: number) => new Date(2026, 10, d, 12).getTime();
  const walk = (pet: ReturnType<typeof createPetProfile>, at: number) =>
    addWalks(pet, "leaf", 1, at);

  it("같은 날은 쌓이고, 다음 날이면 다시 1부터", () => {
    let pet = createPetProfile("a", 1);
    for (let i = 0; i < DAILY_WALKS; i++) pet = walk(pet, day(16));
    expect(walksOn(pet, "2026-11-16")).toBe(DAILY_WALKS);
    pet = walk(pet, day(17));
    expect(walksOn(pet, "2026-11-17")).toBe(1);
    expect(walksOn(pet, "2026-11-16")).toBe(0);
    expect(pet.walks).toBe(DAILY_WALKS + 1);
  });

  it("늦게 저장된 지난날 산책은 오늘 횟수를 바꾸지 않음", () => {
    const today = walk(walk(createPetProfile("a", 1), day(17)), day(17));
    const late = addWalks(today, "leaf", 1, day(17), "2026-11-16");
    expect(walksOn(late, "2026-11-17")).toBe(2);
    expect(late.walks).toBe(3);
  });

  it("간식은 하루 단위로 세고, 다음 날 다시 셈", () => {
    const fed = addSnacks(createPetProfile("a", 1), DAILY_SNACKS, day(16));
    expect(snacksOn(fed, "2026-11-16")).toBe(DAILY_SNACKS);
    const next = addSnacks(fed, 1, day(17));
    expect(snacksOn(next, "2026-11-17")).toBe(1);
    expect(snacksOn(next, "2026-11-16")).toBe(0);
    // A late save for the day before adds to the total only.
    const late = addSnacks(next, 1, day(16), "2026-11-16");
    expect(snacksOn(late, "2026-11-17")).toBe(1);
    expect(late.totalSnacks).toBe(DAILY_SNACKS + 2);
  });

  it("v8 기록은 오늘 간식 0번으로 이전, 손상된 횟수는 거부", () => {
    const { snackDay, snacksOnDay, ...v8 } = addSnacks(
      createPetProfile("a", 1),
      2,
      day(16),
    );
    void [snackDay, snacksOnDay];
    expect(decodePet(encode(8, v8))).toMatchObject({
      totalSnacks: 2,
      snackDay: null,
      snacksOnDay: 0,
    });
    for (const broken of [
      { snackDay: null, snacksOnDay: 1 },
      { snackDay: "2026-11-16", snacksOnDay: 3 }, // more than all treats
    ])
      expect(() => decodePet(encode(9, { ...v8, ...broken }))).toThrow(
        PetStorageError,
      );
  });

  it("v5 기록은 오늘 산책 0번으로 이전, 손상된 횟수는 거부", () => {
    const { walkDay, walksOnDay, ...v5 } = walk(
      createPetProfile("a", 1),
      day(16),
    );
    void [walkDay, walksOnDay];
    expect(decodePet(encode(5, v5))).toMatchObject({
      walks: 1,
      walkDay: null,
      walksOnDay: 0,
    });
    for (const broken of [
      { walkDay: null, walksOnDay: 1 },
      { walkDay: "11/16", walksOnDay: 1 },
      { walkDay: "2026-11-16", walksOnDay: 2 }, // more than all walks
    ])
      expect(() => decodePet(encode(6, { ...v5, ...broken }))).toThrow(
        PetStorageError,
      );
  });

  it("별 조각은 재료지만 산책에서는 나오지 않음 (I-081)", () => {
    expect(isItemId(STAR_PIECE)).toBe(true);
    expect(isWalkItemId(STAR_PIECE)).toBe(false);
    expect(isItemCounts({ star: 2, leaf: 1 })).toBe(true);
    for (let i = 0; i < 200; i++)
      expect(pickItem(() => i / 200)).not.toBe(STAR_PIECE);
  });

  it("음표도 재료지만 산책에서는 나오지 않음 (I-078)", () => {
    expect(isItemId(NOTE)).toBe(true);
    expect(isWalkItemId(NOTE)).toBe(false);
    expect(isItemCounts({ note: 1, star: 2 })).toBe(true);
    for (let i = 0; i < 200; i++)
      expect(pickItem(() => i / 200)).not.toBe(NOTE);
  });
});

describe("countEach", () => {
  it("counts each item once, in the order first seen", () => {
    expect(countEach([STAR_PIECE, "leaf", "flower", "leaf"])).toEqual([
      [STAR_PIECE, 1],
      ["leaf", 2],
      ["flower", 1],
    ]);
    expect(countEach([])).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import {
  FURNITURE,
  RECIPES,
  SLOTS,
  canUse,
  editionOf,
  tintOf,
  hasVip,
  isFree,
  isVip,
  setsFor,
  withoutVip,
  availableItems,
  SETS,
  SET_SLOTS,
  canMake,
  furnitureById,
  isPalace,
  isSetPlaced,
  setById,
  setPieces,
  looksFor,
  slotOfLook,
  startersFor,
  stampsSpent,
  snowSpent,
  isSeasonal,
  recipesFor,
  type FurnitureId,
} from "./furniture";
import {
  addWalks,
  createPetProfile,
  giftWaiting,
  receiveGift,
  hasSnow,
  receiveSnow,
  snowWaiting,
  findsRoom,
  isPetProfile,
  makeFurniture,
  materialsLeft,
  MAX_FINDS_PER_WALK,
  placeFurniture,
  type PetProfile,
} from "./profile";
import { appendCare, applyPending, careEntry, readCare } from "./pendingCare";
import { decodePet, PetStorageError } from "./repository";
import type { ItemId } from "./items";

const withItems = (counts: Partial<Record<ItemId, number>>) =>
  Object.entries(counts).reduce(
    (pet, [item, count]) => addWalks(pet, item as ItemId, count!, 2),
    createPetProfile("a", 1),
  );
const encode = (version: number, pet: object) =>
  JSON.stringify({ version, state: { pet } });

describe("가구 만들기", () => {
  it("재료가 있으면 만들고, 쓴 만큼 남은 아이템이 줄어듦", () => {
    const pet = withItems({ twig: 3, leaf: 1 });
    expect(canMake("twigWindow", availableItems(pet.items, pet.spent))).toBe(
      true,
    );
    const made = makeFurniture(pet, "twigWindow", 9);
    expect(made).toMatchObject({
      items: { twig: 3, leaf: 1 }, // every find still counts
      spent: { twig: 2, leaf: 1 },
      furniture: ["twigWindow"],
      updatedAt: 9,
    });
    expect(availableItems(made.items, made.spent)).toEqual({ twig: 1 });
  });

  it("재료가 모자라거나 이미 만든 것은 그대로 둠", () => {
    const short = withItems({ twig: 1, leaf: 1 });
    expect(makeFurniture(short, "twigWindow", 9)).toBe(short);
    const made = makeFurniture(
      withItems({ twig: 8, leaf: 4 }),
      "twigWindow",
      9,
    );
    expect(makeFurniture(made, "twigWindow", 10)).toBe(made);
  });

  it("벽·바닥과 카펫도 만들어 자리에 놓음", () => {
    const made = makeFurniture(
      makeFurniture(
        withItems({ twig: 2, pinecone: 3, ball: 1 }),
        "cabinRoom",
        3,
      ),
      "fringeRug",
      4,
    );
    expect(made.furniture).toEqual(["cabinRoom", "fringeRug"]);
    const placed = placeFurniture(
      placeFurniture(made, "room", "cabinRoom", 5),
      "rug",
      "fringeRug",
      6,
    );
    expect(placed.placed).toEqual({ room: "cabinRoom", rug: "fringeRug" });
    expect(placeFurniture(placed, "rug", "cabinRoom", 7)).toBe(placed); // wrong slot
    expect(looksFor("room", placed.furniture)).toEqual([
      "plainRoom",
      "cabinRoom",
    ]);
    expect(looksFor("rug", [])).toEqual(["plainRug"]);
  });

  it("자리마다 만들 것이 6개씩(별빛 천문대·재즈 클럽 포함, 크리스마스 1개 더), 재료 조합은 서로 다름", () => {
    for (const slot of SLOTS) {
      expect(recipesFor(slot, false)).toHaveLength(6);
      expect(recipesFor(slot, true)).toHaveLength(7);
    }
    for (const { need } of RECIPES)
      expect(Object.values(need).reduce((a, b) => a + b, 0)).toBe(3);
    const recipes = RECIPES.map(({ need }) =>
      Object.entries(need)
        .map(([item, count]) => `${item}${count}`)
        .sort()
        .join(),
    );
    expect(new Set(recipes).size).toBe(RECIPES.length);
  });

  it("고를 수 있는 모양은 기본 모양과 만든 것만", () => {
    expect(looksFor("window", [])).toEqual(["plainWindow"]);
    expect(
      looksFor("window", ["stoneWindow", "pinePot", "twigWindow"]),
    ).toEqual(["plainWindow", "twigWindow", "stoneWindow"]);
  });
});

describe("기본 제공", () => {
  it("칸마다 기본 모양이 먼저, 옷 칸엔 갈색 모자도", () => {
    expect(startersFor("room")).toEqual(["plainRoom"]);
    expect(startersFor("outfit")).toEqual(["plainOutfit", "brownHat"]);
    expect(startersFor("bubble")).toEqual(["plainBubble"]);
  });

  it("모양으로 칸 찾기: 기본 모양도, 만든 것도", () => {
    expect(slotOfLook("plainRug")).toBe("rug");
    expect(slotOfLook("brownHat")).toBe("outfit");
    expect(slotOfLook("palacePot")).toBe("pot");
  });
});

describe("VIP 조각 (아이돌 무대)", () => {
  const VIP_PIECES = [
    "stageRoom",
    "lightstickWindow",
    "standMicPot",
    "centerStageRug",
    "cheerBubble",
  ] as const;

  it("만들 수 없고, VIP 계정에서만 기본 제공처럼 보임", () => {
    for (const id of VIP_PIECES) {
      expect(isVip(id)).toBe(true);
      expect(RECIPES.some((p) => p.id === id)).toBe(false);
      const slot = furnitureById(id).slot;
      expect(startersFor(slot)).not.toContain(id);
      expect(startersFor(slot, true)).toContain(id);
      expect(looksFor(slot, [])).not.toContain(id);
      expect(looksFor(slot, [], true)).toContain(id);
    }
    expect(isVip("plainRoom")).toBe(false);
    expect(isVip("palaceRoom")).toBe(false);
  });

  it("VIP 세트는 VIP 계정에만, 처음부터 넷 다 있음", () => {
    expect(setsFor(false).map((s) => s.id)).not.toContain("stage");
    const stage = setsFor(true).find((s) => s.id === "stage")!;
    expect(setPieces(stage).every((id) => canUse([], id, true))).toBe(true);
    expect(setPieces(stage).some((id) => canUse([], id, false))).toBe(false);
  });

  it("방 기록에는 만들지 않고 놓을 수 있지만, 만들기는 안 됨", () => {
    const pet = withItems({});
    const placed = placeFurniture(pet, "room", "stageRoom", 2);
    expect(placed.placed).toEqual({ room: "stageRoom" });
    expect(makeFurniture(pet, "stageRoom", 2)).toBe(pet);
    // Saved and read back with the VIP piece in place.
    expect(decodePet(encode(12, placed))!.placed).toEqual({
      room: "stageRoom",
    });
    // Never in the made list.
    expect(() =>
      decodePet(encode(12, { ...pet, furniture: ["stageRoom"] })),
    ).toThrow(PetStorageError);
  });

  it("에디션: 궁전·크리스마스·별빛 천문대·아이돌 무대 세트를 다 놓았을 때만, 하나라도 빠지면 없음", () => {
    const stage = setById("stage").pieces;
    const christmas = setById("christmas").pieces;
    expect(editionOf(setById("palace").pieces)).toBe("palace");
    expect(editionOf({ ...christmas, outfit: "santaSuit" })).toBe("christmas");
    expect(editionOf({ ...christmas, rug: "pinkRug" })).toBeNull();
    expect(tintOf(christmas)).toBeNull();
    expect(editionOf({ ...stage, outfit: "brownHat" })).toBe("stage");
    expect(editionOf({ ...stage, pot: "pinePot" })).toBeNull();
    // Not VIP: the stage pieces are not shown, so no VIP edition.
    expect(editionOf(withoutVip(stage))).toBeNull();
    expect(editionOf(setById("cabin").pieces)).toBeNull();
    // The starlit observatory: an edition now, not a colour (I-082).
    const star = setById("star").pieces;
    expect(editionOf({ ...star, bubble: "starBubble" })).toBe("star");
    expect(editionOf({ ...star, window: "twigWindow" })).toBeNull();
    // The jazz club (I-083).
    const jazz = setById("jazz").pieces;
    expect(editionOf({ ...jazz, outfit: "jazzHat" })).toBe("jazz");
    expect(editionOf({ ...jazz, rug: "starRug" })).toBeNull();
    expect(tintOf(star)).toBeNull();
  });

  it("색만 바뀌는 세트: 오두막·꽃·줄무늬를 다 놓았을 때만 본체 색, 에디션 세트와 겹치지 않음", () => {
    expect(tintOf(setById("cabin").pieces)).toBe("cabin");
    expect(tintOf({ ...setById("floral").pieces, outfit: "brownHat" })).toBe(
      "floral",
    );
    expect(tintOf({ ...setById("stripe").pieces, rug: "pinkRug" })).toBeNull();
    expect(tintOf(setById("palace").pieces)).toBeNull();
    expect(SETS.filter((set) => "tint" in set && "edition" in set)).toEqual([]);
  });

  it("VIP가 아니면 VIP 조각만 빼고 보임", () => {
    const placed = {
      room: "stageRoom",
      window: "twigWindow",
      bubble: "cheerBubble",
    } as const;
    expect(hasVip(placed)).toBe(true);
    expect(withoutVip(placed)).toEqual({ window: "twigWindow" });
    expect(hasVip({ window: "twigWindow" })).toBe(false);
  });
});

describe("VIP 선물 상자", () => {
  const DAY = "2026-11-21";
  const NEXT = "2026-11-22";

  it("하루 한 번 산책 재료 6가지를 하나씩, 새 아이템 점은 그대로", () => {
    const pet = withItems({ leaf: 2 });
    const got = receiveGift(pet, 10, DAY);
    expect(got.items).toEqual({
      leaf: 3,
      twig: 1,
      stone: 1,
      pinecone: 1,
      flower: 1,
      ball: 1,
    });
    expect(got.gifts).toBe(1);
    expect(got.giftDay).toBe(DAY);
    expect(got.itemsSeen - pet.itemsSeen).toBe(6);
    expect(giftWaiting(got, DAY)).toBe(false);
    expect(giftWaiting(got, NEXT)).toBe(true);
    // Same day again, or a late save for an older day: nothing.
    expect(receiveGift(got, 11, DAY)).toBe(got);
    expect(receiveGift(got, 11, "2026-11-20")).toBe(got);
    expect(receiveGift(got, 12, NEXT).gifts).toBe(2);
  });

  it("장애물 달리기: 별 조각은 산책 1번의 재료, 별 보너스는 산책으로 세지 않는 재료 (I-081)", () => {
    const at = Date.parse("2026-11-29T09:00");
    const pet = applyPending(withItems({}), [
      careEntry({ kind: "walks", item: "star" }, at),
      careEntry({ kind: "bonus", item: "leaf" }, at + 1),
      careEntry({ kind: "bonus", item: "leaf" }, at + 2),
      careEntry({ kind: "bonus", item: "ball" }, at + 3),
    ]);
    expect(pet.items).toEqual({ star: 1, leaf: 2, ball: 1 });
    expect(pet.walks).toBe(1);
    expect(pet.walksOnDay).toBe(1);
    expect(materialsLeft(pet)).toMatchObject({ star: 1, leaf: 2, ball: 1 });
    // Kept and read back: more items than walks, up to a run's stars each.
    expect(isPetProfile(pet)).toBe(true);
    expect(decodePet(encode(15, pet))).toEqual(pet);
    const tooMany = applyPending(pet, [
      ...Array.from({ length: MAX_FINDS_PER_WALK }, (_, i) =>
        careEntry({ kind: "bonus", item: "leaf" }, at + 10 + i),
      ),
    ]);
    expect(isPetProfile(tooMany)).toBe(false);
    // Room left for more: a walk's five, less the three already kept.
    expect(findsRoom(pet)).toBe(MAX_FINDS_PER_WALK - 3);
    // A star piece can come as a find too (the development build, I-082).
    const stars = applyPending(pet, [
      careEntry({ kind: "bonus", item: "star" }, at + 20),
    ]);
    expect(stars.items.star).toBe(2);
    expect(stars.walks).toBe(pet.walks);
    expect(readCare(careEntry({ kind: "bonus", item: "star" }, at))).toEqual(
      careEntry({ kind: "bonus", item: "star" }, at),
    );
    expect(
      readCare({
        ...careEntry({ kind: "bonus", item: "leaf" }, at),
        item: "acorn",
      }),
    ).toBeNull();
    expect(readCare(careEntry({ kind: "bonus", item: "leaf" }, at))).toEqual(
      careEntry({ kind: "bonus", item: "leaf" }, at),
    );
  });

  it("두 기기에서 같은 날 열어도 합치면 한 번", () => {
    const base = withItems({});
    const a = careEntry({ kind: "gift" }, Date.parse("2026-11-21T09:00"));
    const b = careEntry({ kind: "gift" }, Date.parse("2026-11-21T10:00"));
    const merged = applyPending(base, [a, b]);
    expect(merged.gifts).toBe(1);
    expect(merged.items.ball).toBe(1);
  });

  it("저장하고 다시 읽음, 예전 기록은 선물 0으로", () => {
    const got = receiveGift(withItems({ leaf: 1 }), 10, DAY);
    expect(decodePet(encode(13, got))).toMatchObject({
      gifts: 1,
      giftDay: DAY,
    });
    const old = { ...withItems({ leaf: 1 }) } as Partial<typeof got>;
    delete old.gifts;
    delete old.giftDay;
    expect(decodePet(encode(12, old))).toMatchObject({
      gifts: 0,
      giftDay: null,
    });
    // Items that came from nowhere, or a gift without a day, are rejected.
    expect(() => decodePet(encode(13, { ...got, gifts: 2 }))).toThrow(
      PetStorageError,
    );
    expect(() => decodePet(encode(13, { ...got, giftDay: null }))).toThrow(
      PetStorageError,
    );
  });
});

describe("눈송이 상자와 크리스마스 꾸미기 (I-074)", () => {
  const DAY = "2026-11-23";

  it("11~2월에만 하루 한 번 눈송이 1개", () => {
    const pet = withItems({});
    expect(snowWaiting(pet, "2026-10-31")).toBe(false);
    expect(snowWaiting(pet, "2026-11-01")).toBe(true);
    expect(snowWaiting(pet, "2027-02-28")).toBe(true);
    expect(snowWaiting(pet, "2027-03-01")).toBe(false);
    expect(receiveSnow(pet, 10, "2027-03-01")).toBe(pet);
    const got = receiveSnow(pet, 10, DAY);
    expect(got).toMatchObject({ snows: 1, snowDay: DAY });
    expect(materialsLeft(got).snow).toBe(1);
    expect(receiveSnow(got, 11, DAY)).toBe(got);
    expect(receiveSnow(got, 12, "2026-11-24").snows).toBe(2);
  });

  it("두 기기에서 같은 날 열어도 합치면 한 번", () => {
    const a = careEntry({ kind: "snow" }, Date.parse("2026-11-23T09:00"));
    const b = careEntry({ kind: "snow" }, Date.parse("2026-11-23T10:00"));
    expect(applyPending(withItems({}), [a, b]).snows).toBe(1);
  });

  it("눈송이를 받은 뒤에만 보이고, 눈송이 2개와 아이템 1개로 만듦", () => {
    expect(hasSnow(withItems({}))).toBe(false);
    expect(setsFor(false).map((set) => set.id)).not.toContain("christmas");
    expect(setsFor(false, true).map((set) => set.id)).toContain("christmas");
    for (const slot of SLOTS) {
      const [piece] = recipesFor(slot, true).filter((p) => isSeasonal(p.id));
      expect((piece.need as Record<string, number>).snow).toBe(2);
    }
    let pet = receiveSnow(withItems({ leaf: 1 }), 1, DAY);
    expect(makeFurniture(pet, "christmasTree", 2)).toBe(pet); // one snowflake
    pet = receiveSnow(pet, 3, "2026-11-24");
    const made = makeFurniture(pet, "christmasTree", 4);
    expect(made.furniture).toEqual(["christmasTree"]);
    expect(made.spent).toEqual({ leaf: 1 }); // snowflakes are not items
    expect(snowSpent(made.furniture)).toBe(2);
    expect(materialsLeft(made).snow).toBeUndefined();
  });

  it("v14로 저장하고 다시 읽음, 예전 기록은 눈송이 0으로, 받은 것보다 많이 쓰면 거부", () => {
    const got = receiveSnow(withItems({ leaf: 1 }), 10, DAY);
    expect(decodePet(encode(14, got))).toMatchObject({
      snows: 1,
      snowDay: DAY,
    });
    const old = { ...withItems({ leaf: 1 }) } as Partial<typeof got>;
    delete old.snows;
    delete old.snowDay;
    expect(decodePet(encode(13, old))).toMatchObject({
      snows: 0,
      snowDay: null,
    });
    expect(() => decodePet(encode(14, { ...got, snowDay: null }))).toThrow(
      PetStorageError,
    );
    expect(() =>
      decodePet(encode(14, { ...got, furniture: ["christmasTree"] })),
    ).toThrow(PetStorageError);
  });
});

describe("가구 놓기", () => {
  const owner = makeFurniture(
    withItems({ flower: 2, twig: 1 }),
    "flowerWindow",
    5,
  );

  it("만든 가구를 자기 자리에 놓고, null이면 기본 모양으로", () => {
    const placed = placeFurniture(owner, "window", "flowerWindow", 6);
    expect(placed.placed).toEqual({ window: "flowerWindow" });
    expect(placeFurniture(placed, "window", null, 7).placed).toEqual({});
  });

  it("안 만든 가구나 다른 자리 가구는 놓지 않음", () => {
    expect(placeFurniture(owner, "window", "stoneWindow", 6)).toBe(owner);
    expect(placeFurniture(owner, "pot", "flowerWindow" as FurnitureId, 6)).toBe(
      owner,
    );
  });

  it("저장 대기 중에는 자리마다 마지막 선택만 남김", () => {
    let pending = appendCare(
      [],
      careEntry({ kind: "craft", furniture: "flowerWindow" }, 1),
    );
    pending = appendCare(
      pending,
      careEntry({ kind: "craft", furniture: "flowerWindow" }, 2),
    );
    pending = appendCare(
      pending,
      careEntry(
        { kind: "place", slot: "window", furniture: "flowerWindow" },
        3,
      ),
    );
    pending = appendCare(
      pending,
      careEntry({ kind: "place", slot: "window", furniture: null }, 4),
    );
    expect(pending.map((p) => p.kind)).toEqual(["craft", "place"]);
    const pet = applyPending(withItems({ flower: 2, twig: 1 }), pending);
    expect(pet).toMatchObject({ furniture: ["flowerWindow"], placed: {} });
  });
});

describe("까미 옷", () => {
  // Twenty treats reach Lv.3 (60 points), which earns two hearts.
  const atLevel3 = (pet: PetProfile): PetProfile => ({
    ...pet,
    totalSnacks: 20,
    affinity: { ...pet.affinity, points: 60 },
  });

  it("갈색 모자는 만들지 않아도 바로 입음", () => {
    const pet = withItems({ leaf: 1 });
    expect(looksFor("outfit", [])).toEqual(["plainOutfit", "brownHat"]);
    expect(makeFurniture(pet, "brownHat", 3)).toBe(pet);
    expect(placeFurniture(pet, "outfit", "brownHat", 4).placed).toEqual({
      outfit: "brownHat",
    });
  });

  it("옷은 하트 1개와 아이템 2개로 만들고, 하트는 받은 만큼만", () => {
    const pet = atLevel3(withItems({ flower: 2, leaf: 2, stone: 2 }));
    expect(materialsLeft(pet)).toMatchObject({ heart: 2 });
    const two = makeFurniture(
      makeFurniture(pet, "ginghamBib", 3),
      "creamScarf",
      4,
    );
    expect(two.furniture).toEqual(["ginghamBib", "creamScarf"]);
    expect(two.spent).toEqual({ flower: 2, leaf: 2 }); // hearts are not items
    expect(materialsLeft(two).heart).toBeUndefined();
    expect(makeFurniture(two, "checkShirt", 5)).toBe(two); // out of hearts
    expect(
      makeFurniture(withItems({ flower: 2 }), "ginghamBib", 3).furniture,
    ).toEqual([]); // Lv.1 has no heart
  });

  it("v8 기록을 복원하고, 받은 것보다 하트를 많이 쓴 기록은 거부", () => {
    const made = placeFurniture(
      makeFurniture(atLevel3(withItems({ ball: 2 })), "coneCollar", 3),
      "outfit",
      "coneCollar",
      4,
    );
    expect(decodePet(encode(8, made))).toEqual(made);
    const overspent = {
      ...made,
      totalSnacks: 0,
      affinity: { ...made.affinity, points: 0 },
    };
    expect(() => decodePet(encode(8, overspent))).toThrow(PetStorageError);
    const hat = { ...withItems({ leaf: 1 }), furniture: ["brownHat"] };
    expect(() => decodePet(encode(8, hat))).toThrow(PetStorageError); // free, never made
  });
});

describe("가구 저장 형식", () => {
  it("v4 기록은 가구 없이 이전", () => {
    const { spent, furniture, placed, ...v4 } = withItems({ leaf: 2 });
    void [spent, furniture, placed];
    expect(decodePet(encode(4, v4))).toEqual({
      ...withItems({ leaf: 2 }),
      walkDay: null,
      walksOnDay: 0,
      snackDay: null,
      snacksOnDay: 0,
    });
  });

  it("v6 기록을 그대로 복원(v7과 같은 모양)", () => {
    const pet = placeFurniture(
      makeFurniture(withItems({ stone: 3, leaf: 1 }), "succulentPot", 3),
      "pot",
      "succulentPot",
      4,
    );
    expect(decodePet(encode(6, pet))).toEqual(pet);
    expect(decodePet(encode(7, pet))).toEqual(pet);
  });

  it("v19 이상은 새 버전이라 건드리지 않음", () => {
    expect(() => decodePet(encode(19, withItems({ leaf: 1 })))).toThrow(
      PetStorageError,
    );
  });

  it("v18은 재즈 클럽 조각을 만들고 놓은 채로 저장·복원 (I-083)", () => {
    const pet = placeFurniture(
      makeFurniture(withItems({ note: 2, ball: 1 }), "pianoRug", 0),
      "rug",
      "pianoRug",
      0,
    );
    expect(decodePet(encode(18, pet))).toEqual(pet);
  });

  it("v17은 댄스 스텝의 음표를 재료로 읽음 (I-078)", () => {
    const pet = withItems({ note: 1, leaf: 2 });
    expect(decodePet(encode(17, pet))).toEqual(pet);
  });

  it("v16은 별빛 천문대 조각을 만들고 놓은 채로 저장·복원 (I-082)", () => {
    const pet = placeFurniture(
      makeFurniture(withItems({ star: 2, pinecone: 1 }), "starRoom", 0),
      "room",
      "starRoom",
      0,
    );
    expect(pet.items.star).toBe(2);
    expect(pet.spent).toEqual({ star: 2, pinecone: 1 });
    expect(decodePet(encode(16, pet))).toEqual(pet);
  });

  it("v15는 별 조각을 재료로 읽음 (I-081)", () => {
    const pet = withItems({ star: 2, leaf: 1 });
    expect(decodePet(encode(15, pet))).toEqual(pet);
  });

  it.each<Partial<PetProfile>>([
    { spent: { leaf: 3 } }, // spent more than found
    { furniture: ["chair" as FurnitureId] },
    { furniture: ["twigWindow", "twigWindow"] },
    { placed: { window: "twigWindow" } }, // not made
    { furniture: ["pinePot"], placed: { window: "pinePot" as never } },
    { placed: [] as never },
  ])("손상된 가구 기록을 거부: %j", (broken) => {
    const pet = { ...withItems({ leaf: 2 }), ...broken };
    expect(() => decodePet(encode(7, pet))).toThrow(PetStorageError);
  });
});

describe("말풍선 (발바닥 도장)", () => {
  it("발바닥 도장 1개와 아이템 2개, 도장은 받은 만큼만 남은 재료에 들어감", () => {
    // Except the night sky bubble from star pieces (I-082) and the sheet
    // music bubble from notes (I-083).
    for (const piece of recipesFor("bubble", false).filter(
      (p) => p.id !== "starBubble" && p.id !== "jazzBubble",
    ))
      expect((piece.need as Record<string, number>).stamp).toBe(1);
    const pet = withItems({ flower: 2, leaf: 1 });
    expect(materialsLeft(pet).stamp).toBeUndefined();
    expect(materialsLeft(pet, 2).stamp).toBe(2);
    expect(canMake("heartBubble", materialsLeft(pet))).toBe(false);
    expect(canMake("heartBubble", materialsLeft(pet, 1))).toBe(true);
  });

  it("만들면 아이템만 쓴 것으로 남고, 쓴 도장은 만든 말풍선에서 셈", () => {
    const made = makeFurniture(withItems({ flower: 2 }), "heartBubble", 3);
    expect(made.furniture).toEqual(["heartBubble"]);
    expect(made.spent).toEqual({ flower: 2 }); // stamps are not items
    expect(stampsSpent(made.furniture)).toBe(1);
    expect(materialsLeft(made, 3).stamp).toBe(2);
    expect(materialsLeft(made, 1).stamp).toBeUndefined();
  });

  it("말풍선 자리에 놓고 v10으로 저장·복원, 예전 기록(v9)도 그대로 읽음", () => {
    const placed = placeFurniture(
      makeFurniture(withItems({ stone: 1, ball: 1 }), "gameBubble", 3),
      "bubble",
      "gameBubble",
      4,
    );
    expect(placed.placed).toEqual({ bubble: "gameBubble" });
    expect(looksFor("bubble", placed.furniture)).toEqual([
      "plainBubble",
      "gameBubble",
    ]);
    expect(decodePet(encode(10, placed))).toEqual(placed);
    const v9 = withItems({ leaf: 1 });
    expect(decodePet(encode(9, v9))).toEqual(v9);
  });
});

describe("방 세트", () => {
  it("세트마다 벽·창·화분·러그 하나씩, 제 자리의 가구", () => {
    for (const set of SETS)
      for (const slot of SET_SLOTS)
        expect(furnitureById(set.pieces[slot]).slot).toBe(slot);
  });

  it("방 네 자리의 만들기와 VIP 조각은 모두 꼭 한 세트에 들어감", () => {
    const inSets = SETS.flatMap(setPieces);
    expect(new Set(inSets).size).toBe(inSets.length);
    const roomPieces = FURNITURE.filter(
      (p) => (SET_SLOTS as readonly string[]).includes(p.slot) && !isFree(p.id),
    ).map((p) => p.id);
    expect([...inSets].sort()).toEqual([...roomPieces].sort());
  });

  it("넷이 다 제자리일 때만 놓인 세트, 옷·말풍선은 상관없음", () => {
    const [cabin] = SETS;
    const placed = { ...cabin.pieces, outfit: "coneCollar" } as const;
    expect(isSetPlaced(cabin, placed)).toBe(true);
    expect(isSetPlaced(cabin, { ...placed, rug: "pinkRug" })).toBe(false);
    expect(isSetPlaced(cabin, { ...placed, pot: undefined })).toBe(false);
  });
});

describe("궁전 세트 (발바닥 도장)", () => {
  const PALACE_SET = setById("palace").pieces;
  const SET = Object.values(PALACE_SET);

  it("벽·창·화분·러그 하나씩, 도장 1개와 같은 아이템 2개", () => {
    expect(Object.keys(PALACE_SET)).toEqual(["room", "window", "pot", "rug"]);
    for (const id of SET) {
      const need = RECIPES.find((p) => p.id === id)!.need as Record<
        string,
        number
      >;
      expect(need.stamp).toBe(1);
      expect(Object.values(need).sort()).toEqual([1, 2]);
    }
  });

  it("넷을 다 놓아야 궁전, 하나라도 바꾸면 아님", () => {
    const made = SET.reduce(
      (pet, id) => makeFurniture(pet, id, 3),
      withItems({ pinecone: 2, stone: 2, leaf: 2, ball: 2 }),
    );
    expect(made.furniture).toEqual(SET);
    const palace = Object.entries(PALACE_SET).reduce(
      (pet, [slot, id]) => placeFurniture(pet, slot as never, id, 4),
      made,
    );
    expect(isPalace(palace.placed)).toBe(true);
    expect(isPalace({ ...palace.placed, pot: undefined })).toBe(false);
    expect(isPalace({ ...palace.placed, rug: "pinkRug" })).toBe(false);
    expect(decodePet(encode(11, palace))).toEqual(palace);
  });
});

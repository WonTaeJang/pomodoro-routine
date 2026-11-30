"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import {
  usePetSprite,
  usePetSpriteOutfit,
  usePetSpritePose,
} from "../usePetSprite";
import { Button, VisuallyHidden } from "@/components/ui";
import { usePetCare } from "../usePetCare";
import { petStore, usePetStore } from "../store";
import { petScreenOpened } from "../visits";
import { useStamps } from "../stamps";
import { useTimerStore } from "@/features/timer/store";
import { isOnBreak } from "@/features/timer/timer";
import { PATHS } from "@/lib/paths";
import { useStoresReady } from "@/lib/useHydrateStores";
import { PetBreakTimer } from "./PetBreakTimer";
import styles from "./PetPlayground.module.scss";
import { PetWalk } from "./PetWalk";
import { PetRoomArt, type RoomDecorating } from "./PetRoomArt";
import { PetAffinityDetail, PetHearts, usePetAffinity } from "./PetAffinity";
import {
  EditionMark,
  BoxIcon,
  StatusIcon,
  type PetStatusIcon,
} from "./PetIcons";
import { PetGiftBox } from "./PetGiftBox";
import { PetSnowBox } from "./PetSnowBox";
import { DeviceSleigh } from "./PetSleigh";
import { DevicePianoLid } from "./PetJazz";
import { DeviceConstellation } from "./PetStarry";
import { WalkMenu, WalkMenuPads, WalkMenuPick } from "./PetWalkMenu";
import { useWalkMenu } from "../useWalkMenu";
import { PetRunScreen, RunHudBar, RunPads } from "./PetRun";
import { DanceHudBar, DancePads, PetDanceScreen } from "./PetDance";
import { usePetRun } from "../usePetRun";
import { usePetDance } from "../usePetDance";
import { PetPad } from "./PetPad";
import { PetSpeechBubble } from "./PetSpeechBubble";
import { DecoratePads, DecoratePick, decorateTag } from "./PetDecorate";
import { usePetDecorate } from "../usePetDecorate";
import { useFocusAfter, useMoment, useUntil } from "../useMoment";
import { useKkamiSpeech } from "../useKkamiSpeech";
import { useTimeOfDay } from "../useTimeOfDay";
import {
  HOME_LINE_MS,
  REST_LINE_MS,
  WAKE_LINE_MS,
  speechSituation,
  type SpeechLevel,
} from "../speech";
import { PET_HAPPY_MS } from "../pet";
import {
  lookOf,
  type EditionId,
  type FurnitureId,
  type Slot,
} from "../furniture";
import { useDeviceEdition } from "../useDeviceEdition";
import { useDailyBoxes } from "../useDailyBoxes";
import { useDevStars } from "../useDevStars";
import { GIFT_TOTAL, SNOW_EACH, type DailyBox } from "../profile";
import { shownPlaced, usePetVip, useVipRoomCleanup } from "../usePetVip";
import { PetFoundCard, PetWalkMap } from "./PetTrip";
import { PetItemBox } from "./PetItemBox";
import { PetLog } from "./PetLog";
import { usePetLog } from "../usePetLog";
import { usePetWalkFlow } from "../usePetWalkFlow";
import { useDailyLimitReached } from "../useDailyLimit";
import { DAILY_SNACKS, snacksOn } from "../profile";
import { totalItems } from "../items";
import { stopCareKey } from "./stopCareKey";
import type { PetPose } from "../pet";

const POSE_COPY = {
  sleeping: {
    status: "sleeping",
    action: "wake",
    label: "wakeLabel",
  },
  startled: {
    status: "startled",
    action: "startled",
    label: "startled",
  },
  idle: { status: "idle", action: "pet", label: "petLabel" },
  happy: {
    status: "happy",
    action: "pet",
    label: "petLabel",
  },
  snacking: {
    status: "snackHappy",
    action: "pet",
    label: "petLabel",
  },
} as const satisfies Record<
  PetPose,
  { status: string; action: string; label: string }
>;

export function PetPlayground() {
  const [attempt, setAttempt] = useState(0);
  // The router keeps a page it leaves (hidden, with its state) for a quick
  // way back. Coming back is a new visit: Kkami starts asleep again, the
  // log starts over and his scene starts afresh.
  const pathname = usePathname();
  const [shownAt, setShownAt] = useState(pathname);
  const [visit, setVisit] = useState(0);
  if (pathname !== shownAt) {
    setShownAt(pathname);
    if (pathname === PATHS.pet) setVisit((value) => value + 1);
  }
  useEffect(() => petScreenOpened(), [visit]);
  return (
    <PetRoom
      key={`${visit}-${attempt}`}
      retry={() => setAttempt((value) => value + 1)}
    />
  );
}

function PetRoom({ retry }: { retry: () => void }) {
  const t = useTranslations("pet");
  const storesReady = useStoresReady();
  const hydrated = usePetStore((s) => s.hydrated);
  const storageIssue = usePetStore((s) => s.issue);
  useEffect(() => {
    if (storesReady) void petStore.getState().meet();
  }, [storesReady]);
  const kkami = usePetSprite(storesReady && hydrated);
  useDevStars(storesReady && hydrated);
  // 휴식 중에 오면 까미가 깨어서 쉬자고 반김
  const resting = useTimerStore((s) => isOnBreak(s.timer));
  const { ready, failed, bindCanvas } = kkami;
  const {
    pose,
    walking,
    walk,
    returnHome,
    cheer,
    awakeAt,
    homeAt,
    snackSequence,
    pet,
    feed,
    startStroke,
    moveStroke,
    endStroke,
    clickPet,
  } = usePetCare(ready, resting);
  const sleeping = pose === "sleeping";
  const startled = pose === "startled";
  const snacking = pose === "snacking";
  const happy = pose === "happy" || snacking;
  const copy = POSE_COPY[pose];
  // Care input waits for the scene and for any reaction to finish.
  const canCare = ready && !startled && !happy;

  const walkButton = useRef<HTMLButtonElement>(null);
  useFocusAfter(walking, walkButton);

  usePetSpritePose(kkami, {
    active: !walking,
    pose,
    snackSequence,
  });

  const affinity = usePetAffinity();
  // Shown from the start; the hearts and the card's bar both fold it.
  const [infoOpen, setInfoOpen] = useState(true);
  const infoId = useId();
  const levelUp = affinity.leveledUp;
  const record = usePetStore((s) => s.pet);
  // VIP pieces show only on VIP accounts; others get the starting looks back.
  const vip = usePetVip();
  useVipRoomCleanup(vip);
  const placed = shownPlaced(record?.placed ?? {}, vip);
  const log = usePetLog();
  const addLog = log.add;

  // Log waking up and level ups as they happen.
  const wasAsleep = useRef(true);
  useEffect(() => {
    const asleep = pose === "sleeping" || pose === "startled";
    if (wasAsleep.current && !asleep) addLog({ kind: "wake" });
    wasAsleep.current = asleep;
  }, [pose, addLog]);
  useEffect(() => {
    if (levelUp !== null) addLog({ kind: "level", level: levelUp });
  }, [levelUp, addLog]);

  // Daily boxes in the room: a snow box for everyone in the winter months
  // (I-074) and a gift box for VIP accounts (I-070). Stacked on the floor,
  // the top one first; opened one after another.
  const { boxes, first } = useDailyBoxes(vip, record ?? null);
  const [opening, setOpening] = useState<{
    boxes: DailyBox[];
    at: number;
  } | null>(null);
  const openingBox = opening?.boxes[opening.at];
  const boxStep =
    opening && opening.boxes.length > 1
      ? t("boxes.step", { index: opening.at + 1, total: opening.boxes.length })
      : undefined;
  const nextBox = () =>
    setOpening((now) =>
      now && now.at + 1 < now.boxes.length ? { ...now, at: now.at + 1 } : null,
    );
  function takeSnow() {
    void petStore.getState().recordSnow();
    addLog({ kind: "snow", count: SNOW_EACH });
    cheer();
    nextBox();
  }
  function takeGift(toSets: boolean) {
    void petStore.getState().recordGift();
    addLog({ kind: "gift", count: GIFT_TOTAL });
    cheer();
    if (!toSets) return nextBox();
    setOpening(null);
    openBox(true);
  }

  // A whole edition set placed (palace, Christmas, starlit observatory, idol
  // stage): the device changes.
  const edition = useDeviceEdition(vip);
  useEffect(() => {
    if (edition.notice) addLog({ kind: "edition", edition: edition.notice });
  }, [edition.notice, addLog]);
  // A cycle finished while here (this tab or another): a paw stamp in the log.
  const stamps = useStamps(() => addLog({ kind: "stamp" }));

  // Five treats a day: after that the key rests and only says so in the log.
  const outOfSnacks = useDailyLimitReached(
    record ?? null,
    snacksOn,
    DAILY_SNACKS,
  );
  const giveSnack = () =>
    outOfSnacks ? addLog({ kind: "snackLimit", count: DAILY_SNACKS }) : feed();
  const outing = usePetWalkFlow({
    pet: record ?? null,
    walk,
    returnHome,
    addLog,
  });
  const trip = outing.trip;
  // Walk games (I-076): the walk key opens a list inside the device first.
  // The obstacle run (I-077) has its own screen; the walk stays as it was.
  const run = usePetRun({ addLog });
  useFocusAfter(run.active, walkButton);
  // The dance step (I-078) too, with its own keys while the song plays.
  const dance = usePetDance({ addLog });
  useFocusAfter(dance.active, walkButton);
  /** A game screen is up instead of the room. */
  const gameShown = run.active || dance.active;
  const level = affinity.progress.level;
  const menu = useWalkMenu({
    level,
    onStart: (game) =>
      game === "run"
        ? run.open()
        : game === "dance"
          ? dance.open()
          : outing.start(),
  });
  const choosing = menu.index !== null;
  useFocusAfter(choosing, walkButton);
  /** Out of walks, the key still only answers in the log. */
  const openWalks = () => (outing.outOfWalks ? outing.start() : menu.open());

  // Home stays on screen until the walk has drawn its first frame. A walk is
  // told apart by when Kkami last came home (homeAt changes after each one).
  const [shownWalk, setShownWalk] = useState<number | null>();
  const walkShown = walking && shownWalk === homeAt;

  const [boxOpen, setBoxOpen] = useState(false);
  // Opening at the sets tab (from the first gift box) starts a fresh box.
  const [boxStart, setBoxStart] = useState({ sets: false, n: 0 });
  const newItems =
    affinity.newHeart ||
    stamps.unseen ||
    (record ? record.itemsSeen < totalItems(record.items) : false);
  const boxButton = useRef<HTMLButtonElement>(null);
  function openBox(atSets = false) {
    if (atSets) setBoxStart(({ n }) => ({ sets: true, n: n + 1 }));
    setBoxOpen(true);
    affinity.seeHeart();
    stamps.see();
    void petStore.getState().markItemsSeen();
  }
  function craft(furniture: FurnitureId) {
    void petStore.getState().recordCraft(furniture);
    addLog({ kind: "craft", furniture });
  }

  // Decorating: pick a slot, then a look; Kkami is pleased with the change.
  const decorated = useMoment<true>(PET_HAPPY_MS);
  const decor = usePetDecorate({
    furniture: record?.furniture ?? [],
    placed,
    vip: vip === true,
    addLog,
    onPlaced: () => {
      cheer();
      decorated.show(true);
    },
  });
  const decorating = decor.mode !== null;
  useFocusAfter(decorating, boxButton);
  // What Kkami wears, or tries on while decorating.
  usePetSpriteOutfit(kkami, decor.preview?.outfit ?? lookOf("outfit", placed));

  // What Kkami says (I-058).
  const time = useTimeOfDay();
  const greeting = useUntil(awakeAt, resting ? REST_LINE_MS : WAKE_LINE_MS);
  const backHome = useUntil(homeAt, HOME_LINE_MS);
  const situation = speechSituation({
    pose,
    levelUp: levelUp !== null,
    decorated: decorated.value === true,
    greeting,
    backHome,
    resting,
  });
  const speech = useKkamiSpeech(
    situation,
    (levelUp ?? affinity.progress.level) as SpeechLevel,
    time,
    edition.current === "palace",
  );

  // Picking a slot in the room (the bubble is one too) while decorating.
  const roomDecorating: RoomDecorating | undefined = decor.mode
    ? {
        selected: decor.mode.slot,
        tag: decorateTag(t, decor.mode, decor.looks),
        label: (slot: Slot) =>
          t("decorate.pick", { name: t(`items.slots.${slot}.name`) }),
        onSelect: decor.select,
      }
    : undefined;

  // One status at a time in the header: a passing notice in gold (a level
  // up, then a new device edition), then the mode, then waiting boxes (gold
  // too), then the pose.
  function headerStatus(): {
    icon: PetStatusIcon;
    label: string;
    notice?: true;
  } {
    if (levelUp !== null)
      return {
        icon: "levelUp",
        label: t("affinity.levelUpHeart", { level: levelUp }),
        notice: true,
      };
    if (edition.notice)
      return {
        icon: edition.notice,
        label: t(`edition.${edition.notice}`),
        notice: true,
      };
    // Only while picking: a started walk or a closed list drops it.
    if (choosing && menu.notice)
      return {
        icon: "walk",
        label: t(`walkMenu.${menu.notice.kind}Notice`, {
          level: menu.notice.level,
        }),
        notice: true,
      };
    if (run.active)
      return {
        icon: "walk",
        label: t(run.phase === "paused" ? "run.pauseTitle" : "run.status"),
      };
    if (dance.active)
      return {
        icon: "walk",
        label: t(
          dance.phase === "paused" ? "dance.pauseTitle" : "dance.status",
        ),
      };
    if (walking) return { icon: "walk", label: t("walk.status") };
    if (choosing) return { icon: "walk", label: t("walkMenu.status") };
    if (decorating) return { icon: "decorate", label: t("decorate.status") };
    if (boxes.length > 1)
      return {
        icon: "gift",
        label: t("boxes.arrived", { count: boxes.length }),
        notice: true,
      };
    if (boxes.length === 1)
      return { icon: boxes[0], label: t(`${boxes[0]}.arrived`), notice: true };
    return { icon: pose, label: t(copy.status) };
  }
  const hud = headerStatus();

  // The first walk is walked to the end, so skip stays off.
  const skipLocked = walking && !trip?.canSkip;

  return (
    <main className={styles.page}>
      <VisuallyHidden id="pet-keyboard-help">{t("keyboard")}</VisuallyHidden>

      <PetBreakTimer />
      <section
        className={styles.device}
        aria-label={t("label")}
        data-edition={edition.current ?? undefined}
        data-tint={edition.tint ?? undefined}
      >
        {edition.current && (
          <EditionDecor key={edition.current} edition={edition.current} />
        )}
        <h1 className={styles.name}>{t("name")}</h1>
        <div className={styles.bezel}>
          <div className={styles.lcd}>
            <div className={styles.hud} data-notice={hud.notice === true}>
              {run.active ? (
                <RunHudBar hud={run.hud} status={hud.label} />
              ) : dance.active ? (
                <DanceHudBar hud={dance.hud} status={hud.label} />
              ) : (
                <span className={styles.state} role="status">
                  <StatusIcon status={hud.icon} />
                  {hud.label}
                </span>
              )}
              {gameShown ? null : walking && trip ? (
                <PetWalkMap progress={trip.progress} item={trip.item} />
              ) : decor.mode ? (
                <DecoratePick mode={decor.mode} looks={decor.looks} />
              ) : menu.index !== null ? (
                <WalkMenuPick index={menu.index} />
              ) : (
                <PetHearts
                  {...affinity}
                  open={infoOpen}
                  onToggle={() => setInfoOpen((open) => !open)}
                  controls={infoId}
                />
              )}
            </div>
            {outing.card.value && (
              <PetFoundCard key={outing.card.key} item={outing.card.value} />
            )}
            {walking && (
              <PetWalk
                onStep={outing.step}
                onHome={outing.leave}
                onShown={() => setShownWalk(homeAt)}
              />
            )}
            {run.active && (
              <PetRunScreen
                phase={run.phase}
                hud={run.hud}
                bonus={run.bonus}
                result={run.result}
                item={run.item}
                bindCanvas={run.bindCanvas}
                onPress={run.press}
              />
            )}
            {dance.active && (
              <PetDanceScreen
                phase={dance.phase}
                song={dance.song}
                result={dance.result}
                item={dance.item}
                bonus={dance.bonus}
                bindCanvas={dance.bindCanvas}
                onPause={dance.pause}
              />
            )}
            <div className={styles.room} hidden={walkShown || gameShown}>
              <PetRoomArt preview={decor.preview} decorating={roomDecorating} />
              <PetSpeechBubble
                text={speech}
                look={decor.preview?.bubble ?? lookOf("bubble", placed)}
                pick={
                  roomDecorating && {
                    selected: roomDecorating.selected === "bubble",
                    label: roomDecorating.label("bubble"),
                    tag: roomDecorating.tag,
                    onSelect: () => roomDecorating.onSelect("bubble"),
                  }
                }
              />
              <div className={styles.dog} aria-hidden="true">
                <canvas ref={bindCanvas} />
              </div>
              <button
                className={styles.petTarget}
                aria-describedby="pet-keyboard-help"
                data-sleeping={sleeping || startled}
                aria-label={t(copy.label)}
                disabled={!canCare || decorating || choosing}
                onPointerDown={startStroke}
                onPointerMove={moveStroke}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                onLostPointerCapture={endStroke}
                onClick={clickPet}
                onKeyDown={stopCareKey}
              />
              {/* 오늘의 상자: 까미 옆 바닥에 쌓여 있다가(3개까지) 누르면 맨 위부터 차례로 열림 */}
              {boxes.length > 0 && !decorating && !choosing && (
                <button
                  type="button"
                  className={styles.giftBox}
                  aria-label={
                    boxes.length > 1
                      ? t("boxes.open", { count: boxes.length })
                      : t(`${boxes[0]}.open`)
                  }
                  onClick={() => setOpening({ boxes, at: 0 })}
                  onKeyDown={stopCareKey}
                >
                  {boxes
                    .slice(0, 3)
                    .map((kind, depth) => (
                      <span
                        key={kind}
                        className={styles.pileBox}
                        data-depth={depth}
                      >
                        <BoxIcon box={kind} size={44} />
                      </span>
                    ))
                    .reverse()}
                </button>
              )}
              {/* Kept over the room until the walk draws its first frame,
                  so the room does not flash between the list and the walk. */}
              {(choosing || (walking && !walkShown)) && (
                <WalkMenu
                  index={menu.lastIndex}
                  level={level}
                  walksLeft={outing.walksLeft}
                  onPick={(at) => {
                    // Not while it only covers the room for the walk.
                    if (choosing) menu.pick(at);
                  }}
                />
              )}
              {/*
              까미를 처음 그릴 때까지 방을 가려 두고, 그리면 서서히 걷음 (B-003).
              캔버스를 쓸 수 없는 브라우저에서만 안내와 다시 불러오기를 보여 줌
            */}
              <div
                className={styles.loading}
                data-hidden={ready}
                role={failed ? "alert" : "status"}
              >
                {failed && (
                  <>
                    <p>{t("error")}</p>
                    <Button variant="secondary" size="sm" onClick={retry}>
                      {t("retry")}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className={styles.pads}>
          {run.active ? (
            <RunPads
              phase={run.phase}
              onPress={run.press}
              onPause={run.pause}
              onBack={run.close}
              onHome={run.close}
            />
          ) : dance.active ? (
            <DancePads
              phase={dance.phase}
              onStart={dance.start}
              onResume={dance.resume}
              onStop={dance.stop}
              onBack={dance.close}
              onHome={dance.close}
              onDown={dance.press}
              onUp={dance.release}
            />
          ) : decor.mode ? (
            <DecoratePads
              mode={decor.mode}
              onPrev={decor.prev}
              onNext={decor.next}
              onConfirm={decor.confirm}
              onBack={decor.back}
            />
          ) : menu.index !== null ? (
            <WalkMenuPads
              index={menu.index}
              level={level}
              onPrev={menu.prev}
              onNext={menu.next}
              onConfirm={menu.confirm}
              onBack={menu.close}
            />
          ) : (
            <>
              {/* While away, the other keys rest and walk becomes skip. */}
              <PetPad
                kind="pet"
                label={t(copy.action)}
                onClick={pet}
                disabled={!canCare || walking}
              />
              <PetPad
                kind="feed"
                label={t("feed")}
                onClick={giveSnack}
                resting={outOfSnacks}
                disabled={!canCare || sleeping || walking}
              />
              <PetPad
                ref={walkButton}
                kind={walking ? "skip" : "walk"}
                label={t(walking ? "walk.skip" : "walk.start")}
                onClick={walking ? outing.skip : openWalks}
                resting={!walking && outing.outOfWalks}
                disabled={walking ? !trip?.canSkip : !ready || pose !== "idle"}
                aria-describedby={skipLocked ? `${infoId}-skip` : undefined}
              />
              <PetPad
                ref={boxButton}
                kind="box"
                label={t("items.button")}
                onClick={() => openBox()}
                disabled={!record || walking}
                dot={newItems ? t("items.newItems") : undefined}
              />
            </>
          )}
        </div>
        {skipLocked && (
          <p id={`${infoId}-skip`} className={styles.padHint}>
            {t("walk.skipFirst")}
          </p>
        )}
      </section>

      <div className={styles.below}>
        <PetAffinityDetail
          id={infoId}
          {...affinity}
          open={infoOpen}
          onToggle={() => setInfoOpen((open) => !open)}
        />
        <PetLog entries={log.entries} />
        {storageIssue && (
          <div className={styles.storageIssue} role="alert">
            <span>{t(`storageIssue.${storageIssue}`)}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void petStore.getState().retry();
              }}
            >
              {t("retrySave")}
            </Button>
          </div>
        )}
      </div>
      {openingBox === "snow" && boxes.includes("snow") && (
        <PetSnowBox
          key={`snow-${opening?.at}`}
          first={first.snow}
          step={boxStep}
          onClose={() => setOpening(null)}
          onReceive={takeSnow}
        />
      )}
      {openingBox === "gift" && boxes.includes("gift") && (
        <PetGiftBox
          key={`gift-${opening?.at}`}
          first={first.gift}
          step={boxStep}
          onClose={() => setOpening(null)}
          onReceive={takeGift}
        />
      )}
      {record && (
        <PetItemBox
          key={boxStart.n}
          startTab={boxStart.sets ? "sets" : "materials"}
          open={boxOpen}
          onClose={() => setBoxOpen(false)}
          pet={record}
          vip={vip === true}
          stamps={stamps.earned}
          onCraft={craft}
          onApply={decor.apply}
          onApplySet={(set) => {
            decor.applySet(set);
            // The whole room changes: close the box so it shows.
            setBoxOpen(false);
          }}
          onDecorate={() => {
            setBoxOpen(false);
            decor.start();
          }}
        />
      )}
    </main>
  );
}

/**
 * What an edition adds to the device: a mark on its top edge (crown,
 * ribbon), the whole sleigh around it (Christmas), the constellation
 * badge on its corner (starlit observatory) or the piano lid (jazz club).
 */
function EditionDecor({ edition }: { edition: EditionId }) {
  if (edition === "christmas") return <DeviceSleigh />;
  if (edition === "star") return <DeviceConstellation />;
  if (edition === "jazz") return <DevicePianoLid />;
  return (
    <span
      className={styles.editionMark}
      data-edition={edition}
      aria-hidden="true"
    >
      <EditionMark edition={edition} />
    </span>
  );
}

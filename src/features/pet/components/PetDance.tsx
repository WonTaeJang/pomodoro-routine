"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
} from "react";
import { useTranslations } from "use-intl";
import { VisuallyHidden } from "@/components/ui";
import { cx } from "@/lib/cx";
import type { ItemId, WalkItemId } from "../items";
import { ARROWS, drawKkami, LANE_COLORS } from "../dance/danceDraw";
import { DANCE_FINDS_MAX, HEALTH_MAX } from "../dance/danceGame";
import type { DanceSong, Lane } from "../dance/danceSong";
import type { ClassicId } from "../dance/danceSongs";
import type { DanceHud, DancePhase, DanceResult } from "../dance/useDanceGame";
import { PetPad } from "./PetPad";
import { stopCareKey } from "./stopCareKey";
import room from "./PetPlayground.module.scss";
import { CardStars, GameRewards } from "./PetRun";
import run from "./PetRun.module.scss";
import styles from "./PetDance.module.scss";

const LANE_NAMES = ["left", "right", "up", "down"] as const;
const songName = (song: DanceSong) => `songs.${song.id as ClassicId}` as const;

/** The dance on the device screen (I-078): the canvas and what sits over it. */
export function PetDanceScreen({
  phase,
  song,
  result,
  item,
  bonus,
  bindCanvas,
  onPause,
}: {
  phase: DancePhase;
  song: DanceSong | null;
  result: DanceResult | null;
  item: ItemId | null;
  /** Walk finds health left brought. */
  bonus: readonly WalkItemId[];
  bindCanvas: Ref<HTMLCanvasElement>;
  onPause: () => void;
}) {
  const t = useTranslations("pet.dance");
  return (
    <div className={cx(room.room, run.run, styles.dance)}>
      <canvas
        ref={bindCanvas}
        className={run.canvas}
        role="img"
        aria-label={t("scene")}
        aria-describedby="pet-dance-keys"
      />
      <VisuallyHidden id="pet-dance-keys">{t("keys")}</VisuallyHidden>
      {phase === "playing" && (
        <button
          type="button"
          className={styles.pause}
          onClick={onPause}
          onKeyDown={stopCareKey}
          aria-label={t("pause")}
          title={t("pause")}
        >
          <span aria-hidden="true">Ⅱ</span>
        </button>
      )}
      {phase === "ready" && song && (
        <>
          <p className={styles.guide}>{t("guide")}</p>
          <p className={cx(run.bubble, styles.bubble)}>
            {t("song", { title: t(songName(song)) })}
            <small>{t("readyHint")}</small>
          </p>
        </>
      )}
      {phase === "paused" && (
        <div className={run.dim}>
          <p className={run.panel} role="status">
            <strong>{t("pauseTitle")}</strong>
            <span>{t("pauseHint")}</span>
          </p>
        </div>
      )}
      {phase === "result" && result && (
        <div className={run.dim}>
          <DanceResultCard result={result} item={item} bonus={bonus} />
        </div>
      )}
    </div>
  );
}

/** Kkami on the result card: arms up, or dizzy when out of health. */
function DanceKkami({ tired }: { tired: boolean }) {
  const bind = useCallback(
    (el: HTMLCanvasElement | null) => {
      const ctx = el?.getContext("2d");
      if (!el || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      el.width = 72 * dpr;
      el.height = 72 * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      drawKkami(ctx, { pose: tired ? "miss" : "banzai" }, 36, 66, 0.4);
    },
    [tired],
  );
  return <canvas ref={bind} className={styles.kkami} aria-hidden="true" />;
}

function DanceResultCard({
  result,
  item,
  bonus,
}: {
  result: DanceResult;
  item: ItemId | null;
  bonus: readonly WalkItemId[];
}) {
  const t = useTranslations("pet");
  const title = {
    done: "dance.doneTitle",
    failed: "dance.failedTitle",
    stopped: "dance.stoppedTitle",
  } as const;
  return (
    <section className={run.card} aria-labelledby="dance-result-title">
      <h2 id="dance-result-title" className={run.cardTitle}>
        {t(title[result.end])}
      </h2>
      {/* A star for each walk find health left brought. */}
      <CardStars
        count={result.finds}
        total={DANCE_FINDS_MAX}
        label={t("dance.stars", {
          count: result.finds,
          total: DANCE_FINDS_MAX,
        })}
      />
      <div className={run.cardTop}>
        <DanceKkami tired={result.end === "failed"} />
        <div>
          <p className={run.score}>
            {t("dance.points", { count: result.score })}
          </p>
          {result.record && (
            <span className={run.record}>{t("dance.record")}</span>
          )}
        </div>
      </div>
      <dl className={run.stats}>
        <div>
          <dt>{t("dance.healthLeft")}</dt>
          <dd>{t("dance.percent", { count: result.health })}</dd>
        </div>
        <div>
          <dt>{t("dance.maxCombo")}</dt>
          <dd>{result.maxCombo}</dd>
        </div>
        <div>
          <dt>{t("dance.best")}</dt>
          <dd>{t("dance.points", { count: result.best })}</dd>
        </div>
      </dl>
      <GameRewards item={item} bonus={bonus} />
    </section>
  );
}

/** Health colour: plenty, getting low, nearly out. */
const healthLevel = (health: number) =>
  health > 50 ? "high" : health > 25 ? "mid" : "low";

/** The header while dancing: health and the score (the status is read out only). */
export function DanceHudBar({
  hud,
  status,
}: {
  hud: DanceHud;
  status: string;
}) {
  const t = useTranslations("pet.dance");
  const health = Math.round(Math.max(0, Math.min(HEALTH_MAX, hud.health)));
  return (
    <span className={styles.hud}>
      <VisuallyHidden role="status">{status}</VisuallyHidden>
      <span className={styles.heart} aria-hidden="true">
        ♥
      </span>
      <span
        className={styles.bar}
        data-level={healthLevel(health)}
        role="meter"
        aria-label={t("health")}
        aria-valuemin={0}
        aria-valuemax={HEALTH_MAX}
        aria-valuenow={health}
      >
        <i style={{ width: `${(health / HEALTH_MAX) * 100}%` }} />
      </span>
      <span className={styles.score}>{t("points", { count: hud.score })}</span>
    </span>
  );
}

/** A pixel arrow in the lane's colour (the test page's keys use it too). */
export function ArrowIcon({ lane, size = 27 }: { lane: Lane; size?: number }) {
  const { edge } = LANE_COLORS[lane];
  return (
    <svg
      viewBox="0 0 9 9"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {ARROWS[lane].flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "." ? null : (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill={edge}
            />
          ),
        ),
      )}
    </svg>
  );
}

/** A dance key: steps as it goes down and lets go as it comes up (long arrows). */
function ArrowPad({
  lane,
  onDown,
  onUp,
}: {
  lane: Lane;
  onDown: (lane: Lane, timeStamp: number) => void;
  onUp: (lane: Lane, timeStamp: number) => void;
}) {
  const t = useTranslations("pet.dance");
  const down = (event: PointerEvent<HTMLButtonElement>) => {
    // Every finger counts, not just the first: two arrows at once take two.
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onDown(lane, event.timeStamp);
  };
  const up = (event: PointerEvent<HTMLButtonElement>) =>
    onUp(lane, event.timeStamp);
  // Space or Enter on a focused key works like a finger on it.
  const key = (event: KeyboardEvent<HTMLButtonElement>, pressed: boolean) => {
    stopCareKey(event);
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (pressed && !event.repeat) onDown(lane, event.timeStamp);
    if (!pressed) onUp(lane, event.timeStamp);
  };
  return (
    <button
      type="button"
      className={cx(room.pad, styles.arrowPad)}
      data-lane={lane}
      aria-describedby="pet-dance-keys"
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => key(event, true)}
      onKeyUp={(event) => key(event, false)}
    >
      <span className={room.key} aria-hidden="true">
        <ArrowIcon lane={lane} />
      </span>
      {t(`lanes.${LANE_NAMES[lane]}`)}
    </button>
  );
}

/**
 * The four keys: ◀ ▶ ▲ ▼ while the song plays; otherwise ✓ starts, carries on
 * or goes home and ✕ goes back or stops, as in the obstacle run.
 */
export function DancePads({
  phase,
  onStart,
  onResume,
  onStop,
  onBack,
  onHome,
  onDown,
  onUp,
}: {
  phase: DancePhase;
  onStart: () => void;
  onResume: () => void;
  onStop: () => void;
  onBack: () => void;
  onHome: () => void;
  onDown: (lane: Lane, timeStamp: number) => void;
  onUp: (lane: Lane, timeStamp: number) => void;
}) {
  const t = useTranslations("pet.dance");
  const menu = useTranslations("pet.walkMenu");
  const ok = useRef<HTMLButtonElement>(null);
  // ✓ has the focus on the ready screen, the break and the result.
  useEffect(() => {
    if (phase === "playing" || phase === "ending") return;
    const frame = requestAnimationFrame(() => ok.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [phase]);
  if (phase === "playing")
    return (
      <>
        {([0, 1, 2, 3] as const).map((lane) => (
          <ArrowPad key={lane} lane={lane} onDown={onDown} onUp={onUp} />
        ))}
      </>
    );
  const okLabel = {
    ready: "start",
    paused: "resume",
    ending: "home",
    result: "home",
  } as const;
  const okAction = {
    ready: onStart,
    paused: onResume,
    ending: () => {},
    result: onHome,
  };
  return (
    <>
      <PetPad kind="prev" label={menu("prev")} onClick={() => {}} disabled />
      <PetPad kind="next" label={menu("next")} onClick={() => {}} disabled />
      <PetPad
        ref={ok}
        kind="ok"
        label={t(okLabel[phase])}
        onClick={okAction[phase]}
        disabled={phase === "ending"}
      />
      <PetPad
        kind="cancel"
        label={t(phase === "paused" ? "stop" : "back")}
        onClick={phase === "ready" ? onBack : onStop}
        disabled={phase === "ending" || phase === "result"}
      />
    </>
  );
}

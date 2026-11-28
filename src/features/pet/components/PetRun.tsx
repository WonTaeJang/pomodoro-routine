"use client";

import { useEffect, useRef, type PointerEvent, type Ref } from "react";
import { useTranslations } from "use-intl";
import { VisuallyHidden } from "@/components/ui";
import { cx } from "@/lib/cx";
import type { ItemId } from "../items";
import type { RunHud, RunPhase, RunResult } from "../run/useRunGame";
import { EnergyIcon, ItemIcon, RunTiredIcon } from "./PetIcons";
import { PetPad } from "./PetPad";
import room from "./PetPlayground.module.scss";
import styles from "./PetRun.module.scss";

/** The run on the device screen (I-077): the canvas and what sits over it. */
export function PetRunScreen({
  phase,
  result,
  item,
  bindCanvas,
  onPress,
}: {
  phase: RunPhase;
  result: RunResult | null;
  item: ItemId | null;
  bindCanvas: Ref<HTMLCanvasElement>;
  onPress: () => void;
}) {
  const t = useTranslations("pet.run");
  // A tap anywhere on the screen jumps (or starts, or carries on).
  const tap = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    if (phase === "result" || phase === "ending") return;
    event.preventDefault();
    onPress();
  };
  return (
    <div className={cx(room.room, styles.run)} onPointerDown={tap}>
      <canvas
        ref={bindCanvas}
        className={styles.canvas}
        role="img"
        aria-label={t("scene")}
        aria-describedby="pet-run-keys"
      />
      <VisuallyHidden id="pet-run-keys">{t("keys")}</VisuallyHidden>
      {phase === "ready" && (
        <>
          <p className={styles.guide}>
            <span>{t("guideJump")}</span>
            <span>{t("guideDouble")}</span>
          </p>
          <p className={styles.bubble}>
            {t("readyTitle")}
            <small>{t("readyHint")}</small>
          </p>
        </>
      )}
      {phase === "paused" && (
        <div className={styles.dim}>
          <p className={styles.panel} role="status">
            <strong>{t("pauseTitle")}</strong>
            <span>{t("pauseHint")}</span>
          </p>
        </div>
      )}
      {phase === "result" && result && (
        <div className={styles.dim}>
          <RunResultCard result={result} item={item} />
        </div>
      )}
    </div>
  );
}

function RunResultCard({
  result,
  item,
}: {
  result: RunResult;
  item: ItemId | null;
}) {
  const t = useTranslations("pet");
  return (
    <section className={styles.card} aria-labelledby="run-result-title">
      <h2 id="run-result-title" className={styles.cardTitle}>
        {t("run.resultTitle")}
      </h2>
      <div className={styles.cardTop}>
        <RunTiredIcon />
        <div>
          <p className={styles.score}>
            {t("run.points", { count: result.score })}
          </p>
          {result.record && (
            <span className={styles.record}>{t("run.record")}</span>
          )}
        </div>
      </div>
      <dl className={styles.stats}>
        <div>
          <dt>{t("run.distance")}</dt>
          <dd>{t("run.meters", { count: result.meters })}</dd>
        </div>
        <div>
          <dt>{t("run.kibbles")}</dt>
          <dd>{t("run.kibbleCount", { count: result.kibbles })}</dd>
        </div>
        <div>
          <dt>{t("run.best")}</dt>
          <dd>{t("run.points", { count: result.best })}</dd>
        </div>
      </dl>
      {item && (
        <p className={styles.found}>
          <ItemIcon item={item} size={20} />
          {t("run.found", { object: t(`items.${item}.object`) })}
        </p>
      )}
    </section>
  );
}

/** The header while running: energy bar and score (the status is read out only). */
export function RunHudBar({ hud, status }: { hud: RunHud; status: string }) {
  const t = useTranslations("pet.run");
  const percent = Math.round(Math.max(0, Math.min(1, hud.energy)) * 100);
  return (
    <span className={styles.hud}>
      <VisuallyHidden role="status">{status}</VisuallyHidden>
      <span className={styles.energy}>
        <EnergyIcon />
        <span
          className={styles.bar}
          data-low={percent < 30}
          data-hurt={hud.hurt}
          role="meter"
          aria-label={t("energy")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <i style={{ width: `${percent}%` }} />
        </span>
      </span>
      <span className={styles.hudScore}>
        {t("points", { count: hud.score })}
      </span>
    </span>
  );
}

/** The four keys during the run: ✓ starts, jumps, carries on or goes home. */
export function RunPads({
  phase,
  onPress,
  onPause,
  onBack,
  onHome,
}: {
  phase: RunPhase;
  onPress: () => void;
  onPause: () => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const t = useTranslations("pet.run");
  const menu = useTranslations("pet.walkMenu");
  const ok = useRef<HTMLButtonElement>(null);
  // ✓ has the focus, as in the list before it, and again on the result.
  const atResult = phase === "result";
  useEffect(() => {
    const frame = requestAnimationFrame(() => ok.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [atResult]);
  const okLabel = {
    ready: "go",
    running: "jump",
    paused: "resume",
    ending: "jump",
    result: "home",
  } as const;
  const cancelLabel = {
    ready: "back",
    running: "pause",
    paused: "stop",
    ending: "pause",
    result: "back",
  } as const;
  return (
    <>
      {/* ◀ ▶ rest in this game. */}
      <PetPad kind="prev" label={menu("prev")} onClick={() => {}} disabled />
      <PetPad kind="next" label={menu("next")} onClick={() => {}} disabled />
      <PetPad
        ref={ok}
        kind="ok"
        label={t(okLabel[phase])}
        onClick={phase === "result" ? onHome : onPress}
        // Jumps as the key goes down, not when it comes back up.
        onPress={phase === "result" ? onHome : onPress}
        disabled={phase === "ending"}
      />
      <PetPad
        kind="cancel"
        label={t(cancelLabel[phase])}
        onClick={phase === "ready" ? onBack : onPause}
        disabled={phase === "ending" || phase === "result"}
      />
    </>
  );
}

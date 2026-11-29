"use client";

import { useEffect, useRef, type PointerEvent, type Ref } from "react";
import { useTranslations } from "use-intl";
import { VisuallyHidden } from "@/components/ui";
import { cx } from "@/lib/cx";
import type { ItemId } from "../items";
import { STAMPS_PER_STAGE } from "../run/runGame";
import { STAGES, type StageId } from "../run/runStages";
import type { RunHud, RunPhase, RunResult } from "../run/useRunGame";
import {
  EnergyIcon,
  ItemIcon,
  RunScarfIcon,
  RunStampIcon,
  RunTiredIcon,
  RunTomatoIcon,
} from "./PetIcons";
import { PetPad } from "./PetPad";
import room from "./PetPlayground.module.scss";
import styles from "./PetRun.module.scss";

const sceneryOf = (stage: StageId) => STAGES[stage - 1].scenery;

/** The run on the device screen (I-077): the canvas and what sits over it. */
export function PetRunScreen({
  phase,
  hud,
  result,
  item,
  bindCanvas,
  onPress,
}: {
  phase: RunPhase;
  hud: RunHud;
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
      {phase !== "result" && <RunProgress hud={hud} />}
      {/* A new stage's name drops in for a moment; the run does not stop. */}
      {phase === "running" && hud.stage !== STAGES[0].id && (
        <p key={hud.stage} className={styles.banner} role="status">
          <strong>
            {t("stageName", {
              stage: hud.stage,
              name: t(`scenery.${sceneryOf(hud.stage)}.name`),
            })}
          </strong>
          <small>{t(`scenery.${sceneryOf(hud.stage)}.hint`)}</small>
        </p>
      )}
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

/** The stage under way and how far through the stages, over the top of the screen. */
function RunProgress({ hud }: { hud: RunHud }) {
  const t = useTranslations("pet.run");
  const name = t("stageName", {
    stage: hud.stage,
    name: t(`scenery.${sceneryOf(hud.stage)}.name`),
  });
  return (
    <div className={styles.progress}>
      <span
        className={styles.stageChip}
        style={{ background: STAGES[hud.stage - 1].accent }}
      >
        {name}
      </span>
      <span
        className={styles.track}
        role="meter"
        aria-label={t("progress")}
        aria-valuemin={0}
        aria-valuemax={STAGES.length}
        aria-valuenow={Math.round(hud.progress * 10) / 10}
        aria-valuetext={name}
      >
        {STAGES.map((stage, i) => (
          <i key={stage.id}>
            <b
              style={{
                width: `${Math.min(1, Math.max(0, hud.progress - i)) * 100}%`,
                background: stage.accent,
              }}
            />
          </i>
        ))}
      </span>
    </div>
  );
}

function RunStars({ count }: { count: number }) {
  const t = useTranslations("pet.run");
  return (
    <p className={styles.stars} aria-label={t("stars", { count })}>
      {[0, 1, 2].map((i) => (
        <span key={i} data-on={i < count} aria-hidden="true">
          ★
        </span>
      ))}
    </p>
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
        {t(result.cleared ? "run.clearedTitle" : "run.resultTitle")}
      </h2>
      <RunStars count={result.stars} />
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
          <dt>{t("run.reached")}</dt>
          <dd>
            {result.cleared
              ? t("run.cleared")
              : t("run.stageName", {
                  stage: result.stage,
                  name: t(`run.scenery.${sceneryOf(result.stage)}.name`),
                })}
          </dd>
        </div>
        <div>
          <dt>{t("run.stamps")}</dt>
          <dd>
            {t("run.stampCount", {
              count: result.stamps,
              total: result.stampsTotal,
            })}
          </dd>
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

/** The header while running: energy bar, items, this stage's stamps and the score (the status is read out only). */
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
        {hud.scarf && (
          <span className={styles.item} title={t("scarf")}>
            <RunScarfIcon />
            <VisuallyHidden>{t("scarf")}</VisuallyHidden>
          </span>
        )}
        {hud.slow > 0 && (
          <span className={styles.slow} title={t("slow")}>
            <RunTomatoIcon />
            <VisuallyHidden>{t("slow")}</VisuallyHidden>
          </span>
        )}
      </span>
      <span className={styles.hudRight}>
        <span
          className={styles.stampSlots}
          role="img"
          aria-label={t("stampsHere", {
            count: hud.stamps,
            total: STAMPS_PER_STAGE,
          })}
        >
          {Array.from({ length: STAMPS_PER_STAGE }, (_, i) => (
            <RunStampIcon key={i} found={i < hud.stamps} />
          ))}
        </span>
        <span className={styles.hudScore}>
          {t("points", { count: hud.score })}
        </span>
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

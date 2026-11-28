"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { VisuallyHidden } from "@/components/ui";
import { PadIcon, type PadKind } from "./PetIcons";
import { stopCareKey } from "./stopCareKey";
import styles from "./PetPlayground.module.scss";

/** The click that follows a press it already answered is skipped (ms). */
const PRESS_CLICK_MS = 1000;

/** A round handheld button with a pixel icon and a short name under it. */
export function PetPad({
  kind,
  label,
  dot,
  resting = false,
  onClick,
  onPress,
  "aria-describedby": describedBy = "pet-keyboard-help",
  ...props
}: {
  kind: PadKind;
  label: string;
  onClick: () => void;
  /**
   * Acts the moment the key goes down (pointer down, Space or Enter) instead
   * of on release, for games (the run's jump). Replaces `onClick` when given.
   */
  onPress?: () => void;
  disabled: boolean;
  /** A small red dot with this screen-reader text (e.g. new items). */
  dot?: string;
  /** Greyed like an off key, but still pressable (it only answers in the log). */
  resting?: boolean;
  ref?: Ref<HTMLButtonElement>;
  /** Replaces the keyboard help as the description (e.g. why it is off). */
  "aria-describedby"?: string;
}) {
  const pressedAt = useRef(-Infinity);
  const press = (timeStamp: number) => {
    pressedAt.current = timeStamp;
    onPress?.();
  };
  return (
    <button
      type="button"
      className={styles.pad}
      data-kind={kind}
      data-resting={resting || undefined}
      aria-describedby={describedBy}
      onPointerDown={
        onPress &&
        ((event: PointerEvent<HTMLButtonElement>) => {
          if (event.isPrimary && event.button === 0) press(event.timeStamp);
        })
      }
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        stopCareKey(event);
        if (!onPress || event.repeat) return;
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        press(event.timeStamp);
      }}
      onClick={(event) => {
        if (!onPress) return onClick();
        // Already answered on the way down; a click on its own (a screen
        // reader, say) still counts.
        if (event.timeStamp - pressedAt.current < PRESS_CLICK_MS) return;
        press(event.timeStamp);
      }}
      {...props}
    >
      <span className={styles.key} aria-hidden="true">
        <PadIcon kind={kind} />
        {dot && <i className={styles.dot} />}
      </span>
      {label}
      {dot && <VisuallyHidden>{dot}</VisuallyHidden>}
    </button>
  );
}

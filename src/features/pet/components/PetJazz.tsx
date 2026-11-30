import { GoldNoteArt, PianoLidArt } from "./PetIcons";
import styles from "./PetPlayground.module.scss";

// 재즈 클럽 에디션 (I-083): 재즈 클럽 세트 넷을 모두 놓으면
// - 게임기가 검정 그랜드 피아노가 되고, 윗변에 금테 두른 건반 뚜껑이 앉음
// - 방 위로 금빛 음표가 하나씩 천천히 떠올랐다 사라짐 (음표마다 7~9초)
// 움직임은 CSS만 쓰고, 움직임 줄이기면 음표는 떠오르지 않음

/** Where each note starts (% of the room) and when it sets off. */
const NOTES = [
  { left: 12, delay: 0, cell: 2 },
  { left: 78, delay: 2.4, cell: 2 },
  { left: 34, delay: 4.6, cell: 1.5 },
  { left: 90, delay: 6.2, cell: 1.5 },
  { left: 58, delay: 8.4, cell: 2 },
] as const;

/** The piano lid on the device's top edge: ivory and ebony keys in gold. */
export function DevicePianoLid() {
  return (
    <span className={styles.pianoLid} aria-hidden="true">
      <PianoLidArt />
    </span>
  );
}

/** Gold notes drifting up through the room, one after another. */
export function JazzNotes() {
  return (
    <div className={styles.jazzNotes} aria-hidden="true">
      {NOTES.map(({ left, delay, cell }) => (
        <span
          key={left}
          className={styles.jazzNote}
          style={{ left: `${left}%`, animationDelay: `${delay}s` }}
        >
          <GoldNoteArt cell={cell} />
        </span>
      ))}
    </div>
  );
}

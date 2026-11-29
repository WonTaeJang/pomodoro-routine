import { ConstellationArt, ShootingStarArt } from "./PetIcons";
import styles from "./PetPlayground.module.scss";

// 별빛 천문대 에디션 (I-082): 별빛 천문대 세트 넷을 모두 놓으면
// - 게임기 오른쪽 위 모서리에 밤하늘 배지가 걸리고, 그 안의 강아지 별자리가 숨 쉬듯
//   밝아졌다가 살짝 어두워짐 (2.4초)
// - 방 위쪽으로 별똥별이 가끔 지나감 (45초에 한 번쯤)
// 움직임은 CSS만 쓰고, 움직임 줄이기면 별자리는 중간 밝기로 멈추고 별똥별은 지나가지 않음

/** A night sky badge on the device's top right corner: the dog constellation. */
export function DeviceConstellation() {
  return (
    <span className={styles.constellation} aria-hidden="true">
      <span className={styles.constellationStars}>
        <ConstellationArt />
      </span>
    </span>
  );
}

/** A shooting star crossing the top of the room now and then. */
export function ShootingStar() {
  return (
    <div className={styles.starrySky} aria-hidden="true">
      <div className={styles.shootingFlight}>
        <span className={styles.shootingStar}>
          <ShootingStarArt />
        </span>
      </div>
    </div>
  );
}

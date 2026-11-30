"use client";

// 댄스 스텝 테스트 (I-078, 개발 전용): 실제 놀이와 같은 판정·소리·그림으로 곡을 돌려 보며
// 판정 폭·화살표 속도·지연 보정을 조절하고, 까미 동작과 콤보 특수 동작을 확인함.
// 산책·재료·기록창·최고 기록은 건드리지 않음.
import { useCallback, useEffect, useState, type PointerEvent } from "react";
import {
  Button,
  Card,
  SegmentedControl,
  Slider,
  Switch,
} from "@/components/ui";
import { drawKkami, STAGE } from "@/features/pet/dance/danceDraw";
import { ArrowIcon } from "@/features/pet/components/PetDance";
import {
  FEVER_AT,
  POINTS,
  SPECIAL_EVERY,
  HEALTH,
  HEALTH_MAX,
  TUNING,
  type HealthRule,
  type PoseFrame,
} from "@/features/pet/dance/danceGame";
import { beatTime, type Lane } from "@/features/pet/dance/danceSong";
import { DANCE_SONGS, RECENT_SONGS } from "@/features/pet/dance/danceSongs";
import { useDanceLab, type LabPhase, type LogEntry } from "./useDanceLab";
import styles from "./DanceLab.module.scss";

const PADS: { lane: Lane; mark: string; name: string; keys: string }[] = [
  { lane: 0, mark: "◀", name: "왼쪽", keys: "← A" },
  { lane: 1, mark: "▶", name: "오른쪽", keys: "→ D" },
  { lane: 2, mark: "▲", name: "점프", keys: "↑ W" },
  { lane: 3, mark: "▼", name: "앉기", keys: "↓ S" },
];
const KEY_LANE: Record<string, Lane> = {
  ArrowLeft: 0,
  KeyA: 0,
  ArrowRight: 1,
  KeyD: 1,
  ArrowUp: 2,
  KeyW: 2,
  ArrowDown: 3,
  KeyS: 3,
};
const RATES = [
  { value: "0.5", label: "0.5배" },
  { value: "0.75", label: "0.75배" },
  { value: "1", label: "1배" },
] as const;
/** Health colour: plenty, getting low, nearly out. */
const healthLevel = (health: number) =>
  health > 50 ? "high" : health > 25 ? "mid" : "low";
const titleOf = (id: string) =>
  DANCE_SONGS.find((s) => s.id === id)?.title ?? id;
const PHASE_NOTE: Record<LabPhase, string | null> = {
  ready: "Space로 시작",
  playing: null,
  paused: "잠깐 멈춤 · Space로 계속",
  over: "끝 · Space로 다시",
};
const WORD: Record<LogEntry["judgement"], string> = {
  perfect: "완벽",
  good: "좋아요",
  miss: "놓침",
  hold: "길게 끊김",
};
const POSES: { frame: PoseFrame; name: string }[] = [
  { frame: { pose: "idle" }, name: "기본 (박자에 들썩)" },
  { frame: { pose: "ready" }, name: "스텝 준비" },
  { frame: { pose: "left" }, name: "◀ 왼쪽 스텝" },
  { frame: { pose: "right" }, name: "▶ 오른쪽 스텝" },
  { frame: { pose: "crouch" }, name: "▲ 점프 ① 웅크리기" },
  { frame: { pose: "jump" }, name: "▲ 점프 ② 폴짝" },
  { frame: { pose: "land" }, name: "▲ 점프 ③ 착지" },
  { frame: { pose: "sit" }, name: "▼ 앉기" },
  { frame: { pose: "banzai" }, name: "두 개 동시: 만세" },
  { frame: { pose: "hold" }, name: "길게: 한 발 들기" },
  { frame: { pose: "miss" }, name: "놓침: 비틀" },
  {
    frame: { pose: "spin", scaleX: 0.15 },
    name: `${SPECIAL_EVERY} 콤보: 빙글빙글`,
  },
  {
    frame: { pose: "flip", turn: 2 },
    name: `${SPECIAL_EVERY * 2} 콤보: 공중제비`,
  },
  { frame: { pose: "fever" }, name: `${FEVER_AT} 콤보: 피버 (선글라스)` },
];

function PoseTile({ frame }: { frame: PoseFrame }) {
  const bind = useCallback(
    (el: HTMLCanvasElement | null) => {
      const ctx = el?.getContext("2d");
      if (!el || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      el.width = 150 * dpr;
      el.height = 150 * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, 150);
      bg.addColorStop(0, STAGE.top);
      bg.addColorStop(1, STAGE.bottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 150, 150);
      ctx.fillStyle = STAGE.floor;
      ctx.fillRect(0, 124, 150, 26);
      drawKkami(ctx, frame, 75, 128, 0.62);
    },
    [frame],
  );
  return <canvas ref={bind} className={styles.poseArt} aria-hidden="true" />;
}

function tuningText(
  speed: number,
  offsetMs: number,
  tune: { perfect: number; good: number },
  health: HealthRule,
) {
  return [
    "댄스 스텝 테스트 설정",
    `화살표 속도: ${speed}px/초`,
    `지연 보정: ${offsetMs}ms`,
    `완벽 판정: ±${Math.round(tune.perfect * 1000)}ms (기본 ±${TUNING.perfect * 1000})`,
    `좋아요 판정: ±${Math.round(tune.good * 1000)}ms (기본 ±${TUNING.good * 1000})`,
    `체력: 놓치면 -${health.miss} · 완벽 +${health.perfect} · 좋아요 +${health.good} · 길게 끝까지 +${health.hold} · 0이면 ${health.fail ? "끝" : "계속"}`,
  ].join("\n");
}

export function DanceLab() {
  const {
    song,
    songIndex,
    chooseSong,
    randomSong,
    recent,
    rate,
    changeRate,
    flags,
    setFlags,
    offsetMs,
    setOffsetMs,
    speed,
    setSpeed,
    tune,
    changeTune,
    health,
    changeHealth,
    phase,
    stats,
    log,
    calib,
    calibrate,
    toggle,
    restart,
    pressLane,
    releaseLane,
    bindCanvas,
  } = useDanceLab();
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const note = PHASE_NOTE[phase];
  const hp = stats?.health ?? HEALTH_MAX;

  // Keyboard: arrows or WASD for the pads, Space to start or pause, Enter to restart
  useEffect(() => {
    const typing = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
    const down = (event: KeyboardEvent) => {
      if (typing(event.target) && event.code !== "Space") return;
      const lane = KEY_LANE[event.code];
      if (lane !== undefined) {
        event.preventDefault();
        if (!event.repeat) pressLane(lane, event.timeStamp);
      } else if (event.code === "Space") {
        event.preventDefault();
        if (!event.repeat) toggle();
      } else if (event.code === "Enter" && !typing(event.target)) restart();
      else if (event.code === "Escape") toggle();
    };
    const up = (event: KeyboardEvent) => {
      const lane = KEY_LANE[event.code];
      if (lane !== undefined) releaseLane(lane, event.timeStamp);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [pressLane, releaseLane, toggle, restart]);

  const padDown = (lane: Lane) => (event: PointerEvent<HTMLButtonElement>) => {
    // Every finger counts, not just the first: two arrows at once take two.
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pressLane(lane, event.timeStamp);
  };
  const padUp = (lane: Lane) => (event: PointerEvent<HTMLButtonElement>) =>
    releaseLane(lane, event.timeStamp);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        tuningText(speed, offsetMs, tune, health),
      );
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    window.setTimeout(() => setCopied(null), 2000);
  };

  const notes = song.chart;
  const holds = notes.filter((n) => n.hold).length;
  const chords = new Set(notes.map((n) => n.beat)).size;
  const lengthS = beatTime(song.tempo, song.length);
  const statRows: [string, string][] = stats
    ? [
        ["시간", `${stats.time.toFixed(2)}초`],
        [
          "박 · 마디",
          `${stats.beat.toFixed(1)} · ${Math.floor(stats.beat / 4) + 1}마디`,
        ],
        ["점수", `${stats.score}점`],
        ["콤보 · 최고", `${stats.combo} · ${stats.maxCombo}`],
        [
          "완벽 · 좋아요 · 놓침",
          `${stats.counts.perfect} · ${stats.counts.good} · ${stats.counts.miss}`,
        ],
        ["길게 성공 · 끊김", `${stats.holds.done} · ${stats.holds.broken}`],
        [
          "정확도 · 등급",
          `${Math.round(stats.accuracy * 100)}% · ${stats.grade}`,
        ],
        ["남은 화살표", `${stats.left} / ${stats.total}`],
        [
          "평균 타이밍",
          stats.mean === null
            ? "–"
            : `${stats.mean > 0 ? "+" : ""}${stats.mean}ms ${stats.mean > 0 ? "(늦음)" : stats.mean < 0 ? "(빠름)" : ""}`,
        ],
        ["까미 동작 · 피버", `${stats.pose}${stats.fever ? " · 피버!" : ""}`],
        [
          "체력",
          `${stats.health} / ${HEALTH_MAX}${stats.failed ? " · 다 떨어져서 끝" : ""}`,
        ],
      ]
    : [];
  const progress = stats ? Math.max(0, Math.min(1, stats.time / lengthS)) : 0;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>댄스 스텝 테스트</h1>
          <p className={styles.lead}>
            개발 중에만 열려요. 몇 판을 해도 산책 횟수·재료·기록은 그대로예요.
          </p>
        </div>
        <div className={styles.copy}>
          <Button variant="secondary" size="sm" onClick={copy}>
            설정 복사
          </Button>
          <span role="status" className={styles.copied}>
            {copied === "ok"
              ? "복사했어요"
              : copied === "fail"
                ? "복사하지 못했어요"
                : ""}
          </span>
        </div>
      </header>

      <section className={styles.play} aria-label="플레이 테스트">
        <div className={styles.playMain}>
          <div className={styles.screen}>
            <div className={styles.hud}>
              <span className={styles.songName}>♪ {song.title}</span>
              <span
                className={styles.health}
                role="meter"
                aria-label="체력"
                aria-valuemin={0}
                aria-valuemax={HEALTH_MAX}
                aria-valuenow={hp}
              >
                <span className={styles.heart} aria-hidden="true">
                  ♥
                </span>
                <span className={styles.bar} data-level={healthLevel(hp)}>
                  <i style={{ width: `${(hp / HEALTH_MAX) * 100}%` }} />
                </span>
              </span>
              <span className={styles.score}>{stats?.score ?? 0}점</span>
              <span className={styles.progress} aria-hidden="true">
                <i style={{ width: `${Math.round(progress * 100)}%` }} />
              </span>
            </div>
            <div className={styles.stageBox}>
              <canvas
                ref={bindCanvas}
                className={styles.stage}
                role="img"
                aria-label="댄스 스텝 화면"
              />
              {note && <p className={styles.stageNote}>{note}</p>}
            </div>
          </div>
          <div className={styles.pads}>
            {PADS.map(({ lane, name, keys }) => (
              <button
                key={lane}
                type="button"
                className={styles.pad}
                data-lane={lane}
                onPointerDown={padDown(lane)}
                onPointerUp={padUp(lane)}
                onPointerCancel={padUp(lane)}
              >
                <span className={styles.key}>
                  <ArrowIcon lane={lane} size={22} />
                </span>
                {name}
                <small>{keys}</small>
              </button>
            ))}
          </div>
          <div className={styles.buttons}>
            <Button size="sm" onClick={toggle}>
              {phase === "playing"
                ? "일시정지 (Space)"
                : phase === "paused"
                  ? "계속 (Space)"
                  : "시작 (Space)"}
            </Button>
            <Button size="sm" variant="ghost" onClick={restart}>
              처음부터 (Enter)
            </Button>
          </div>
          <fieldset className={styles.songs}>
            <legend className={styles.songsLabel}>곡</legend>
            <div className={styles.songList}>
              {DANCE_SONGS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={styles.songChip}
                  aria-pressed={i === songIndex}
                  onClick={() => chooseSong(i)}
                >
                  {s.title}
                </button>
              ))}
            </div>
            <div className={styles.random}>
              <Button size="sm" variant="secondary" onClick={randomSong}>
                무작위
              </Button>
              <span className={styles.meta}>
                {recent.length
                  ? `최근 ${RECENT_SONGS}판(빼고 골라요): ${recent.map(titleOf).join(" · ")}`
                  : `실제 놀이처럼 최근 ${RECENT_SONGS}판에 나온 곡은 빼고 골라요`}
              </span>
            </div>
          </fieldset>
          <SegmentedControl<string>
            label="재생 속도"
            options={[...RATES]}
            value={String(rate)}
            onChange={(value) => changeRate(Number(value))}
          />
          <div className={styles.switches}>
            <Switch
              label="자동 플레이"
              description="화살표를 박자에 딱 맞춰 눌러요"
              checked={flags.auto}
              onCheckedChange={(auto) => setFlags((f) => ({ ...f, auto }))}
            />
            <Switch
              label="소리"
              description="끄면 화면 박자만으로 해요"
              checked={flags.sound}
              onCheckedChange={(sound) => setFlags((f) => ({ ...f, sound }))}
            />
            <Switch
              label="판정 폭 보기"
              description="판정 칸 둘레에 완벽(노랑)·좋아요(파랑) 폭을 칠해요"
              checked={flags.windows}
              onCheckedChange={(windows) =>
                setFlags((f) => ({ ...f, windows }))
              }
            />
          </div>
          <dl className={styles.stats}>
            {statRows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className={styles.side}>
          <Card className={styles.tuning}>
            <div className={styles.tuningHead}>
              <h2 className={styles.h2}>조절판</h2>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  changeTune({ ...TUNING });
                  setSpeed(180);
                  setOffsetMs(0);
                  changeHealth({ ...HEALTH });
                }}
              >
                기본값으로
              </Button>
            </div>
            <Slider
              label="화살표 속도"
              value={speed}
              onChange={setSpeed}
              min={100}
              max={320}
              step={10}
              format={(v) => `${v}px/초`}
            />
            <Slider
              label="완벽 판정 폭"
              value={Math.round(tune.perfect * 1000)}
              onChange={(v) =>
                changeTune({
                  ...tune,
                  perfect: Math.min(v, Math.round(tune.good * 1000)) / 1000,
                })
              }
              min={20}
              max={150}
              step={5}
              format={(v) => `±${v}ms`}
            />
            <Slider
              label="좋아요 판정 폭"
              value={Math.round(tune.good * 1000)}
              onChange={(v) =>
                changeTune({
                  ...tune,
                  good: Math.max(v, Math.round(tune.perfect * 1000)) / 1000,
                })
              }
              min={50}
              max={250}
              step={5}
              format={(v) => `±${v}ms`}
            />
            <Slider
              label="지연 보정"
              value={offsetMs}
              onChange={setOffsetMs}
              min={-200}
              max={200}
              step={5}
              format={(v) =>
                `${v > 0 ? "+" : ""}${v}ms ${v > 0 ? "(누른 것을 앞당겨 셈)" : v < 0 ? "(누른 것을 늦춰 셈)" : ""}`
              }
            />
            <div className={styles.calib}>
              <Button
                size="sm"
                variant="secondary"
                onClick={calibrate}
                disabled={calib.running}
              >
                박자 맞추기
              </Button>
              <p className={styles.meta}>
                {calib.running
                  ? `딸깍 소리에 맞춰 아무 화살표나 누르세요 · ${calib.taps}번`
                  : calib.result !== null
                    ? `측정: ${calib.result > 0 ? "+" : ""}${calib.result}ms로 맞췄어요`
                    : "딸깍 소리 20번에 맞춰 누르면 평균 차이로 지연 보정을 맞춰요"}
              </p>
              {calib.running && (
                <span
                  className={styles.beatDot}
                  data-on={
                    (calib.beat >= 0 && calib.beat % 1 === 0) || undefined
                  }
                  key={calib.beat}
                  aria-hidden="true"
                />
              )}
            </div>
            <p className={styles.derived}>
              점수: 완벽 {POINTS.perfect} · 좋아요 {POINTS.good} · 길게 끝까지 +
              {POINTS.hold} · 특수 동작은 {SPECIAL_EVERY}콤보마다, 피버는{" "}
              {FEVER_AT}콤보부터 놓칠 때까지(연출만)
            </p>
          </Card>
          <Card className={styles.tuning}>
            <div className={styles.tuningHead}>
              <h2 className={styles.h2}>체력</h2>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => changeHealth({ ...HEALTH })}
              >
                기본값으로
              </Button>
            </div>
            <p className={styles.meta}>
              가득 찬 채({HEALTH_MAX}) 시작해서 놓치면 줄고 맞추면 조금씩
              차올라요.
            </p>
            <Slider
              label="놓치면 (길게 일찍 떼도)"
              value={health.miss}
              onChange={(miss) => changeHealth({ ...health, miss })}
              min={0}
              max={30}
              step={1}
              format={(v) => `-${v}`}
            />
            <Slider
              label="완벽이면"
              value={health.perfect}
              onChange={(perfect) => changeHealth({ ...health, perfect })}
              min={0}
              max={10}
              step={1}
              format={(v) => `+${v}`}
            />
            <Slider
              label="좋아요면"
              value={health.good}
              onChange={(good) => changeHealth({ ...health, good })}
              min={0}
              max={10}
              step={1}
              format={(v) => `+${v}`}
            />
            <Slider
              label="길게 끝까지 누르면"
              value={health.hold}
              onChange={(hold) => changeHealth({ ...health, hold })}
              min={0}
              max={10}
              step={1}
              format={(v) => `+${v}`}
            />
            <Switch
              label="체력이 0이면 끝"
              description="끄면 0이 돼도 곡 끝까지 해요"
              checked={health.fail}
              onCheckedChange={(fail) => changeHealth({ ...health, fail })}
            />
            <p className={styles.derived}>
              지금 값이면 처음부터 연달아{" "}
              {Math.ceil(HEALTH_MAX / Math.max(1, health.miss))}번 놓치면 끝,
              놓친 뒤 완벽{" "}
              {health.perfect
                ? `${Math.ceil(health.miss / health.perfect)}번`
                : "으론 안 차요"}
              이면 그만큼 다시 차요.
            </p>
          </Card>
          <Card className={styles.logCard}>
            <h2 className={styles.h2}>판정 기록</h2>
            {log.length ? (
              <ol className={styles.log}>
                {log.map((entry) => (
                  <li key={entry.id} data-judgement={entry.judgement}>
                    <span>
                      {entry.lane === null ? "" : PADS[entry.lane].mark}
                    </span>
                    <b>{WORD[entry.judgement]}</b>
                    <span>
                      {entry.ms === null
                        ? ""
                        : `${entry.ms > 0 ? "+" : ""}${entry.ms}ms`}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.meta}>
                누르면 여기에 판정과 얼마나 빠르고 늦었는지가 남아요.
              </p>
            )}
          </Card>
          <Card className={styles.logCard}>
            <h2 className={styles.h2}>곡 정보</h2>
            <p className={styles.meta}>
              {song.title}
              {song.composer ? ` (${song.composer})` : ""} · 빠르기{" "}
              {song.tempo.length > 1
                ? `${song.tempo[0].bpm} → ${song.tempo.at(-1)?.bpm} (점점 빨라짐)`
                : song.tempo[0].bpm}{" "}
              · {song.meter}/4박자 · {song.length}박 ({lengthS.toFixed(1)}초) ·
              화살표 {notes.length}개 (길게 {holds}개, 동시{" "}
              {notes.length - chords}쌍)
            </p>
          </Card>
        </div>
      </section>

      <section className={styles.block} aria-labelledby="lab-poses">
        <h2 id="lab-poses" className={styles.h2}>
          까미 동작
        </h2>
        <p className={styles.note}>
          집 까미 그림 그대로예요. 아래 가운데 두 발이 앞발이라, 앞발을 들면 그
          발이 바닥에서 떨어져 가슴에서 올라가요.
        </p>
        <div className={styles.poses}>
          {POSES.map(({ frame, name }) => (
            <figure key={name} className={styles.pose}>
              <PoseTile frame={frame} />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}

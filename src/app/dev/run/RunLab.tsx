"use client";

// 장애물 달리기 테스트 (I-077, 개발 전용): 실제 놀이와 같은 계산으로 달려 보며 값을 조절하고,
// 장애물과 까미 동작을 도트 그대로 확인함. 산책·재료·기록창·최고 기록은 그대로.
import { useCallback, useEffect, useState, type PointerEvent } from "react";
import {
  Button,
  Card,
  SegmentedControl,
  Slider,
  Switch,
  TextField,
} from "@/components/ui";
import {
  artSize,
  CELL,
  dotRuns,
  kkamiArt,
  OBSTACLE_ART,
  OBSTACLE_KINDS,
  OVERHEAD,
  STREAMS,
  SURFACES,
  TREAT_ART,
  type Art,
  type KkamiPose,
  type ObstacleKind,
  type FoodKind,
} from "@/features/pet/run/runArt";
import { clearance, type Clearance } from "@/features/pet/run/runClearance";
import { ICE, MOVERS, STAMP_LIFT } from "@/features/pet/run/runCourse";
import {
  RUN,
  SLOW,
  STEAM,
  TUNING,
  type RunTuning,
} from "@/features/pet/run/runGame";
import { ALL_CHUNKS, STAGES, stagesWith } from "@/features/pet/run/runStages";
import { jumpReach } from "@/features/pet/run/runPilot";
import { shown, TUNE_GROUPS, tuningText, withShown } from "./labTuning";
import { useRunLab, type LabStage } from "./useRunLab";
import styles from "./RunLab.module.scss";

const NAMES: Record<ObstacleKind, string> = {
  rock: "돌멩이",
  bush: "덤불",
  puddle: "웅덩이",
  bench: "등받이 벤치",
  sign: "높은 안내판",
  logs: "통나무 더미",
  bird: "낮게 나는 참새",
  arch: "덩굴 아치",
  castle: "모래성",
  starfish: "불가사리",
  boards: "서핑보드",
  parasol: "파라솔",
  gull: "갈매기",
  ball: "굴러오는 비치볼",
  stump: "그루터기",
  fire: "모닥불",
  tent: "텐트",
  clothes: "빨랫줄",
  squirrel: "달려오는 다람쥐",
  stream: "개울과 징검돌",
  boxes: "상자",
  trash: "쓰레기통",
  crates: "우유 상자 탑",
  awning: "차양막",
  pigeon: "비둘기",
  tin: "굴러오는 깡통",
  steam: "김 뿜는 맨홀",
  pile: "눈 더미",
  sled: "썰매",
  snowman: "눈사람",
  eaves: "고드름 처마",
  snowball: "굴러오는 눈덩이",
  crack: "얼음 틈",
  ice: "얼음판",
};
const SCENERY_NAMES = {
  park: "공원",
  beach: "바닷가",
  forest: "숲속 캠핑장",
  night: "밤의 골목 시장",
  snow: "눈 덮인 언덕",
} as const;
const stageName = (index: number) =>
  `${STAGES[index].id}단계 ${SCENERY_NAMES[STAGES[index].scenery]}`;
/** Which stages lay pieces with this obstacle. */
const stagesOf = (kind: ObstacleKind) =>
  stagesWith(kind).map((stage) => `${stage.id}단계`);
/** The stages that have any of these spots. */
const stagesHaving = (
  spots: (stage: (typeof STAGES)[number]) => readonly number[],
) =>
  STAGES.filter((stage) => spots(stage).length)
    .map((stage) => `${stage.id}단계`)
    .join(", ");
const foodAt = (food: FoodKind) =>
  STAGES.filter((stage) => stage.food === food)
    .map(
      (stage) =>
        `${stage.id}단계 ${stage.foodAt.length}개` +
        (stage.riskyFoodAt.length
          ? ` + ${NAMES[stage.riskyOver]} 위 ${stage.riskyFoodAt.length}개`
          : ""),
    )
    .join(", ");
const FOOD_NAMES: { kind: FoodKind; name: string }[] = [
  { kind: "snack", name: "뼈다귀 간식" },
  { kind: "melon", name: "수박 조각" },
  { kind: "potato", name: "군고구마" },
  { kind: "jerky", name: "육포" },
  { kind: "porridge", name: "닭죽" },
];
const TREATS: {
  kind: keyof typeof TREAT_ART;
  name: string;
  note: (tune: RunTuning) => string;
}[] = [
  {
    kind: "kibble",
    name: "과자",
    note: () => `+${RUN.points.kibble}점 · 장애물 위 아치와 쉬는 구간 줄`,
  },
  ...FOOD_NAMES.map(({ kind, name }) => ({
    kind,
    name,
    note: (tune: RunTuning) =>
      `힘 +${Math.round(tune.snack * 100)}% · +${RUN.points.snack}점 · ${foodAt(kind)}`,
  })),
  {
    kind: "scarf",
    name: "폭신한 목도리",
    note: () =>
      `다음 부딪힘 한 번을 막음(힘·속도 그대로) · ${stagesHaving((s) => s.scarfAt)}`,
  },
  {
    kind: "bowl",
    name: "까미 밥그릇",
    note: () => "힘 100% · 단계 끝 문 앞 · 공중에서 지나가도 먹음",
  },
  {
    kind: "tomato",
    name: "토마토 타이머",
    note: () =>
      `${SLOW.time}초 동안 ${SLOW.rate}배 느리게 · ${stagesHaving((s) => s.tomatoAt)}`,
  },
  {
    kind: "stamp",
    name: "발자국 도장",
    note: () =>
      `+${RUN.points.stamp}점 · 단계마다 3개 · 땅 위 ${STAMP_LIFT}px (2단 점프)`,
  },
];
const POSES: { pose: KkamiPose; name: string }[] = [
  { pose: "run0", name: "달리기 1" },
  { pose: "run1", name: "달리기 2" },
  { pose: "run2", name: "달리기 3" },
  { pose: "run3", name: "달리기 4" },
  { pose: "jump", name: "점프 (땅 가까이)" },
  { pose: "jump2", name: "점프 (다리 모음)" },
  { pose: "hit", name: "부딪힘" },
  { pose: "tired", name: "지침" },
];
const RATES = [
  { value: "0.25", label: "0.25배" },
  { value: "0.5", label: "0.5배" },
  { value: "1", label: "1배" },
] as const;
type Rate = (typeof RATES)[number]["value"];
const STAGE_NOTE: Record<LabStage, string | null> = {
  ready: "Space · ↑ · 화면 누르기로 출발",
  running: null,
  paused: "잠깐 멈춤 · Esc로 계속, →로 한 프레임",
  over: "끝 · 누르면 처음부터",
};
const chunkIds = (kind: ObstacleKind) =>
  ALL_CHUNKS.filter((chunk) =>
    chunk.obstacles.some((o) => o.kind === kind),
  ).map((chunk) => chunk.id);

/** Pixel art on a dot grid; the dots that bump outlined in blue. */
function ArtTile({
  art,
  hits,
  scale = 1.5,
}: {
  art: Art;
  hits: boolean;
  scale?: number;
}) {
  const { width, height } = artSize(art);
  const bind = useCallback(
    (el: HTMLCanvasElement | null) => {
      const ctx = el?.getContext("2d");
      if (!el || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const k = scale * dpr;
      el.width = Math.round(width * k);
      el.height = Math.round(height * k);
      art.rows.forEach((row, j) =>
        [...row].forEach((c, i) => {
          const color = (art.colors as Record<string, string>)[c];
          if (!color) return;
          ctx.fillStyle = color;
          ctx.fillRect(i * CELL * k, j * CELL * k, CELL * k, CELL * k);
        }),
      );
      ctx.strokeStyle = "rgb(94 82 70 / 14%)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += CELL) {
        ctx.beginPath();
        ctx.moveTo(x * k + 0.5, 0);
        ctx.lineTo(x * k + 0.5, height * k);
        ctx.stroke();
      }
      for (let y = 0; y <= height; y += CELL) {
        ctx.beginPath();
        ctx.moveTo(0, y * k + 0.5);
        ctx.lineTo(width * k, y * k + 0.5);
        ctx.stroke();
      }
      if (!hits) return;
      ctx.strokeStyle = "rgb(40 110 220 / 85%)";
      ctx.lineWidth = 1.5 * dpr;
      for (const b of dotRuns(art))
        ctx.strokeRect(
          b.x * k + dpr,
          (b.y + height) * k + dpr,
          b.width * k - 2 * dpr,
          b.height * k - 2 * dpr,
        );
    },
    [art, hits, scale, width, height],
  );
  return (
    <canvas
      ref={bind}
      className={styles.art}
      style={{ width: width * scale, height: height * scale }}
      aria-hidden="true"
    />
  );
}

type Clearances = Partial<Record<ObstacleKind, Clearance[]>>;
const SETTLE_MS = 250;

/** The speeds an obstacle is met at: its first stage's start, middle and top speed. */
function speedsOf(kind: ObstacleKind, tune: RunTuning) {
  const stage = stagesWith(kind)[0] ?? STAGES[0];
  const low = Math.round(tune.start * stage.pace);
  const high = Math.round(tune.max * stage.pace);
  return [low, Math.round((low + high) / 20) * 10, high];
}

/**
 * Take-off room for every obstacle at three speeds, for the current values.
 * Each table re-runs whole jumps, so it waits for the sliders to settle and
 * works one table at a time between frames.
 */
function useClearances(tune: RunTuning) {
  const [tables, setTables] = useState<{ tune: RunTuning; rows: Clearances }>({
    tune,
    rows: {},
  });
  useEffect(() => {
    // Ice never bumps: nothing to measure.
    const jobs = OBSTACLE_KINDS.filter(
      (kind) => !SURFACES.includes(kind),
    ).flatMap((kind) => speedsOf(kind, tune).map((speed) => ({ kind, speed })));
    const rows: Clearances = {};
    let timer = window.setTimeout(function next() {
      const job = jobs.shift();
      if (!job) return setTables({ tune, rows });
      (rows[job.kind] ??= []).push(clearance(job.kind, job.speed, tune));
      timer = window.setTimeout(next, 0);
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [tune]);
  return { rows: tables.rows, fresh: tables.tune === tune };
}

const px = (width: number, speed: number) =>
  `${width}px · ${(width / speed).toFixed(2)}초`;

function ClearanceTable({
  rows,
  overhead,
}: {
  rows: Clearance[] | undefined;
  overhead: boolean;
}) {
  if (!rows) return <p className={styles.meta}>계산 중…</p>;
  // Overhead: running on is always fine; how wide is the spot where a jump bumps?
  if (overhead)
    return (
      <table className={styles.windows}>
        <thead>
          <tr>
            <th>속도</th>
            <th>뛰면 부딪힘</th>
            <th>2단으로 넘기</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ speed, danger, double }) => (
            <tr key={speed}>
              <td>{speed}</td>
              <td>{px(danger, speed)}</td>
              <td>{double > 0 ? `${double}px` : "못 넘음"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  return (
    <table className={styles.windows}>
      <thead>
        <tr>
          <th>속도</th>
          <th>한 번</th>
          <th>2단만</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ speed, single, double }) => (
          <tr key={speed}>
            <td>{speed}</td>
            <td>{single > 0 ? px(single, speed) : "못 넘음"}</td>
            <td>{double > 0 ? `${double}px` : "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function RunLab() {
  const {
    tune,
    setTune,
    seed,
    setSeed,
    flags,
    setFlags,
    rate,
    setRate,
    stage,
    stats,
    bindCanvas,
    press,
    togglePause,
    stepFrame,
    restart,
    newCourse,
    first,
    startAt,
  } = useRunLab();
  const clearances = useClearances(tune);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const [seedText, setSeedText] = useState(String(seed));
  const reach = jumpReach(tune);
  const note = STAGE_NOTE[stage];

  const copy = async () => {
    setCopied((await copyText(tuningText(tune))) ? "ok" : "fail");
    window.setTimeout(() => setCopied(null), 2000);
  };
  const tap = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    press();
  };
  const goToSeed = () => {
    const next = Number.parseInt(seedText, 10);
    if (!Number.isFinite(next)) return;
    setSeed(next);
    restart(next);
  };
  const statRows: [string, string][] = stats
    ? [
        ["속도", `${stats.speed} px/초`],
        ["거리", `${stats.meters} m`],
        ["시간", `${stats.t.toFixed(1)} 초`],
        ["힘", `${Math.round(stats.energy * 100)}%`],
        ["높이", `${stats.height} px`],
        ["동작", stats.pose],
        ["점수", `${stats.score}점`],
        ["부딪힘 · 과자", `${stats.bumps}번 · ${stats.kibbles}개`],
        [
          "단계 · 도장",
          `${stageName(stats.stage - 1)} · 별 ${stats.stamps}/${STAGES.length}${stats.cleared ? " · 골인" : ""}`,
        ],
        ["지금 조각", stats.piece],
        [
          "토마토 타이머",
          stats.slow > 0 ? `${stats.slow.toFixed(1)}초 남음` : "–",
        ],
      ]
    : [];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>장애물 달리기 테스트</h1>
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
              <span className={styles.bar} aria-hidden="true">
                <i
                  style={{
                    width: `${Math.round((stats?.energy ?? 1) * 100)}%`,
                  }}
                />
              </span>
              <span className={styles.score}>{stats?.score ?? 0}점</span>
            </div>
            <div className={styles.stageBox} onPointerDown={tap}>
              <canvas
                ref={bindCanvas}
                className={styles.stage}
                role="img"
                aria-label="게임 화면. 누르면 점프"
              />
              {note && <p className={styles.stageNote}>{note}</p>}
            </div>
          </div>
          <div className={styles.buttons}>
            <Button size="sm" onPointerDown={tap}>
              점프 (Space)
            </Button>
            <Button size="sm" variant="secondary" onClick={togglePause}>
              {stage === "paused" ? "계속 (Esc)" : "일시정지 (Esc)"}
            </Button>
            <Button size="sm" variant="secondary" onClick={stepFrame}>
              한 프레임 (→)
            </Button>
            <Button size="sm" variant="ghost" onClick={() => restart()}>
              처음부터
            </Button>
          </div>
          <SegmentedControl<string>
            label="시작 단계"
            options={STAGES.map((_, i) => ({
              value: String(i),
              label: `${STAGES[i].id}단계`,
            }))}
            value={String(first)}
            onChange={(value) => startAt(Number(value))}
          />
          <SegmentedControl<Rate>
            label="재생 속도"
            options={[...RATES]}
            value={String(rate) as Rate}
            onChange={(value) => setRate(Number(value))}
          />
          <div className={styles.switches}>
            <Switch
              label="무적"
              description="힘이 줄지 않아요"
              checked={flags.god}
              onCheckedChange={(god) => setFlags((f) => ({ ...f, god }))}
            />
            <Switch
              label="판정 보기"
              description="부딪히는 도트를 색칠해요 (까미 빨강, 장애물 파랑)"
              checked={flags.hits}
              onCheckedChange={(hits) => setFlags((f) => ({ ...f, hits }))}
            />
            <Switch
              label="자동 달리기"
              description="알아서 넘으며 코스를 보여 줘요"
              checked={flags.auto}
              onCheckedChange={(auto) => setFlags((f) => ({ ...f, auto }))}
            />
          </div>
          <form
            className={styles.seed}
            onSubmit={(event) => {
              event.preventDefault();
              goToSeed();
            }}
          >
            <TextField
              label="시드 (같은 시드는 같은 코스)"
              value={seedText}
              onChange={(event) => setSeedText(event.target.value)}
              inputMode="numeric"
            />
            <Button size="sm" variant="secondary" type="submit">
              이 시드로
            </Button>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() => setSeedText(String(newCourse()))}
            >
              새 코스
            </Button>
          </form>
          <dl className={styles.stats}>
            {statRows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <Card className={styles.tuning}>
          <div className={styles.tuningHead}>
            <h2 className={styles.h2}>조절판</h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setTune({ ...TUNING })}
            >
              기본값으로
            </Button>
          </div>
          {TUNE_GROUPS.map((group) => (
            <fieldset key={group.title} className={styles.group}>
              <legend>{group.title}</legend>
              {group.specs.map((spec) => {
                const base = shown(spec, TUNING);
                return (
                  <Slider
                    key={spec.key}
                    label={spec.label}
                    value={shown(spec, tune)}
                    onChange={(value) =>
                      setTune((t) => withShown(t, spec, value))
                    }
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    format={(value) =>
                      `${value} ${spec.unit}${value === base ? "" : ` · 기본 ${base}`}`
                    }
                  />
                );
              })}
              {group.title === "점프" && (
                <p className={styles.derived}>
                  점프 높이 <b>{Math.round(reach.height)}px</b> · 떠 있는 시간{" "}
                  <b>{reach.air.toFixed(2)}초</b> · 2단까지{" "}
                  <b>{Math.round(reach.both)}px</b>
                </p>
              )}
            </fieldset>
          ))}
        </Card>
      </section>

      <section className={styles.block} aria-labelledby="lab-obstacles">
        <h2 id="lab-obstacles" className={styles.h2}>
          장애물 도감
        </h2>
        <p className={styles.note}>
          파란 테두리가 부딪히는 도트예요. &ldquo;한 번&rdquo;은 그 속도로 달릴
          때 한 번 점프로 넘을 수 있는 출발 위치의 폭, &ldquo;2단만&rdquo;은 2단
          점프로만 넘을 수 있는 폭이에요. 머리 위 장애물(참새·덩굴
          아치·파라솔·갈매기)은 그냥 달리면 통과하니, 뛰면 부딪히는 출발 위치의
          폭과 닿지 않고 2단 점프로 넘을 수 있는 폭을 보여 줘요. 조절판 값으로
          바로 다시 계산해요.
        </p>
        <div className={styles.obstacles}>
          {OBSTACLE_KINDS.map((kind) => {
            const art = OBSTACLE_ART[kind];
            const { width, height } = artSize(art);
            return (
              <Card key={kind} className={styles.obstacle}>
                <div className={styles.artBox}>
                  <ArtTile art={art} hits />
                </div>
                <h3>{NAMES[kind]}</h3>
                <p className={styles.meta}>
                  {stagesOf(kind).join(", ")} · {art.rows[0].length}×
                  {art.rows.length}칸 · {width}×{height}px
                  {kind in OVERHEAD && ` · 땅 위 ${OVERHEAD[kind]}px`}
                  {kind === "steam" &&
                    ` · ${STEAM.period}초마다 ${STEAM.on}초 뿜음(그 전 ${STEAM.warn}초 실김) · 표는 늘 뿜는다고 보고 잼`}
                  {SURFACES.includes(kind) &&
                    ` · 부딪히지 않음 · 위에선 ${ICE.boost}배 빨라져 점프가 멀리 감`}
                  {STREAMS.includes(kind) &&
                    ` · 물에 발이 닿으면 부딪힘 · 표의 "한 번"은 한 번에 다 건너기 (징검돌을 디디면 두 번)`}
                  {MOVERS[kind] &&
                    ` · ${MOVERS[kind].wake}px 앞에서 ${MOVERS[kind].speed}px/초로 다가옴`}
                </p>
                {!SURFACES.includes(kind) && (
                  <div
                    data-stale={!clearances.fresh || undefined}
                    className={styles.tableBox}
                  >
                    <ClearanceTable
                      rows={clearances.rows[kind]}
                      overhead={kind in OVERHEAD}
                    />
                  </div>
                )}
                <p className={styles.meta}>
                  나오는 조각: {chunkIds(kind).join(", ")}
                </p>
              </Card>
            );
          })}
          {TREATS.map(({ kind, name, note }) => (
            <Card key={kind} className={styles.obstacle}>
              <div className={styles.artBox}>
                <ArtTile art={TREAT_ART[kind]} hits={false} />
              </div>
              <h3>{name}</h3>
              <p className={styles.meta}>{note(tune)}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className={styles.block} aria-labelledby="lab-poses">
        <h2 id="lab-poses" className={styles.h2}>
          까미 동작
        </h2>
        <div className={styles.poses}>
          {[false, true].flatMap((scarf) =>
            POSES.map(({ pose, name }) => (
              <figure key={`${pose}${scarf}`} className={styles.pose}>
                <div className={styles.artBox}>
                  <ArtTile art={kkamiArt(pose, scarf)} hits={false} scale={1} />
                </div>
                <figcaption>{scarf ? `${name} · 목도리` : name}</figcaption>
              </figure>
            )),
          )}
        </div>
      </section>
    </main>
  );
}

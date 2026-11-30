// 개발자 페이지 목록: /dev 홈과 위쪽 이동 막대가 같이 씀. 새 테스트 페이지를 만들면 여기에 추가.

export type DevPage = {
  href: string;
  title: string;
  /** Short name for the nav bar. */
  short: string;
  summary: string;
  /** Where it belongs, e.g. which walk game. */
  tag?: string;
};

export const DEV_HOME = "/dev";

/** 산책 놀이 테스트: 판정·속도를 조절하며 돌려 봄. */
export const DEV_GAMES: DevPage[] = [
  {
    href: "/dev/run",
    title: "장애물 달리기",
    short: "달리기",
    summary:
      "속도·점프·장애물 간격을 조절하며 달려 보고, 장애물과 까미 그림을 확인해요.",
    tag: "산책 놀이 Lv.2",
  },
  {
    href: "/dev/dance",
    title: "댄스 스텝",
    short: "댄스",
    summary:
      "곡을 돌려 보며 판정 폭·화살표 속도·지연 보정을 조절하고, 까미 동작을 확인해요.",
    tag: "산책 놀이 Lv.3 · 만드는 중",
  },
];

export const DEV_TOOLS: DevPage[] = [
  {
    href: "/dev/components",
    title: "컴포넌트 미리보기",
    short: "컴포넌트",
    summary: "버튼·카드·입력 같은 공통 컴포넌트와 아이콘을 한곳에서 봐요.",
  },
];

/** Address switches that work only in development. */
export const DEV_SWITCHES: { href: string; title: string; summary: string }[] =
  [
    {
      href: "/pet?time=dusk",
      title: "돌봄 시간대 미리보기",
      summary:
        "?time= 뒤에 dawn · day · dusk · night 를 붙이면 그 시간대 방으로 보여요.",
    },
    {
      href: "/pet?stars=20",
      title: "별 조각 받기",
      summary:
        "?stars=20 이면 별 조각 20개를 받아요. 로그인했으면 계정에도 남으니 테스트 계정에서만 써요.",
    },
    {
      href: "/pet?notes=20",
      title: "음표 받기",
      summary:
        "?notes=20 이면 음표 20개를 받아요(?stars=20&notes=20 처럼 같이 써도 돼요). 로그인했으면 계정에도 남으니 테스트 계정에서만 써요.",
    },
  ];

export const DEV_PAGES = [...DEV_GAMES, ...DEV_TOOLS];

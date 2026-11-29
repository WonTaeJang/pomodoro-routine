import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { DEV_GAMES, DEV_SWITCHES, DEV_TOOLS, type DevPage } from "./devPages";
import styles from "./DevHome.module.scss";

export const metadata: Metadata = { title: `개발자 페이지 · ${APP_NAME}` };

function PageCard({ page }: { page: DevPage }) {
  return (
    <li>
      <Link href={page.href} className={styles.card}>
        {page.tag && <span className={styles.tag}>{page.tag}</span>}
        <span className={styles.cardTitle}>{page.title}</span>
        <span className={styles.summary}>{page.summary}</span>
        <code className={styles.path}>{page.href}</code>
      </Link>
    </li>
  );
}

/** 개발자 페이지 홈: 테스트 페이지와 개발용 주소를 모아 둠. 개발 중에만 열려요(layout). */
export default function DevHomePage() {
  return (
    <main className={styles.page}>
      <header>
        <h1 className={styles.title}>개발자 페이지</h1>
        <p className={styles.lead}>
          npm run dev로 켰을 때만 열려요. 배포된 사이트에는 없는 주소예요.
        </p>
      </header>

      <section className={styles.block} aria-labelledby="dev-games">
        <h2 id="dev-games" className={styles.h2}>
          산책 놀이 테스트
        </h2>
        <p className={styles.note}>
          몇 판을 해도 산책 횟수·재료·기록은 그대로예요.
        </p>
        <ul className={styles.grid}>
          {DEV_GAMES.map((page) => (
            <PageCard key={page.href} page={page} />
          ))}
        </ul>
      </section>

      <section className={styles.block} aria-labelledby="dev-tools">
        <h2 id="dev-tools" className={styles.h2}>
          도구
        </h2>
        <ul className={styles.grid}>
          {DEV_TOOLS.map((page) => (
            <PageCard key={page.href} page={page} />
          ))}
        </ul>
      </section>

      <section className={styles.block} aria-labelledby="dev-switches">
        <h2 id="dev-switches" className={styles.h2}>
          주소 뒤에 붙이는 것
        </h2>
        <ul className={styles.switches}>
          {DEV_SWITCHES.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={styles.switch}>
                <code className={styles.path}>{item.href}</code>
                <span className={styles.cardTitle}>{item.title}</span>
                <span className={styles.summary}>{item.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

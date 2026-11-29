"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEV_HOME, DEV_PAGES } from "../devPages";
import styles from "./DevNav.module.scss";

/** 개발자 페이지 위쪽 이동 막대: 홈과 각 테스트 페이지. */
export function DevNav() {
  const pathname = usePathname();
  const links = [{ href: DEV_HOME, short: "개발자 홈" }, ...DEV_PAGES];
  return (
    <nav className={styles.nav} aria-label="개발자 페이지">
      <span className={styles.label}>DEV</span>
      <ul className={styles.list}>
        {links.map(({ href, short }) => (
          <li key={href}>
            <Link
              href={href}
              className={styles.link}
              aria-current={pathname === href ? "page" : undefined}
            >
              {short}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

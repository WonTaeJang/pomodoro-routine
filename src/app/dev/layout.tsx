import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { DevNav } from "./_components/DevNav";

export const metadata: Metadata = { robots: { index: false } };

/**
 * 개발자 페이지(/dev 아래 전부)의 틀. 개발 중(npm run dev)에만 열리고 배포에서는
 * 없는 주소(404)예요. 위쪽 막대로 페이지끼리 오가요.
 */
export default function DevLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <DevNav />
      {children}
    </>
  );
}

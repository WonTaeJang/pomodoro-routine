import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { APP_NAME } from "@/lib/brand";
import { RunLab } from "./RunLab";

export const metadata: Metadata = {
  title: `장애물 달리기 테스트 · ${APP_NAME}`,
  robots: { index: false },
};

/** 장애물 달리기 테스트 (I-077). 개발 중(npm run dev)에만 열리고 계정엔 아무것도 남기지 않습니다. */
export default function RunLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <RunLab />;
}

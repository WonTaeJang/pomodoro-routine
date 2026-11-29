import type { Metadata } from "next";
import { APP_NAME } from "@/lib/brand";
import { DanceLab } from "./DanceLab";

export const metadata: Metadata = {
  title: `댄스 스텝 테스트 · ${APP_NAME}`,
};

/** 댄스 스텝 테스트 (I-078). 개발 중(npm run dev)에만 열리고 계정엔 아무것도 남기지 않습니다. */
export default function DanceLabPage() {
  return <DanceLab />;
}

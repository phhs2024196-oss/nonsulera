import type { Metadata } from "next";
import View from "../View";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "전문 대학 진단",
  description: "모의고사 등급, 실력 검사, 유형 검사를 모두 종합해 수리논술 대학마다 근거를 들어 추천해요.",
};
export default function Page() { return <View pro />; }

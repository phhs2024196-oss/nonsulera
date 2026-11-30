import type { Metadata } from "next";
import View from "./View";
import { schools, diagYear } from "@/lib/diag";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "간단 대학 진단",
  description: `수능 예상 등급만 넣으면 ${diagYear}학년도 수리논술 대학 ${schools.length}곳의 수능최저 충족 가능성과 시험 형식을 한 번에 보여 줘요.`,
};
export default function Page() { return <View pro={false} />; }

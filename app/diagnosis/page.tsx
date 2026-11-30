import type { Metadata } from "next";
import Diag from "./Diag";
import { schools, diagYear } from "@/lib/diag";
import { currentUser, userClient } from "@/lib/supabase/server";
import { fitSchools, profiles, profileNote } from "@/lib/recommend";
import { schoolBooks } from "@/lib/site";
import { sourceItems } from "@/lib/notes";
import { types } from "@/lib/test";
import type { SkillMine } from "@/lib/combo";

const ALIAS: Record<string, string> = { YONSEI: "YSU", HONGIK: "HIU" };

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "내 대학 진단",
  description: `수능 예상 등급과 내신 상황을 넣으면 ${diagYear}학년도 수리논술 대학 ${schools.length}곳의 수능최저 충족 여부, 학생부 반영, 시험 형식을 한 번에 보여 줘요.`,
};

export default async function Page() {
  const user = await currentUser();
  let initial: { diag: Record<string, unknown> | null; saved: string[] } | null = null;
  let type: string | null = null;
  const skill: SkillMine = {};
  if (user) {
    const sb = await userClient();
    const { data } = (await sb?.from("profiles").select("diag, saved_schools, nonsul_type").eq("id", user.id).single()) ?? { data: null };
    initial = { diag: data?.diag ?? null, saved: data?.saved_schools ?? [] };
    type = data?.nonsul_type && types[data.nonsul_type] ? data.nonsul_type : null;
    const { data: at } = (await sb?.from("skill_attempts").select("subj, score").order("created_at", { ascending: false }).limit(60)) ?? { data: null };
    const by: Record<string, number[]> = {};
    for (const a of at ?? []) if ((by[a.subj] ??= []).length < 2) by[a.subj].push(a.score);
    for (const [k, v] of Object.entries(by)) skill[k] = { score: Math.round(v.reduce((x, y) => x + y, 0) / v.length), n: v.length };
  }
  const fit: Record<string, number> = {};
  const why: Record<string, string[]> = {};
  if (type) for (const f of fitSchools(type, null, 99)) { fit[f.code] = f.score; why[f.code] = f.reasons; }
  const extra = Object.fromEntries(schools.map((s) => {
    const c = ALIAS[s.code] ?? s.code;
    return [s.code, { book: schoolBooks.some((b) => b.code === c) ? c.toLowerCase() : null, notes: sourceItems[c] ? c : null }];
  }));
  const typeInfo = type ? { code: type, name: types[type].name } : null;
  return (
    <div className="wrap" style={{ padding: "clamp(36px,6vw,72px) var(--gutter)" }}>
      <h1 style={{ fontSize: "clamp(28px,4vw,40px)" }}>내 대학 진단</h1>
      <p className="muted" style={{ maxWidth: "40em", marginTop: 12 }}>
        {schools.length}개 대학을 세 가지로만 추천해요. 모의고사 등급으로 본 수능최저 충족 가능성, <a href="/skill">실력 검사</a> 점수와 학교 출제 범위·난도의 차이,
        <a href="/test">유형 검사</a> 결과와 학교 시험 방식의 궁합이에요. 경쟁률과 합격자 내신은 참고 정보로만 보여 드려요.
      </p>
      <Diag schools={schools} loggedIn={!!user} initial={initial} profiles={profiles} fit={fit} why={why} skill={skill} type={typeInfo} extra={extra} />
      <p className="faint" style={{ marginTop: 40, maxWidth: "48em" }}>
        기준: 각 대학 {diagYear}학년도 대학입학전형시행계획(일반 모집단위). 시험 시간·문항과 날짜는 2027학년도 모집요강, 경쟁률은 2026학년도 자연계 논술 입시결과예요.
        탐구는 상위 1과목으로 계산해서, '2과목 평균'이나 '수학 포함' 같은 조건이 붙은 대학은 '직접 확인'으로 표시해요.
        참고용 추정이니 지원 전에는 반드시 대학 모집요강을 확인하세요. {profileNote} 합격자 내신은 9등급제 숫자라 5등급제 내신과 바로 비교하면 안 돼요.
      </p>
    </div>
  );
}

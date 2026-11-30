import Diag from "./Diag";
import { schools, diagYear } from "@/lib/diag";
import { currentUser, userClient } from "@/lib/supabase/server";
import { fitSchools, profiles, profileNote } from "@/lib/recommend";
import { schoolBooks } from "@/lib/site";
import { sourceItems } from "@/lib/notes";
import { types } from "@/lib/test";
import type { SkillMine } from "@/lib/combo";
import { SUBJECTS } from "@/lib/skill-shared";
import Link from "next/link";

const ALIAS: Record<string, string> = { YONSEI: "YSU", HONGIK: "HIU" };


export default async function View({ pro }: { pro: boolean }) {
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
  // 대표 2026-11-30: 등급만으로는 열지 않는다. 유형검사 + 실력검사(대수·미적분Ⅰ)를 마쳐야 진단이 열린다
  const steps = [
    { ok: !!user, label: "로그인", href: "/login?next=/diagnosis", why: "검사 결과를 불러오려면 필요해요." },
    { ok: !!type, label: "유형 검사(3분)", href: "/test", why: "학교마다 시험 방식이 나와 맞는지 판단해요." },
    { ok: SUBJECTS.some((x) => skill[x.key]), label: "실력 검사(아무 과목 1개 이상)", href: "/skill", why: "학교 기출 난도와 내 실력을 비교해요. 미적분Ⅰ(수학Ⅱ, 기출의 35%)이나 대수(수학Ⅰ, 27%)부터 보면 판단할 수 있는 학교가 가장 많아요." },
  ];
  const locked = pro && steps.some((x) => !x.ok);
  if (locked) return (
    <div className="wrap" style={{ padding: "clamp(36px,6vw,72px) var(--gutter)", maxWidth: 760 }}>
      <nav className="diag-tabs"><Link href="/diagnosis" className={pro ? "" : "on"}>간단 대학 진단</Link><Link href="/diagnosis/pro" className={pro ? "on" : ""}>전문 대학 진단</Link></nav>
      <h1 style={{ fontSize: "clamp(28px,4vw,40px)" }}>전문 대학 진단</h1>
      <p className="muted" style={{ marginTop: 12 }}>
        대학 추천은 세 가지를 함께 봐야 믿을 수 있어요. 모의고사 등급으로 본 수능최저 충족 가능성, 실력 검사로 본 학교 기출 난도와의 차이, 유형 검사로 본 시험 방식과의 궁합이에요.
        등급만으로 고르면 최저는 맞춰도 시험지에서 막히는 학교를 고르기 쉬워요. 아래 단계를 마치면 진단이 열려요.
      </p>
      <ol className="unlock">
        {steps.map((x) => (
          <li key={x.label} className={x.ok ? "done" : ""}>
            <span>{x.ok ? "완료" : "필요"}</span>
            <div><b>{x.ok ? x.label : <Link href={x.href}>{x.label}</Link>}</b><div className="faint">{x.why}</div></div>
          </li>
        ))}
      </ol>
      <p className="faint">실력 검사를 한 과목만 봐도 열리지만, 그 과목 비중이 작은 학교는 실력 판단을 보류해요. 과목을 더 볼수록 정확해져요.</p>
    </div>
  );
  return (
    <div className="wrap" style={{ padding: "clamp(36px,6vw,72px) var(--gutter)" }}>
      <nav className="diag-tabs"><Link href="/diagnosis" className={pro ? "" : "on"}>간단 대학 진단</Link><Link href="/diagnosis/pro" className={pro ? "on" : ""}>전문 대학 진단</Link></nav>
      <h1 style={{ fontSize: "clamp(28px,4vw,40px)" }}>{pro ? "전문 대학 진단" : "간단 대학 진단"}</h1>
      <p className="muted" style={{ maxWidth: "40em", marginTop: 12 }}>
        {pro ? "모의고사 등급, 실력 검사, 유형 검사 결과를 모두 넣어 학교마다 근거를 들어 판단해요. " : <>등급만 넣어도 바로 볼 수 있는 간단 진단이에요. 근거까지 갖춘 판단은 <Link href="/diagnosis/pro">전문 대학 진단</Link>에서 해요. </>}
        {schools.length}개 대학을 세 가지로만 추천해요. 모의고사 등급으로 본 수능최저 충족 가능성, <a href="/skill">실력 검사</a> 점수와 학교 출제 범위·난도의 차이,
        <a href="/test">유형 검사</a> 결과와 학교 시험 방식의 궁합이에요. 경쟁률과 합격자 내신은 참고 정보로만 보여 드려요.
      </p>
      {pro && (() => { const n = SUBJECTS.filter((x) => skill[x.key]).length; return n < 3 ? <p className="note-box" style={{ marginTop: 16 }}><b>정확도 낮음:</b> 실력 검사를 {n}과목만 봐서 그 과목 비중이 작은 학교는 실력 판단을 보류하거나 오차가 커요. 대수·미적분Ⅰ·미적분Ⅱ까지 보면 대부분 학교를 판단할 수 있어요. <Link href="/skill">실력 검사 더 보기</Link></p> : null; })()}
      <Diag schools={schools} loggedIn={!!user} initial={initial} profiles={profiles} fit={fit} why={why} skill={skill} type={typeInfo} extra={extra} pro={pro} />
      <p className="faint" style={{ marginTop: 40, maxWidth: "48em" }}>
        기준: 각 대학 {diagYear}학년도 대학입학전형시행계획(일반 모집단위). 시험 시간·문항과 날짜는 2027학년도 모집요강, 경쟁률은 2026학년도 자연계 논술 입시결과예요.
        탐구는 상위 1과목으로 계산해서, '2과목 평균'이나 '수학 포함' 같은 조건이 붙은 대학은 '직접 확인'으로 표시해요.
        참고용 추정이니 지원 전에는 반드시 대학 모집요강을 확인하세요. {profileNote} 합격자 내신은 9등급제 숫자라 5등급제 내신과 바로 비교하면 안 돼요.
      </p>
    </div>
  );
}

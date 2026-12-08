import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { userClient } from "@/lib/supabase/server";
import { books, materials, schoolBooks } from "@/lib/site";
import { types } from "@/lib/test";
import { schoolName } from "@/lib/diag";
import { qna } from "@/lib/qna";
import Link from "next/link";
import { shortName, pastItems, bookSources, plannedBooks } from "@/lib/notes";
import { bankStats, bankBuilt } from "@/lib/skill";
import { STAGES } from "@/lib/skill-shared";
import { revalidatePath } from "next/cache";
import { KRW_PER_USD, MODEL, gradingBuilt, gradingReady, itemList } from "@/lib/grading";

async function setGrading(f: FormData) {
  "use server";
  const sb = await userClient();
  await sb?.rpc("admin_grading_set", { p_user: Number(f.get("u")), p_site: Number(f.get("s")), p_enabled: f.get("e") === "on" });
  revalidatePath("/admin");
}

export const metadata: Metadata = { title: "관리자", robots: { index: false } };
export const dynamic = "force-dynamic";

// 규칙: 본 사이트에 기능을 추가하면 그 기능의 통계·목록·설정 구획을 이 페이지에도 함께 추가한다. (README '개발 규칙')

type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const nameOf = (k: string) => {
  const b = books.find((x) => x.key === k);
  if (b) return `${b.title}(${b.kind})`;
  const m = materials.find((x) => x.slug === k);
  if (m) return `${m.title}(${m.kind})`;
  return k === "grading" ? "답안 첨삭" : k;
};
const fixed: Record<string, string> = {
  "/": "첫 화면", "/books": "교재 소개", "/materials": "무료 자료 목록", "/qna": "질문과 답 목록", "/test": "논술 유형 검사",
  "/grading": "답안 첨삭 안내", "/notes": "기출 오답 노트", "/notes/print": "오답 요약(인쇄)", "/notes/report": "약점 리포트", "/qna/ask": "질문하기", "/login": "로그인", "/me": "내 정보", "/privacy": "개인정보 처리방침", "/admin": "관리자", "/diagnosis": "간단 대학 진단", "/diagnosis/pro": "전문 대학 진단", "/skill": "실력 검사",
};
const pageName = (path: string) => {
  const p = (path || "/").split("?")[0].replace(/\/$/, "") || "/";
  if (fixed[p]) return fixed[p];
  let m = p.match(/^\/materials\/([^/]+)$/);
  if (m) return `자료: ${nameOf(m[1])}`;
  m = p.match(/^\/qna\/([^/]+)$/);
  if (m) return `질문: ${qna.find((q) => q.slug === m![1])?.q ?? m[1]}`;
  m = p.match(/^\/test\/result\/([^/]+)$/);
  if (m) return `유형 검사 결과: ${m[1]} ${types[m[1]]?.name ?? ""}`.trim();
  if (p.startsWith("/notes/report/")) return "약점 리포트";
  if (p.startsWith("/skill/")) return "실력 검사 응시";
  m = p.match(/^\/notes\/([^/]+)$/);
  if (m) return `오답 노트: ${shortName(m[1])}`;
  m = p.match(/^\/download\/([^/]+)$/);
  if (m) return `다운로드: ${nameOf(m[1])}`;
  if (p.startsWith("/sns/")) return `SNS 미디어 파일`;
  return p;
};
const n = (v: unknown) => Number(v ?? 0).toLocaleString("ko-KR");
const kst = (s: string) => new Date(s).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const agentName: Record<string, string> = { ai: "AI 수집기", preview: "링크 미리보기", search: "검색 로봇", tool: "자동화 도구" };
const provider: Record<string, string> = { kakao: "카카오", google: "구글", email: "이메일" };

function count<T>(rows: T[], pick: (r: T) => string[] | string | null) {
  const m = new Map<string, number>();
  rows.forEach((r) => {
    const v = pick(r);
    (Array.isArray(v) ? v : v ? [v] : []).forEach((x) => m.set(x, (m.get(x) ?? 0) + 1));
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function Table({ head, rows, bar }: { head: string[]; rows: (string | number)[][]; bar?: number }) {
  const max = bar !== undefined ? Math.max(1, ...rows.map((r) => Number(r[bar]) || 0)) : 0;
  return (
    <div className="tablebox">
      <table className="stat">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={head.length} className="faint">아직 기록이 없어요</td></tr>}
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={typeof c === "number" ? "num" : ""}>
                  {bar === j ? <span className="abar"><i style={{ width: `${Math.max(2, (Number(c) / max) * 80)}px` }} />{n(c)}</span> : typeof c === "number" ? n(c) : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: unknown; sub?: string }) {
  return <div className="kpi"><div className="kl">{label}</div><div className="kv">{n(value)}</div>{sub && <div className="ks">{sub}</div>}</div>;
}

function Box({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return <section className={`abox${wide ? " wide" : ""}`}><h2>{title}</h2>{children}</section>;
}

export default async function Admin() {
  const sb = await userClient();
  if (!sb) notFound();
  const { data: st, error } = await sb.rpc("admin_stats");
  if (error || !st) notFound(); // 관리자 아니면 DB 함수가 거부
  const { data: m2 } = await sb.rpc("admin_members_stats");
  const { data: m3 } = await sb.rpc("admin_notes_stats");
  const ns = (m3 ?? { causes: [] }) as R;
  const { data: m4 } = await sb.rpc("admin_reports_stats");
  const rs = (m4 ?? { top_units: [] }) as R;
  const { data: m5 } = await sb.rpc("admin_skill_stats");
  const sk = (m5 ?? { subjects: [], stages: [], items: [] }) as R;
  const { data: m6 } = await sb.rpc("admin_grading_stats"); // 0012 실행 전이면 null
  const gs = m6 as R | null;
  const bank = bankStats();
  const ms = (m2 ?? { questions: [], notices: [], wrong_top: [], notes_schools: [], notes_by_status: {} }) as R;
  const openQ = (ms.questions as R[]).filter((q) => q.status === "open").length;
  const itemName = (id: string, school: string) => {
    const it = pastItems[school]?.find((x) => x.id === id);
    return it ? `${shortName(school)} ${it.y} ${it.id.split("-").pop()}번 (${it.u})` : id;
  };
  const k = st.kpi as R;
  const P = st.profiles as R[];
  const daily = [...(st.daily as R[])].reverse();
  const dmax = Math.max(1, ...daily.map((d) => d.visitors));

  return (
    <div className="wrap admin" style={{ padding: "40px var(--gutter)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
        <h1 style={{ fontSize: 28 }}>관리자</h1>
        <span className="faint">불러온 시각 {kst(new Date().toISOString())} · 기록 시작 {k.first_event ? kst(k.first_event) : "-"} · 사람만 집계 · 비인간 {n(k.excluded_bot)}건은 아래 따로 · 대표님·Claude 활동은 기록 안 함</span>
      </div>

      <div className="kpis">
        <Kpi label="오늘 방문자" value={k.visitors_today} sub={`7일 ${n(k.visitors_7d)} · 30일 ${n(k.visitors_30d)}`} />
        <Kpi label="누적 방문자" value={k.visitors_all} sub={`페이지뷰 ${n(k.views_all)}`} />
        <Kpi label="자료 다운로드" value={k.downloads_all} sub={`최근 7일 ${n(k.downloads_7d)}`} />
        <Kpi label="회원 (대표님 제외)" value={k.members} sub={`최근 7일 +${n(k.members_7d)} · 소식 동의 ${P.filter((p) => p.marketing_ok).length}`} />
        <Kpi label="유형 검사" value={k.tests_all} />
        <Kpi label="대학 진단" value={k.diagnoses_all} />
        <Kpi label="오답 노트" value={ms.notes_users} sub={`표시 ${n(ms.notes_total)}문항 · 틀림 ${n(ms.notes_by_status?.wrong)}`} />
        <Kpi label="답변 대기 질문" value={openQ} sub={`전체 ${n((ms.questions as R[]).length)}`} />
      </div>

      <Box title="최근 30일 방문 추이" wide>
        <div className="spark" role="img" aria-label="일별 방문자 막대">
          {daily.map((d) => (
            <div key={d.day} className="sp" title={`${d.day} 방문자 ${d.visitors} · 다운로드 ${d.downloads} · 가입 ${d.signups}`}>
              <i style={{ height: `${(d.visitors / dmax) * 100}%` }} />
              {d.downloads > 0 && <b />}
            </div>
          ))}
        </div>
        <p className="faint">막대 = 방문자, 붉은 점 = 다운로드가 있던 날. 막대에 마우스를 올리면 숫자가 보여요.</p>
        <Table head={["날짜", "방문자", "페이지뷰", "다운로드", "가입"]} rows={(st.daily as R[]).slice(0, 14).map((r) => [r.day, r.visitors, r.views, r.downloads, r.signups])} />
      </Box>

      <div className="agrid">
        <Box title="자료 다운로드">
          <Table head={["자료", "총", "사람", "7일"]} rows={(st.downloads as R[]).map((r) => [nameOf(r.target), r.total, r.unique_people, r.last_7d])} />
          <Table head={["다운로드 유입(utm)", "횟수"]} rows={(st.utm as R[]).map((r) => [r.source, r.n])} bar={1} />
        </Box>
        <Box title={`학교편 지피지기 (${schoolBooks.length}곳 공개)`}>
          <Table head={["학교", "공개일", "다운로드", "사람"]} rows={schoolBooks.map((b) => {
            const d = (st.downloads as R[]).find((r) => r.target === `jipijigi-${b.code.toLowerCase()}`);
            return [b.name, b.updated, d?.total ?? 0, d?.unique_people ?? 0];
          }).sort((a, b) => Number(b[2]) - Number(a[2]))} bar={2} />
        </Box>
        <Box title="어디서 왔나 (30일)">
          <Table head={["유입", "방문자"]} rows={(st.referrers as R[]).map((r) => [r.source, r.visitors])} bar={1} />
        </Box>
        <Box title="많이 본 페이지 (30일)">
          <Table head={["페이지", "조회", "방문자"]} rows={(st.pages as R[]).map((r) => [pageName(r.path), r.views, r.visitors])} bar={1} />
        </Box>
        <Box title="논술 유형 검사 분포">
          <Table head={["유형", "검사", "사람"]} rows={(st.types as R[]).map((r) => [`${r.code} ${types[r.code]?.name ?? ""}`, r.results, r.people])} bar={2} />
        </Box>
        <Box title="기다리는 책·서비스">
          <Table head={["항목", "표시한 사람"]} rows={(st.wishes as R[]).map((r) => [nameOf(r.target), r.people])} bar={1} />
        </Box>
        <Box title="비인간 접속 (통계에서 제외, 따로 기록)">
          <Table head={["주체", "행동", "건수", "7일"]} rows={((st.agents ?? []) as R[]).map((r) => [agentName[r.agent_kind] ?? r.agent_kind, r.type, r.n, r.last_7d])} />
          <Table head={["주체", "브라우저 정보", "건수"]} rows={((st.agent_ua ?? []) as R[]).map((r) => [agentName[r.agent_kind] ?? r.agent_kind, r.ua || "(없음)", r.n])} />
        </Box>
        <Box title="질문 · 학교 소식">
          <p><Link className="btn" href="/admin/manage">답변하기 · 소식 올리기</Link></p>
          <Table head={["최근 질문", "상태"]} rows={(ms.questions as R[]).slice(0, 8).map((q) => [`${q.topic} · ${String(q.body).slice(0, 40)}`, q.status === "open" ? "대기" : q.status === "answered" ? "답변" : "닫힘"])} />
          <Table head={["올린 소식", "학교"]} rows={(ms.notices as R[]).slice(0, 5).map((x) => [x.title, schoolName(x.school)])} />
        </Box>
        <Box title="오답 노트: 복습·틀린 이유">
          <Table head={["항목", "값"]} rows={[["최근 7일 노트 쓴 회원", ns.active_7d ?? 0], ["복습 대기 문항", ns.review_pending ?? 0], ["오늘까지 복습할 문항", ns.review_due ?? 0], ["복습 졸업(3회 연속 맞힘)", ns.review_done ?? 0], ["타이머 기록 문항", ns.timed ?? 0], ["약점 리포트(받은 회원)", `${rs.reports ?? 0} (${rs.users ?? 0}명, 열어 본 것 ${rs.seen ?? 0})`], ["교재 노트", `${bookSources.length}권 열림 · ${plannedBooks.length}권 준비 중`]]} />
          <Table head={["리포트 1위 약점 단원", "회원 수"]} rows={(rs.top_units as R[]).map((r) => [r.unit, r.n])} bar={1} />
          <Table head={["틀린 이유", "횟수"]} rows={(ns.causes as R[]).map((r) => [r.cause, r.n])} bar={1} />
        </Box>
        <Box title="오답 노트: 많이 틀린 문항">
          <Table head={["문항", "회원 수"]} rows={(ms.wrong_top as R[]).map((r) => [itemName(r.item_id, r.school), r.n])} bar={1} />
          <Table head={["학교", "쓴 회원", "표시"]} rows={(ms.notes_schools as R[]).map((r) => [shortName(r.school), r.users, r.n])} bar={1} />
        </Box>
        <Box title="실력 검사">
          <Table head={["과목", "문항 은행", "쉬움·보통·어려움·최상", "응시", "평균"]} rows={bank.map((b) => { const a = (sk.subjects as R[]).find((x) => x.subj === b.key); return [b.name, `${b.n} (${b.schools}개교)`, [1, 2, 3, 4].map((t) => b.tiers[t] ?? 0).join("·"), a ? `${a.n} (${a.users}명)` : 0, a?.avg ?? "-"]; })} />
          <Table head={["단계", "응시"]} rows={(sk.stages as R[]).map((r) => [`${r.stage}단 ${STAGES.find((s) => s.stage === r.stage)?.title ?? ""}`, r.n])} bar={1} />
          <Table head={["정답률 낮은 문항(3회 이상)", "응시", "정답률"]} rows={(sk.items as R[]).map((r) => [r.id, r.n, `${r.pct}%`])} />
          <Table head={["전문 대학 진단 잠금 해제", "회원 수"]} rows={[["전체 회원", sk.unlock?.members ?? 0], ["유형 검사 완료", sk.unlock?.typed ?? 0], ["실력 검사 1과목 이상", sk.unlock?.skilled ?? 0], ["진단 열림(둘 다)", sk.unlock?.unlocked ?? 0]]} bar={1} />
          <p className="faint">은행 {bankBuilt} 생성 · 다시 만들기: scripts/skill-bank/README.md</p>
        </Box>
        <Box title="찜 많이 된 대학 (대학 진단)">
          <Table head={["대학", "회원 수"]} rows={(st.saved_schools as R[]).map((r) => [schoolName(r.code), r.n])} bar={1} />
        </Box>
      </div>

      <Box title={`회원 목록 (최근 ${Math.min(50, (st.members_list as R[]).length)}명)`} wide>
        <Table head={["가입", "이름", "경로", "학년", "유형", "찜 대학", "소식 동의"]}
          rows={(st.members_list as R[]).map((m) => [kst(m.created_at), m.nickname ?? "", provider[m.provider] ?? m.provider ?? "", m.grade ?? "", m.nonsul_type ?? "", m.saved, m.marketing_ok ? "예" : ""])} />
      </Box>

      <div className="agrid">
        <Box title="AI 첨삭 (시범)" wide>
          {!gs ? <p className="faint">DB 준비 전(0012_grading.sql 실행 필요). 화면 열림: {gradingReady() ? "예" : "아니요"} · 문항 은행 {itemList().length}문항</p> : (
            <>
              <p className="faint">화면 열림 {gradingReady() ? "예" : "아니요"} · 모델 {MODEL} · 문항 은행 {itemList().length}문항({gradingBuilt}) · 비용은 토큰×정가 추정(환율 {KRW_PER_USD}원 가정)</p>
              <div className="kpis">
                <Kpi label="오늘" value={gs.today} /><Kpi label="7일" value={gs.week} /><Kpi label="누적" value={gs.total} sub={`실패 ${n(gs.failed)} · 회원 ${n(gs.users)}명`} />
                <Kpi label="7일 비용(원)" value={Math.round(Number(gs.cost_week) * KRW_PER_USD)} /><Kpi label="누적 비용(원)" value={Math.round(Number(gs.cost_total) * KRW_PER_USD)} />
              </div>
              <form action={setGrading} style={{ margin: "12px 0", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                1인 하루 <input name="u" type="number" min={0} max={20} defaultValue={gs.settings.per_user_daily} style={{ width: 60 }} />회 ·
                전체 하루 <input name="s" type="number" min={0} max={1000} defaultValue={gs.settings.site_daily} style={{ width: 70 }} />회 ·
                <label><input name="e" type="checkbox" defaultChecked={gs.settings.enabled} /> 켜기</label>
                <button className="btn ghost" type="submit">저장</button>
              </form>
              <Table head={["문항", "횟수"]} rows={(gs.items as R[]).map((x) => [x.item_id, x.n])} bar={1} />
              <h3 style={{ marginTop: 12 }}>신고 {(gs.reports as R[]).length}건</h3>
              <Table head={["시각", "문항", "사유", "AI 점수"]} rows={(gs.reports as R[]).map((x) => [kst(x.created_at), x.item_id, x.report_reason, x.total ?? "-"])} />
            </>
          )}
        </Box>
        <Box title="학년"><Table head={["학년", "명"]} rows={count(P, (p) => p.grade)} bar={1} /></Box>
        <Box title="목표 학교 (직접 입력)"><Table head={["학교", "명"]} rows={count(P, (p) => p.target_schools).slice(0, 20)} bar={1} /></Box>
        <Box title="자신 있는 과목"><Table head={["과목", "명"]} rows={count(P, (p) => p.strengths)} bar={1} /></Box>
        <Box title="먼저 받고 싶은 책"><Table head={["책", "명"]} rows={count(P, (p) => p.wanted_books).map(([x, c]) => [nameOf(x), c])} bar={1} /></Box>
      </div>

      <p className="faint" style={{ marginTop: 24 }}>
        원자료는 Supabase 대시보드의 events 표(행동 기록)와 profiles 표(회원)에서 CSV로 내려받을 수 있어요.
      </p>
    </div>
  );
}

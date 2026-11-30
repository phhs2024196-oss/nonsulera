"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { judge, generalRule, levers, type School, type Scores, type CsatStatus, type Judge } from "@/lib/diag";
import type { Prof } from "@/lib/recommend";
import { recommend, type SkillMine } from "@/lib/combo";
import { SUBJECTS } from "@/lib/skill-shared";

type Pref = "record_weak" | "record_ok";
type Sort = "rec" | "margin" | "fit" | "skill";
type Extra = Record<string, { book: string | null; notes: string | null }>;
type Tier = "safe" | "edge" | "one" | "far" | "check";
const tierName: Record<Tier, string> = { safe: "최저 여유", edge: "딱 맞음", one: "1등급 차이", far: "2등급 이상 부족", check: "직접 확인" };
const tierOrder: Record<Tier, number> = { safe: 0, edge: 1, one: 2, check: 3, far: 4 };
const fields: [keyof Scores, string][] = [["kor", "국어"], ["math", "수학"], ["eng", "영어"], ["tam", "탐구(상위 1과목)"], ["hist", "한국사"]];

function tierOf(j: Judge): Tier {
  if (j.status === "none") return "safe";
  if (j.status === "check" || j.status === "unknown") return "check";
  if (j.status === "ok") return (j.margin ?? 0) >= 1 ? "safe" : "edge";
  return (j.margin ?? -9) >= -1 ? "one" : "far";
}
function badge(j: Judge): string {
  if (j.status === "none") return "최저 없음";
  if (j.status === "check") return "직접 확인";
  if (j.status === "unknown") return "등급 입력 필요";
  if (j.status === "ok") return j.margin ? `충족 · 여유 ${j.margin}` : "충족 · 딱 맞음";
  return `${-(j.margin ?? 0)}등급 부족`;
}

export default function Diag({ schools, loggedIn, initial, profiles, fit, why, skill, type, extra, pro }: {
  schools: School[]; loggedIn: boolean; initial: { diag: Record<string, unknown> | null; saved: string[] } | null;
  profiles: Record<string, Prof>; fit: Record<string, number>; why: Record<string, string[]>; skill: SkillMine; pro: boolean; type: { code: string; name: string } | null; extra: Extra;
}) {
  const d0 = (initial?.diag ?? {}) as Scores & { pref?: Pref };
  const [sc, setSc] = useState<Scores>({ kor: d0.kor, math: d0.math, eng: d0.eng, tam: d0.tam, hist: d0.hist });
  const [pref] = useState<Pref>(d0.pref ?? "record_weak");
  const [sort, setSort] = useState<Sort>("rec");
  const [onlyOk, setOnlyOk] = useState(false);
  const [saved, setSaved] = useState<string[]>(initial?.saved ?? []);
  const [ran, setRan] = useState(!!initial?.diag);
  const [msg, setMsg] = useState("");

  const all = useMemo(() => schools.map((s) => {
    const g = generalRule(s);
    const j: Judge = g?.rule ? judge(g.rule, sc) : { status: "none" as CsatStatus };
    return { s, g, j, tier: tierOf(j), p: profiles[s.code], rec: recommend(j, profiles[s.code], skill, fit[s.code]) };
  }), [schools, sc, profiles, skill, fit]);

  const rows = useMemo(() => all
    .filter((r) => !onlyOk || r.tier === "safe" || r.tier === "edge")
    .sort((a, b) => {
      if (sort === "fit") return (fit[b.s.code] ?? -1) - (fit[a.s.code] ?? -1) || tierOrder[a.tier] - tierOrder[b.tier];
      if (sort === "rec") return (b.rec.score ?? -1) - (a.rec.score ?? -1) || tierOrder[a.tier] - tierOrder[b.tier] || a.s.short.localeCompare(b.s.short, "ko");
      if (sort === "skill") return (b.rec.skill?.gap ?? -999) - (a.rec.skill?.gap ?? -999);
      return tierOrder[a.tier] - tierOrder[b.tier] || (b.j.margin ?? 0) - (a.j.margin ?? 0) || a.s.short.localeCompare(b.s.short, "ko");
    }), [all, onlyOk, sort, fit]);
  const hasSkill = Object.keys(skill).length > 0;
  const top = useMemo(() => all.filter((r) => r.rec.score !== null && r.rec.basis.length > 1).sort((a, b) => (b.rec.score ?? 0) - (a.rec.score ?? 0)).slice(0, 5), [all]);

  const lev = useMemo(() => levers(schools, sc).filter((l) => l.opened.length), [schools, sc]);
  const count = (t: Tier) => all.filter((r) => r.tier === t).length;

  // 찜한 학교끼리 2027 시험일이 겹치는지
  const clash = useMemo(() => {
    const by: Record<string, string[]> = {};
    for (const r of all) if (saved.includes(r.s.code)) for (const d of r.s.dates2027) (by[d] ??= []).push(r.s.short);
    return Object.entries(by).filter(([, v]) => v.length > 1);
  }, [all, saved]);

  const post = (body: object) => fetch("/api/diag", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  async function run(e: React.FormEvent) {
    e.preventDefault();
    setRan(true);
    await post({ action: "run", scores: sc, pref });
    setMsg(loggedIn ? "내 기록에 저장했어요." : "");
    document.getElementById("result")?.scrollIntoView({ behavior: "smooth" });
  }
  async function toggle(code: string) {
    if (!loggedIn) return setMsg("대학 찜은 로그인하면 쓸 수 있어요.");
    const next = saved.includes(code) ? saved.filter((c) => c !== code) : [...saved, code].slice(0, 20);
    setSaved(next);
    await post({ action: next.includes(code) ? "save_school" : "unsave", code, scores: sc, pref, saved: next });
  }
  const set = (k: keyof Scores, v: string) => setSc((s) => ({ ...s, [k]: v ? Number(v) : undefined }));
  const ok = count("safe") + count("edge");

  return (
    <>
      <form className="diag-form" onSubmit={run}>
        <div className="diag-grades">
          {fields.map(([k, t]) => (
            <label key={k} className="f">{t}
              <select value={sc[k] ?? ""} onChange={(e) => set(k, e.target.value)}>
                <option value="">모름</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n}등급</option>)}
              </select>
            </label>
          ))}
        </div>
        <p className="faint" style={{ marginTop: 8 }}>최근 모의고사 등급을 넣되, 수능 날 컨디션을 생각해 한 과목쯤은 한 등급 낮춰 넣어 보는 걸 권해요.</p>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 18 }}>
          <button className="btn" type="submit">진단하기</button>
          {!loggedIn && <span className="faint"><Link href="/login?next=/diagnosis">로그인</Link>하면 결과와 찜한 대학이 저장되고, 유형검사 결과도 진단에 반영돼요.</span>}
          {msg && <span className="faint" role="status">{msg}</span>}
        </div>
      </form>

      {ran && (
        <section id="result" style={{ marginTop: 40 }}>
          <div className="diag-tiers">
            {(["safe", "edge", "one", "far", "check"] as Tier[]).map((t) => (
              <div key={t} className={`dt dt-${t}`}><b>{count(t)}</b><span>{tierName[t]}</span></div>
            ))}
          </div>

          <div className="diag-next">
            <p>
              {ok
                ? `지금 등급이면 ${all.length}곳 중 ${ok}곳은 최저를 넘거나 최저가 없어요. 그중 ${count("edge")}곳은 '딱 맞음'이라 수능 날 한 과목만 흔들려도 답안이 채점되지 않아요.`
                : "지금 입력한 등급으로는 최저를 맞추는 곳이 적어요. 아래 '한 등급 올리면'을 먼저 보세요."}
            </p>
            {lev.length > 0 && (
              <p><b>한 등급 올리면:</b> {lev.slice(0, 2).map((l) => `${l.name} ${l.from}→${l.from - 1}등급이면 ${l.opened.length}곳(${l.opened.slice(0, 4).join(", ")}${l.opened.length > 4 ? " 외" : ""})`).join(" / ")}이 더 열려요. 최저가 걸린 학교를 노린다면 논술보다 이 과목에 먼저 시간을 쓰는 게 효율적이에요.</p>
            )}
            <div className="rec-basis">
              <b>추천에 쓴 근거</b>
              <ul>
                <li>수능최저 충족 가능성: 입력한 모의고사 등급 기준</li>
                <li>{hasSkill ? <>실력 검사: {SUBJECTS.filter((x) => skill[x.key]).map((x) => `${x.name} ${skill[x.key].score}점${skill[x.key].n > 1 ? "(최근 2회 평균)" : ""}`).join(", ")}</> : <>실력 검사: 아직 없음. <Link href="/skill">과목별 실력 검사</Link>를 보면 학교 출제 범위·난도와 비교해 드려요.</>}</li>
                <li>{type ? <>유형 검사: {type.name}({type.code})</> : <>유형 검사: 아직 없음. <Link href="/test">유형 검사</Link>를 하고 로그인하면 반영돼요.</>}</li>
              </ul>
              {(!hasSkill || !type) && <p className="faint">{loggedIn ? "빠진 근거가 있으면 추천은 최저 가능성 위주로 나와 정확도가 떨어져요." : "로그인해야 실력·유형 검사 결과를 불러올 수 있어요. 지금은 최저 가능성만으로 줄을 세워요."}</p>}
            </div>
            {top.length > 0 && (
              <div className="rec-top">
                <b>추천 상위 {top.length}곳</b>
                <ol>{top.map((r) => <li key={r.s.code}><a href={`#u-${r.s.code}`}>{r.s.short}</a> <span className="faint">{r.rec.score}점 · {r.rec.band} · 최저 {r.rec.chance.label}{r.rec.skill?.gap != null ? ` · 실력 ${r.rec.skill.kind} ${r.rec.skill.gap >= 0 ? "+" : ""}${r.rec.skill.gap}` : ""}{r.rec.type !== null ? ` · 유형 ${r.rec.type}` : ""}</span></li>)}</ol>
              </div>
            )}
            {clash.length > 0 && <p><b>시험일 겹침(2027 기준):</b> {clash.map(([d, v]) => `${d.slice(5)} ${v.join("·")}`).join(", ")}. 같은 날이면 오전·오후 시간과 이동 거리를 꼭 확인하세요.</p>}
          </div>

          <div className="diag-sum">
            <label className="faint">정렬
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ marginLeft: 6 }}>
                <option value="rec">추천 순</option>
                <option value="margin">최저 여유 순</option>
                {hasSkill && <option value="skill">실력 여유 순</option>}
                {type && <option value="fit">내 유형과 맞는 순</option>}
              </select>
            </label>
            <label className="check" style={{ marginLeft: "auto" }}><input type="checkbox" checked={onlyOk} onChange={(e) => setOnlyOk(e.target.checked)} />최저 맞는 곳만 보기</label>
          </div>

          <div className="diag-list">
            {rows.map(({ s, g, j, tier, p, rec }) => (
              <article key={s.code} id={`u-${s.code}`} className={`diag-card st-${j.status} tier-${tier}`}>
                <header>
                  <h3>{s.short}</h3>
                  <span className={`tag st-${j.status}`}>{badge(j)}</span>
                  {fit[s.code] !== undefined && <span className="tag fit" title="45개 대학 중 내 유형과 시험 방식이 맞는 정도(100이 가장 잘 맞음)">유형 적합 {fit[s.code]}</span>}
                  <button type="button" className={`star ${saved.includes(s.code) ? "on" : ""}`} onClick={() => toggle(s.code)} aria-pressed={saved.includes(s.code)} aria-label={`${s.short} 찜`}>
                    {saved.includes(s.code) ? "★" : "☆"}
                  </button>
                </header>
                <div className="rec-box">
                  <div className="rec-head"><b>{rec.score ?? "-"}</b><span>{rec.band}</span><span className="faint">근거: {rec.basis.join(" · ") || "없음"}</span></div>
                  {pro && <p className="rec-verdict">{rec.verdict}{rec.weak && <span className="faint"> 가장 약한 근거: {rec.weak}.</span>}</p>}
                  <ul>
                    <li><b>최저 가능성 {rec.chance.label}</b> {rec.chance.why}</li>
                    {rec.skill && (
                      <li><b>실력 {rec.skill.gap == null ? "자료 부족" : `${rec.skill.kind} · ${rec.skill.score}점 / 기준 ${rec.skill.target}점 (${rec.skill.gap >= 0 ? "+" : ""}${rec.skill.gap})`}</b>{" "}
                        출제 비중 {rec.skill.parts.map((x) => `${x.name} ${x.share}%${x.score !== null ? `(내 ${x.score})` : "(미응시)"}`).join(", ")}.
                        {rec.skill.gap == null ? ` 출제 비중의 ${rec.skill.coverage}%만 응시해서 계산하지 않았어요.` : rec.skill.gap >= 10 ? " 이 학교 기출 난도보다 여유가 있어요." : rec.skill.gap >= 0 ? " 이 학교 기출 난도에 맞는 수준이에요." : rec.skill.gap >= -10 ? " 조금 부족해요. 비중 큰 과목부터 올리세요." : " 차이가 커요. 이 학교 기출은 기본기를 다진 뒤에 푸세요."}
                      </li>
                    )}
                    {pro && rec.todo.length > 0 && <li><b>할 일</b> {rec.todo.join(" ")}</li>}
                    {rec.type !== null && <li><b>유형 적합 {rec.type}</b> {why[s.code]?.length ? why[s.code].join(" · ") : "시험 방식과 내 유형이 특별히 맞거나 어긋나는 점이 적어요."}</li>}
                  </ul>
                </div>
                <dl>
                  <dt>수능최저</dt>
                  <dd>{g?.rule || "없음"}{j.calc && <div className="faint">내 계산: {j.calc}</div>}</dd>
                  <dt>학생부</dt><dd>{s.recordPct ? `${s.recordPct}% 반영` : "반영 안 함"} <span className="faint">({s.ratio})</span></dd>
                  {(s.exam.minutes || s.exam.items) && <><dt>시험</dt><dd>{[s.exam.minutes && `${s.exam.minutes}분`, s.exam.items, p?.perItem && `문항당 약 ${p.perItem}분`].filter(Boolean).join(" · ")}</dd></>}
                  {p?.n !== undefined && (
                    <><dt>자주 나온 것</dt><dd>
                      {p.topUnits?.join(", ")}
                      <div className="faint">최근 3개년 {p.n}문항: {[
                        p.shortPct !== undefined && (p.shortPct >= 50 ? `약술·단답 ${p.shortPct}%` : `서술형 ${100 - p.shortPct}%`),
                        p.proof ? `증명 ${p.proof}%` : null,
                        p.cls !== undefined && `경우 나누기 ${p.cls}%`,
                        p.visual != null && `그래프·도형 ${p.visual}%`,
                        p.lvl && `난도 ${p.lvl.toFixed(1)}/5`,
                      ].filter(Boolean).join(" · ")}</div>
                    </dd></>
                  )}
                  {(p?.rate || s.rate2026) && (
                    <><dt>2026 경쟁</dt><dd>
                      {Number(p?.rate ?? s.rate2026).toFixed(1)} : 1{p?.real ? ` → 실질 ${p.real.toFixed(1)} : 1` : ""}
                      {p?.pass ? <span className="faint"> · 최저 충족률 {p.pass}%</span> : null}
                    </dd></>
                  )}
                  {p?.naesin && <><dt>논술 합격자 내신</dt><dd>{p.naesin} <span className="faint" title={p.naesinMetric ?? ""}>(2026 공개 입시결과 · 9등급제 · 학교마다 평균/컷 기준이 달라 참고용)</span></dd></>}
                  {s.dates2027.length > 0 && <><dt>2027 시험일</dt><dd>{s.dates2027.join(", ")}</dd></>}
                </dl>
                {(extra[s.code]?.book || extra[s.code]?.notes) && (
                  <p className="diag-links">
                    {extra[s.code].book && <Link href={`/materials/jipijigi-${extra[s.code].book}`}>지피지기 {s.short}편(학교별 분석서)</Link>}
                    {extra[s.code].notes && <Link href={`/notes/${extra[s.code].notes}`}>{s.short} 기출 오답 노트</Link>}
                  </p>
                )}
                {s.csat.length > 1 && (
                  <details><summary className="faint">다른 모집단위 기준 {s.csat.length - 1}개</summary>
                    <ul>{s.csat.filter((c) => c !== g && c.rule).map((c, i) => <li key={i}><b>{c.who}</b>: {c.rule}</li>)}</ul>
                  </details>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

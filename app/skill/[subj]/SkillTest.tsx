"use client";
import "katex/dist/katex.min.css";
import Link from "next/link";
import { useState } from "react";
import { STAGES, subjName, type DrawnItem, type Graded } from "@/lib/skill-shared";

const TIER = ["", "쉬움", "보통", "어려움", "최상"];
type Result = { score: number; stage: (typeof STAGES)[number]; items: Graded[]; unreadable: string[] };

export default function SkillTest({ subj, token, items }: { subj: string; token: string; items: DrawnItem[] }) {
  const [ans, setAns] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<Result | null>(null);

  async function submit() {
    const empty = items.filter((x) => !(ans[x.id] ?? "").trim()).length;
    if (empty === items.length) { setErr("한 문항 이상 답을 써 주세요."); return; }
    setBusy(true); setErr("");
    const r = await fetch("/api/skill", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, answers: ans }) }).then((x) => x.json()).catch(() => null);
    setBusy(false);
    if (!r?.ok) { setErr(r?.msg ?? "채점하지 못했어요. 잠시 뒤 다시 해 주세요."); return; }
    setRes(r); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const g = (id: string) => res?.items.find((x) => x.id === id);
  return (
    <div>
      {res && (
        <section className="skill-result">
          <div className="faint">{subjName(subj)} · {res.score}점</div>
          <div className="skill-stage"><span>{res.stage.stage}단</span><b>{res.stage.title}</b><i>{res.stage.hanja}</i></div>
          <p>{res.stage.line}</p>
          <p className="faint" style={{ fontSize: 14 }}>
            맞힘 {res.items.filter((x) => x.ok).length} / {res.items.length} · 비움 {res.items.filter((x) => x.skipped).length}
            {res.unreadable.length > 0 && ` · 형식을 못 읽은 답 ${res.unreadable.length}개(틀림 처리)`}
            . 6문항 결과라 오차가 있어요. 다른 문항으로 한 번 더 보면 더 정확해요.
          </p>
          <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a className="btn" href={`/skill/${subj}`}>새 문항으로 다시</a>
            <Link className="btn ghost" href="/skill">다른 과목</Link>
            <Link className="btn ghost" href="/notes">기출 오답 노트</Link>
          </p>
        </section>
      )}
      <ol className="skill-items">
        {items.map((x, i) => {
          const r = g(x.id);
          return (
            <li key={x.id} className={r ? (r.ok ? "ok" : "no") : ""}>
              <div className="skill-meta">
                <b>{i + 1}번</b> <span className="tag">{TIER[x.tier]}</span>
                {r && <span className="faint">{r.school} {r.year}{r.mock ? " 모의" : ""} 기출</span>}
              </div>
              <div className="skill-body" dangerouslySetInnerHTML={{ __html: x.html }} />
              <label className="skill-ans">
                <span>답</span>
                <input value={ans[x.id] ?? ""} disabled={!!res} maxLength={60} inputMode="text" autoComplete="off" placeholder="모르면 비워 두세요"
                  onChange={(e) => setAns({ ...ans, [x.id]: e.target.value })} />
              </label>
              {r && (
                <div className="skill-check">
                  {r.ok ? "맞음" : r.skipped ? "비움" : "틀림"} · 정답 <span dangerouslySetInnerHTML={{ __html: r.answerHtml }} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!res && (
        <p>
          <button className="btn" onClick={submit} disabled={busy}>{busy ? "채점 중…" : "제출하고 채점"}</button>
          {err && <span style={{ color: "var(--seal)", marginLeft: 12 }}>{err}</span>}
        </p>
      )}
      <p className="faint" style={{ fontSize: 13, marginTop: 32 }}>문항은 각 대학이 공개한 기출문제예요. 출제 학교는 채점 뒤에 보여 줘요. 문제 원문을 다른 곳에 옮기지 말아 주세요.</p>
    </div>
  );
}

"use client";
import "katex/dist/katex.min.css";
import { useMemo, useState } from "react";
import { richHtml } from "@/lib/rich";
import { LIMITS, LIMIT_NOTE, type GradeResult, type ItemMeta } from "@/lib/grading-shared";

const STATUS: Record<string, string> = { met: "충족", partial: "일부", missing: "없음", unclear: "애매" };
const CONF: Record<string, string> = { high: "높음", medium: "보통", low: "낮음" };
const REASONS = ["점수가 너무 높아요", "점수가 너무 낮아요", "사진을 잘못 옮겼어요", "근거가 답안과 달라요", "기타"];

async function shrink(f: File): Promise<string> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, LIMITS.longEdge / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
const post = async (body: object) => {
  const r = await fetch("/api/grading", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: "응답을 읽지 못했어요." }));
  if (!r.ok) throw new Error(j.error ?? "오류가 났어요.");
  return j;
};

export default function GradingApp({ items }: { items: ItemMeta[] }) {
  const schools = useMemo(() => [...new Map(items.map((x) => [x.school, x.inst])).entries()], [items]);
  const [school, setSchool] = useState(schools[0]?.[0] ?? "");
  const list = items.filter((x) => x.school === school);
  const [itemId, setItemId] = useState("");
  const item = items.find((x) => x.id === itemId);
  const [problem, setProblem] = useState<{ html: string; cite: string } | null>(null);
  const [kind, setKind] = useState<"photo" | "text">("photo");
  const [photos, setPhotos] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [requestId, setRequestId] = useState<number | null>(null);
  const [unclear, setUnclear] = useState<string[]>([]);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [res, setRes] = useState<GradeResult | null>(null);
  const [reported, setReported] = useState("");

  const pick = async (id: string) => {
    setItemId(id); setProblem(null); setRes(null); setRequestId(null); setText(""); setPhotos([]); setErr("");
    if (!id) return;
    const r = await fetch(`/api/grading?item=${encodeURIComponent(id)}`);
    if (r.ok) setProblem(await r.json());
  };
  const run = async (fn: () => Promise<void>, label: string) => {
    setBusy(label); setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const onFiles = (fl: FileList | null) => run(async () => {
    const fs = [...(fl ?? [])].slice(0, LIMITS.photos);
    setPhotos(await Promise.all(fs.map(shrink)));
  }, "사진 줄이는 중");
  const doTranscribe = () => run(async () => {
    const j = await post({ action: "transcribe", item: itemId, images: photos });
    setRequestId(j.requestId); setText(j.text); setUnclear(j.unclear ?? []);
  }, "사진을 글로 옮기는 중(30초쯤)");
  const doGrade = () => run(async () => {
    const j = await post({ action: "grade", item: itemId, answer: text, requestId });
    setRes(j); setRequestId(null);
  }, "채점하는 중(1분쯤)");
  const report = (reason: string) => run(async () => { await post({ action: "report", requestId: res?.requestId, reason }); setReported(reason); }, "신고 저장 중");

  return (
    <div className="gr">
      <section>
        <h2>1. 문항 고르기</h2>
        <select value={school} onChange={(e) => { setSchool(e.target.value); pick(""); }}>
          {schools.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>{" "}
        <select value={itemId} onChange={(e) => pick(e.target.value)}>
          <option value="">문항 선택</option>
          {list.map((x) => <option key={x.id} value={x.id}>{x.year}학년도 {x.exam} 문제 {x.no} · {x.points}점 · {x.mode === "score" ? "점수+피드백" : "피드백만"}</option>)}
        </select>
        {item && item.mode === "feedback" && <p className="gr-warn">이 문항은 대학 공식 채점 기준이 확인되지 않아 점수 없이 피드백만 드려요.</p>}
        {problem && <details open className="gr-problem"><summary>문제 보기 · 출처 {problem.cite}</summary><div dangerouslySetInnerHTML={{ __html: problem.html }} /></details>}
      </section>

      {item && !res && (
        <section>
          <h2>2. 답안 올리기</h2>
          <div className="gr-tabs">
            <button className={kind === "photo" ? "btn" : "btn ghost"} onClick={() => { setKind("photo"); setRequestId(null); }}>사진</button>{" "}
            <button className={kind === "text" ? "btn" : "btn ghost"} onClick={() => { setKind("text"); setRequestId(null); }}>직접 입력</button>
          </div>
          {kind === "photo" && requestId == null && (
            <>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => onFiles(e.target.files)} />
              <p className="gr-small">답안 쪽만, 밝은 곳에서 위에서 똑바로 찍어 주세요. 최대 {LIMITS.photos}장. 이름·학교 같은 개인정보는 가려 주세요.</p>
              {photos.length > 0 && <div className="gr-thumbs">{photos.map((p, i) => <img key={i} src={p} alt={`답안 ${i + 1}쪽`} />)}</div>}
            </>
          )}
          {(kind === "text" || requestId != null) && (
            <>
              {requestId != null && <p className="gr-warn">AI가 옮긴 글이에요. <b>사진과 다른 곳을 직접 고친 뒤</b> 채점하세요. 이 글 그대로 채점해요.{unclear.length > 0 && <> 읽기 어려웠던 곳: {unclear.join(" / ")}</>}</p>}
              <textarea rows={14} maxLength={LIMITS.textChars} value={text} onChange={(e) => setText(e.target.value)} placeholder="수식은 $x^2+1$처럼 $ 사이에 써도 되고, 그냥 x^2+1로 써도 돼요." />
              <p className="gr-small">{text.length} / {LIMITS.textChars}자</p>
              {text && <details><summary>수식 미리보기</summary><div className="gr-preview" dangerouslySetInnerHTML={{ __html: richHtml(text) }} /></details>}
            </>
          )}
          <label className="gr-agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> 답안이 채점을 위해 Anthropic(미국)의 AI 서비스로 전송되는 것에 동의해요. 사진은 저장하지 않고, 옮긴 글과 결과는 30일 뒤 지워요.</label>
          <div style={{ marginTop: 12 }}>
            {kind === "photo" && requestId == null
              ? <button className="btn" disabled={!agree || !photos.length || !!busy} onClick={doTranscribe}>사진을 글로 옮기기 (1회 차감)</button>
              : <button className="btn" disabled={!agree || text.trim().length < 10 || !!busy} onClick={doGrade}>채점하기{kind === "text" ? " (1회 차감)" : ""}</button>}
          </div>
        </section>
      )}
      {busy && <p className="gr-busy">{busy}…</p>}
      {err && <p className="gr-err">{err}</p>}

      {res && (
        <section className="gr-result">
          <h2>3. 결과</h2>
          {res.mode === "score"
            ? <p className="gr-total">AI 추정 점수 <b>{res.total}</b> / {res.max}점 <span className="gr-small">(공식 채점 기준 적용 · 확신도 {CONF[res.confidence]})</span></p>
            : <p className="gr-total">피드백만 (이 문항은 공식 채점 기준이 확인되지 않았어요) · 확신도 {CONF[res.confidence]}</p>}
          {res.needsHuman && <p className="gr-warn">이 결과는 근거가 약한 곳이 있어 그대로 믿기 어려워요. {res.flags.length > 0 && <>확인 필요: {res.flags.join(", ")}</>}</p>}
          <table className="gr-table"><thead><tr><th>항목</th>{res.mode === "score" && <th>점수</th>}<th>판단</th><th>답안 근거 · 이유</th></tr></thead>
            <tbody>{res.criteria.map((c) => (
              <tr key={c.id}><td>{c.id}</td>{res.mode === "score" && <td>{c.awarded}/{c.max}</td>}<td>{STATUS[c.status] ?? c.status}</td>
                <td>{c.quote && <blockquote dangerouslySetInnerHTML={{ __html: richHtml(c.quote) }} />}<div dangerouslySetInnerHTML={{ __html: richHtml(c.reason) }} />{c.flag && <div className="gr-err">⚠ {c.flag}</div>}</td></tr>
            ))}</tbody></table>
          {res.deductions.length > 0 && <><h3>깎인 곳</h3><ul>{res.deductions.map((d, i) => <li key={i}><b>{d.where}</b>: <span dangerouslySetInnerHTML={{ __html: richHtml(d.why) }} /></li>)}</ul></>}
          {res.hints.length > 0 && <><h3>다시 써 볼 때</h3><ul>{res.hints.map((h, i) => <li key={i} dangerouslySetInnerHTML={{ __html: richHtml(h) }} />)}</ul></>}
          {res.overall && <><h3>총평</h3><div dangerouslySetInnerHTML={{ __html: richHtml(res.overall) }} /></>}
          <p className="gr-small">{LIMIT_NOTE}</p>
          <div className="gr-report">
            {reported ? <p>신고를 받았어요: {reported}. 검토에 쓸게요.</p> : <>결과가 이상한가요? {REASONS.map((r) => <button key={r} className="btn ghost" onClick={() => report(r)}>{r}</button>)}</>}
          </div>
          <button className="btn" onClick={() => { setRes(null); setText(""); setPhotos([]); setReported(""); }}>다른 답안 첨삭</button>
        </section>
      )}
    </div>
  );
}

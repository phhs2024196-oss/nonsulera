import "server-only";
import crypto from "crypto";
import katex from "katex";
import zlib from "zlib";
import enc from "./data/skill-bank.enc";
import { DRAW, SUBJECTS, WEIGHT_TOTAL, stageOf, type DrawnItem, type Graded, type SubjKey } from "./skill-shared";

type Item = { id: string; subj: string; tier: number; school: string; year: number; mock: boolean; stims: string[]; stem: string; q: string; ans: string; num: number; alt: number[] };
// 문항 은행은 답이 들어 있어 공개 저장소에는 암호문으로만 둔다(키는 Vercel 환경변수 SKILL_KEY)
function load(): { built: string; items: Item[] } {
  const key = Buffer.from(process.env.SKILL_KEY ?? "", "hex");
  if (key.length !== 32) return { built: "-", items: [] };
  const raw = Buffer.from(enc, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(raw.subarray(28)), d.final()])).toString());
}
const bank = load();
const items = bank.items.map((x) => ({ ...x, tier: Math.min(x.tier, 4) }));
const byId = new Map(items.map((x) => [x.id, x]));
export const bankBuilt = bank.built;

export function bankStats() {
  const m: Record<string, { n: number; tiers: Record<number, number>; schools: Set<string> }> = {};
  for (const x of items) {
    const s = (m[x.subj] ??= { n: 0, tiers: {}, schools: new Set() });
    s.n++; s.tiers[x.tier] = (s.tiers[x.tier] ?? 0) + 1; s.schools.add(x.school);
  }
  return SUBJECTS.map((s) => ({ key: s.key, name: s.name, n: m[s.name]?.n ?? 0, tiers: m[s.name]?.tiers ?? {}, schools: m[s.name]?.schools.size ?? 0 }));
}

// ---------- 표시: $$..$$ 블록, $..$ 줄 안 수식, 빈 줄은 문단 ----------
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tex = (t: string, display: boolean) => {
  try { return katex.renderToString(t, { throwOnError: false, strict: false, displayMode: display, output: "html" }); } catch { return esc(t); }
};
export function richHtml(src: string) {
  return src.split(/\n\s*\n/).map((para) => {
    const html = para.split(/(\$\$[\s\S]+?\$\$|\$[^$]+\$)/g).map((p) => {
      if (p.startsWith("$$") && p.endsWith("$$") && p.length > 4) return tex(p.slice(2, -2), true);
      if (p.startsWith("$") && p.endsWith("$") && p.length > 2) return tex(p.slice(1, -1), false);
      return esc(p).replace(/\n/g, "<br/>");
    }).join("");
    return `<p>${html}</p>`;
  }).join("");
}
function itemHtml(x: Item) {
  const st = x.stims.length ? `<div class="sk-stims">${x.stims.map(richHtml).join("")}</div>` : "";
  return `${st}${richHtml(x.stem)}<div class="sk-q">${richHtml(x.q)}</div>`;
}

// ---------- 뽑기: 난이도 구성은 DRAW, 한 번에 같은 학교는 최대 1문항(되도록) ----------
function shuffle<T>(a: T[]) { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function draw(subj: SubjKey): DrawnItem[] {
  const name = SUBJECTS.find((s) => s.key === subj)!.name;
  const pool = items.filter((x) => x.subj === name);
  const used = new Set<string>(), schools = new Set<string>(), out: Item[] = [];
  for (const t of DRAW) {
    for (const d of [0, -1, 1, -2, 2]) {
      const cand = shuffle(pool.filter((x) => x.tier === t + d && !used.has(x.id)));
      const pick = cand.find((x) => !schools.has(x.school)) ?? cand[0];
      if (pick) { out.push({ ...pick, tier: t }); used.add(pick.id); schools.add(pick.school); break; }
    }
  }
  return out.map((x) => ({ id: x.id, tier: x.tier, school: x.school, year: x.year, mock: x.mock, html: itemHtml(byId.get(x.id)!) }));
}

// ---------- 서명: 서버가 뽑은 문항인지 확인 ----------
const secret = () => process.env.SKILL_KEY || process.env.INTERNAL_KEY || "dev-only";
export function sign(subj: string, list: { id: string; tier: number }[]) {
  const body = `${subj}|${list.map((x) => `${x.id}~${x.tier}`).join(",")}|${Date.now()}`;
  const mac = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${Buffer.from(body).toString("base64url")}.${mac}`;
}
export function verify(token: string) {
  const [b, mac] = String(token).split(".");
  if (!b || !mac) return null;
  const body = Buffer.from(b, "base64url").toString();
  const want = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  if (want.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(mac))) return null;
  const [subj, list, ts] = body.split("|");
  if (Date.now() - Number(ts) > 1000 * 60 * 60 * 6) return null; // 6시간 안에 제출
  return { subj: subj as SubjKey, list: list.split(",").map((s) => { const [id, t] = s.split("~"); return { id, tier: Number(t) }; }) };
}

// ---------- 답 해석: 3/5, 2sqrt(3), 2√3, pi/2, π, e^2, ln3, 1.25 ----------
function evalInput(raw: string): number | null {
  let s = raw.trim().toLowerCase().replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt");
  if (!s || s.length > 60) return null;
  if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
  let i = 0;
  const peek = () => s[i];
  const num = (): number => {
    const m = /^\d*\.?\d+/.exec(s.slice(i));
    if (!m) throw 0;
    i += m[0].length; return Number(m[0]);
  };
  const FN: Record<string, (x: number) => number> = { sqrt: Math.sqrt, ln: Math.log, log: Math.log, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp };
  const atom = (): number => {
    if (peek() === "(") { i++; const v = expr(); if (peek() !== ")") throw 0; i++; return v; }
    for (const f of Object.keys(FN)) if (s.startsWith(f, i)) { i += f.length; return FN[f](peek() === "(" ? atom() : power()); }
    if (s.startsWith("pi", i)) { i += 2; return Math.PI; }
    if (peek() === "e") { i++; return Math.E; }
    return num();
  };
  const power = (): number => { const b = atom(); if (peek() === "^") { i++; const sign = peek() === "-" ? (i++, -1) : 1; return b ** (sign * power()); } return b; };
  const unary = (): number => (peek() === "-" ? (i++, -unary()) : peek() === "+" ? (i++, unary()) : power());
  const term = (): number => {
    let v = unary();
    for (;;) {
      const c = peek();
      if (c === "*") { i++; v *= unary(); } else if (c === "/") { i++; v /= unary(); }
      else if (c && /[\d(a-z]/.test(c)) v *= power(); // 2pi, 3sqrt(2), 2(1+e)
      else return v;
    }
  };
  const expr = (): number => { let v = term(); for (;;) { const c = peek(); if (c === "+") { i++; v += term(); } else if (c === "-") { i++; v -= term(); } else return v; } };
  try { const v = expr(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
const same = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

export function grade(token: string, answers: Record<string, string>) {
  const v = verify(token);
  if (!v) return null;
  let got = 0;
  const res: Graded[] = v.list.map(({ id, tier }) => {
    const x = byId.get(id)!;
    const raw = (answers[id] ?? "").trim();
    const val = raw ? evalInput(raw) : null;
    const ok = val !== null && [x.num, ...x.alt].some((t) => same(val, t));
    if (ok) got += tier;
    return { id, ok, skipped: !raw, tier, answerHtml: tex(x.ans, false), school: x.school, year: x.year, mock: x.mock };
  });
  const total = v.list.reduce((a, b) => a + b.tier, 0) || WEIGHT_TOTAL;
  const score = Math.round((got / total) * 100);
  return { subj: v.subj, score, stage: stageOf(score), items: res, unreadable: v.list.filter(({ id }) => (answers[id] ?? "").trim() && evalInput(answers[id]) === null).map((x) => x.id) };
}
export { evalInput as _evalInput };

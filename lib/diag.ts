import data from "./data/diag.json";

export type School = {
  code: string; name: string; short: string; quota: string; ratio: string; recordPct: number;
  csat: { who: string; rule: string }[];
  exam: { minutes: string; items: string; type: string };
  dates2027: string[]; rate2026: string; src: string; noCsat?: boolean;
};
export const diagYear = data.year;
export const schools = data.schools as unknown as School[];
export const schoolName = (code: string) => schools.find((s) => s.code === code)?.short ?? code;

/** 수능 예상 등급: 국어·수학·영어·탐구(상위 1과목)·한국사 */
export type Scores = { kor?: number; math?: number; eng?: number; tam?: number; hist?: number };
export type CsatStatus = "none" | "ok" | "short" | "check" | "unknown";

const NONE = /^(없음|미적용|수능최저학력기준 적용하지 않음|적용하지 않음|해당 없음)$/;
type Key = "kor" | "math" | "eng" | "tam" | "hist";
const NAME: Record<Key, string> = { kor: "국어", math: "수학", eng: "영어", tam: "탐구", hist: "한국사" };
const PAT: [Key, RegExp][] = [["kor", /국어|국,/], ["math", /수학|수,/], ["eng", /영어|영,/], ["tam", /탐구|사탐|과탐|통사|통과|통합사회|통합과학/], ["hist", /한국사/]];

export type Judge = {
  status: CsatStatus; need?: string; mine?: number;
  /** 기준까지 여유(+) 또는 부족(-) 등급 수. 합 기준이면 합 기준, 1개 기준이면 최고 등급 기준 */
  margin?: number;
  /** 사람이 읽는 계산 과정 */
  calc?: string;
};

/** 한 모집단위 묶음의 최저 기준을 내 예상 등급과 비교한다. 해석이 애매하면 check(직접 확인)로 둔다. */
export function judge(rule: string, s: Scores): Judge {
  const r = rule.trim();
  if (NONE.test(r) || /^없음|미적용|적용하지 않음|최저.*없음|논술은 없음/.test(r)) return { status: "none" };
  // "(확률과 통계, 미적분, 기하 중 택1)" 같은 선택 과목 안내는 조건이 아니므로 지운다
  const t = r.replace(/\([^)]*택\s*1[^)]*\)/g, "").replace(/\(\s*\d\s*과목\s*\)|\(상위\s*1\s*과목\)/g, "");
  if (/각\s*\d\s*등급|필수|평균|미적분|기하/.test(t)) return { status: "check" };

  // 따로 붙는 조건: 영어 3등급 이내, 한국사 4등급 이내
  const caps: { key: "eng" | "hist"; lim: number }[] = [];
  let main = t;
  for (const m of t.matchAll(/,?\s*\[?(영어|한국사)\s*(\d)\s*등급\s*(?:이내)?\]?/g)) {
    const before = t.slice(0, m.index);
    if (/합|이내/.test(before)) { caps.push({ key: m[1] === "영어" ? "eng" : "hist", lim: Number(m[2]) }); main = main.replace(m[0], ""); }
  }
  // 반드시 포함할 영역: "수학 포함", "(국어, 수학 모두 포함)"
  const incl = main.match(/([가-힣,\s]+?)\s*(?:모두\s*)?포함/);
  const req: Key[] = incl ? PAT.filter(([, re]) => re.test(incl[1])).map(([k]) => k) : [];
  const head = main.split(/중|\d\s*개/)[0];
  let pool: Key[] = PAT.filter(([, re]) => re.test(head)).map(([k]) => k);
  if (!pool.some((k) => k !== "hist")) pool = ["kor", "math", "eng", "tam"];

  const capCheck = () => {
    const bad = caps.filter((c) => s[c.key] !== undefined && s[c.key]! > c.lim);
    const miss = caps.filter((c) => s[c.key] === undefined);
    return { bad, miss, txt: caps.map((c) => `${c.key === "eng" ? "영어" : "한국사"} ${c.lim}등급 이내`).join(", ") };
  };

  const one = main.match(/(\d)\s*개\s*영역\s*(?:이상\s*)?(\d)\s*등급\s*이내/);
  const sum = main.match(/(\d)\s*개\s*(?:영역|과목)?[^0-9]{0,16}?합[^0-9]{0,4}(\d{1,2})\s*(?:등급\s*)?이내/);
  const k = one && one[1] === "1" ? 1 : sum ? Number(sum[1]) : 0;
  const lim = one && one[1] === "1" ? Number(one[2]) : sum ? Number(sum[2]) : 0;
  if (!k) return { status: "check" };
  const need = k === 1 ? `1개 ${lim}등급` : `${req.length ? req.map((x) => NAME[x]).join("·") + " 포함 " : ""}${k}개 합 ${lim}`;

  const have = (x: Key) => typeof s[x] === "number";
  if (req.some((x) => !have(x))) return { status: "unknown", need };
  const rest = pool.filter((x) => !req.includes(x) && have(x)).sort((a, b) => s[a]! - s[b]!);
  const chosen = [...req, ...rest].slice(0, k);
  if (chosen.length < k) return { status: "unknown", need };
  const mine = k === 1 ? s[chosen[0]]! : chosen.reduce((a, x) => a + s[x]!, 0);
  const margin = lim - mine;
  const cc = capCheck();
  const calc = `${chosen.map((x) => `${NAME[x]} ${s[x]}`).join(" + ")}${k > 1 ? ` = ${mine}` : ""} (기준 ${k > 1 ? "합 " : ""}${lim} 이내)${cc.txt ? ` · 추가 조건 ${cc.txt}` : ""}`;
  if (margin < 0 || cc.bad.length) {
    const why = cc.bad.map((c) => `${c.key === "eng" ? "영어" : "한국사"} ${s[c.key]}등급으로 ${c.lim}등급 조건 미달`).join(", ");
    return { status: "short", need, mine, margin: margin >= 0 ? -1 : margin, calc: why ? `${calc} · ${why}` : calc };
  }
  if (cc.miss.length) return { status: "unknown", need, mine, margin, calc };
  return { status: "ok", need, mine, margin, calc };
}

/** 과목 하나를 1등급 올렸을 때 새로 충족하는 학교 수(지렛대 분석) */
export function levers(list: School[], s: Scores) {
  const base = new Set(list.filter((x) => { const g = generalRule(x); return !g || judge(g.rule, s).status === "ok"; }).map((x) => x.code));
  return (["kor", "math", "eng", "tam"] as const)
    .filter((k) => typeof s[k] === "number" && s[k]! > 1)
    .map((k) => {
      const up = { ...s, [k]: s[k]! - 1 };
      const opened = list.filter((x) => { const g = generalRule(x); return g && !base.has(x.code) && judge(g.rule, up).status === "ok"; }).map((x) => x.short);
      return { key: k, name: NAME[k], from: s[k]!, opened };
    })
    .sort((a, b) => b.opened.length - a.opened.length);
}

const MED = /의예|의학|약학|치의|한의|수의|간호/;
/** 일반 모집단위(의약 계열 제외) 기준 */
export function generalRule(s: School) {
  return s.csat.find((c) => !MED.test(c.who) || /제외/.test(c.who)) ?? s.csat[0];
}

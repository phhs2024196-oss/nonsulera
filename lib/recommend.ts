// 유형검사 결과 → 출제 스타일이 잘 맞는 대학. 합격 가능성이 아니라 "시험이 내 방식과 맞는 정도"만 본다.
import prof from "./data/school-profile.json";
import { schools } from "./diag";
import { axes, type Pole } from "./test";

export type Prof = {
  name: string; minutes: number | null; items: number | null; perItem: number | null; recordPct: number;
  rate: number | null; real: number | null; pass: number | null; naesin: number | null; naesinMetric: string | null;
  n?: number; years?: string; units?: Record<string, number>; geom?: number; shortPct?: number; proof?: number;
  cls?: number; visual?: number | null; lvl?: number; topUnits?: string[]; topForms?: string[];
};
export const profiles = prof.schools as unknown as Record<string, Prof>;
export const profileNote = prof.note;

const noCsat = (code: string) => {
  const s = schools.find((x) => x.code === code);
  return !s || s.noCsat || s.csat.every((c) => !c.rule || /없음|미적용|적용하지/.test(c.rule));
};

/** 극마다 학교 값(클수록 잘 맞음). 값이 없으면 null */
function raw(p: Pole, code: string, s: Prof): number | null {
  switch (p) {
    case "V": return s.visual ?? null;
    case "S": return s.cls ?? null;
    case "B": return s.shortPct ?? null;
    case "E": return s.shortPct === undefined ? null : 100 - s.shortPct + (s.proof ?? 0);
    case "Q": return s.perItem === null ? null : -s.perItem;
    case "D": return s.perItem;
    case "A": return 100 - s.recordPct;
    case "H": return noCsat(code) ? 0 : s.real && s.rate ? 100 - (s.real / s.rate) * 100 : 50;
  }
}

/** 이유로 내세울 만큼 값이 뚜렷한가(상대 순위만 높고 절대값이 작은 경우는 이유에서 뺀다) */
function strong(p: Pole, code: string, s: Prof): boolean {
  switch (p) {
    case "V": return (s.visual ?? 0) >= 40;
    case "S": return (s.cls ?? 0) >= 30;
    case "B": return (s.shortPct ?? 0) >= 50;
    case "E": return s.shortPct !== undefined && s.shortPct <= 20;
    case "Q": return s.perItem !== null && s.perItem <= 10;
    case "D": return s.perItem !== null && s.perItem >= 30;
    case "A": return s.recordPct <= 10;
    case "H": return !noCsat(code);
  }
}

function reason(p: Pole, code: string, s: Prof): string {
  switch (p) {
    case "V": return `그래프·도형으로 보면 풀리는 문항 ${s.visual}%`;
    case "S": return `경우 나누기 문항 ${s.cls}%`;
    case "B": return `약술·단답형 ${s.shortPct}%`;
    case "E": return `서술형 ${100 - (s.shortPct ?? 0)}%${s.proof ? `, 증명 ${s.proof}%` : ""}`;
    case "Q": case "D": return `${s.minutes}분에 ${s.items}문항, 문항당 ${s.perItem}분`;
    case "A": return s.recordPct ? `학생부 ${s.recordPct}%만 반영` : "학생부를 보지 않음";
    case "H": return noCsat(code) ? "수능 최저 없음" : s.real && s.rate ? `최저를 맞추면 경쟁률 ${s.rate.toFixed(1)} → ${s.real.toFixed(1)} : 1` : "수능 최저가 있어 응시자 일부가 걸러짐";
  }
}

/** 각 극에서 학교 순위(0~1, 1이 가장 잘 맞음) */
function ranks(p: Pole) {
  const vals = Object.entries(profiles).map(([c, s]) => [c, raw(p, c, s)] as const).filter((x): x is readonly [string, number] => x[1] !== null);
  const sorted = [...vals].sort((a, b) => a[1] - b[1]);
  const r: Record<string, number> = {};
  for (const [c, v] of vals) {
    const lo = sorted.findIndex((x) => x[1] === v), hi = sorted.length - 1 - [...sorted].reverse().findIndex((x) => x[1] === v);
    r[c] = sorted.length > 1 ? (lo + hi) / 2 / (sorted.length - 1) : 0.5;
  }
  return r;
}

export type Fit = { code: string; name: string; score: number; reasons: string[]; axesUsed: number };

/** code: 유형 코드(4글자), pct: 축별 첫 극 비율(없으면 모든 축 같은 무게) */
export function fitSchools(code: string, pct?: number[] | null, top = 6): Fit[] {
  const poles = code.split("") as Pole[];
  const rk = poles.map((p) => ranks(p));
  const w = poles.map((_, i) => (pct ? 0.4 + Math.abs(pct[i] - 50) / 50 : 0.7));
  const out: Fit[] = [];
  for (const [c, s] of Object.entries(profiles)) {
    if (s.n === undefined) continue; // 기출 데이터가 적은 학교는 추천하지 않음
    let sum = 0, ws = 0;
    const parts: { i: number; r: number }[] = [];
    poles.forEach((p, i) => {
      const r = rk[i][c];
      sum += w[i] * (r ?? 0.5); ws += w[i]; // 자료가 없는 축은 중립(0.5)
      if (r !== undefined) parts.push({ i, r });
    });
    if (parts.length < 3) continue;
    const reasons = parts.filter((x) => x.r >= 0.6 && strong(poles[x.i], c, s)).sort((a, b) => w[b.i] * b.r - w[a.i] * a.r).slice(0, 3).map((x) => reason(poles[x.i], c, s));
    out.push({ code: c, name: s.name, score: Math.round((sum / ws) * 100), reasons, axesUsed: parts.length });
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "ko")).slice(0, top);
}

export const axisNames = axes.map((a) => a.name);

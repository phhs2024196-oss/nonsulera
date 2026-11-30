// 대학 추천(대표 2026-11-30): 실력검사 + 유형검사 + 수능최저 충족 가능성, 이 세 가지로만 계산한다.
// 경쟁률·합격자 내신·학생부 비율은 정보로만 보여 주고 순위에는 넣지 않는다.
import type { Judge } from "./diag";
import type { Prof } from "./recommend";
import { subjName } from "./skill-shared";

/** 진단을 여는 데 필요한 실력검사 과목(기출 비중 1·2위: 수학Ⅱ 35%, 수학Ⅰ 27%) */
export const REQUIRED = ["algebra", "calc1"] as const;

export type SkillMine = Record<string, { score: number; n: number }>; // 과목키 → 최근 2회 평균

/** 최저 충족 가능성. 통계 확률이 아니라 등급 여유를 단계로 나눈 추정치(모의→수능 등급 변동 자료가 쌓이면 보정) */
export function csatChance(j: Judge): { w: number | null; label: string; why: string } {
  if (j.status === "none") return { w: 1, label: "최저 없음", why: "수능최저가 없어 답안이 무조건 채점돼요." };
  if (j.status === "unknown") return { w: null, label: "등급 입력 필요", why: "이 학교 최저에 쓰이는 과목 등급이 비어 있어요." };
  if (j.status === "check") return { w: null, label: "직접 확인", why: "평균·필수 과목 조건이 있어 자동 계산을 하지 않았어요." };
  const m = j.margin ?? 0;
  if (m >= 2) return { w: 0.95, label: "매우 높음", why: `기준보다 ${m}등급 여유. 한 과목이 두 등급 떨어져도 버텨요.` };
  if (m === 1) return { w: 0.8, label: "높음", why: "기준보다 1등급 여유. 한 과목이 한 등급 떨어져도 버텨요." };
  if (m === 0) return { w: 0.5, label: "반반", why: "기준에 딱 맞아요. 수능 날 한 과목만 한 등급 떨어져도 미충족이에요." };
  if (m === -1) return { w: 0.2, label: "낮음", why: "1등급 부족. 남은 기간 한 과목을 한 등급 올려야 해요." };
  return { w: 0.05, label: "매우 낮음", why: `${-m}등급 부족. 논술보다 수능 공부가 먼저예요.` };
}

const UNIT_KEY: Record<string, string> = { "수학Ⅰ": "algebra", "수학Ⅱ": "calc1", "미적분": "calc2", "확률과통계": "prob", "기하": "geom" };

/** 학교 출제 비중으로 내 실력검사 점수를 가중 평균하고, 학교 난도에서 나온 기준점과 비교 */
export function skillFit(p: Prof | undefined, mine: SkillMine) {
  if (!p?.units || p.lvl === undefined) return null;
  const tot = Object.values(p.units).reduce((a, b) => a + b, 0) || 1;
  const parts = Object.entries(p.units).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    .map(([u, v]) => ({ key: UNIT_KEY[u], name: subjName(UNIT_KEY[u]), share: Math.round((100 * v) / tot), score: mine[UNIT_KEY[u]]?.score ?? null }));
  const known = parts.filter((x) => x.score !== null);
  const coverage = known.reduce((a, b) => a + b.share, 0);
  // 기출 DB 난도 평균(3.1~5.3)을 기준점 40~85점으로 옮김. 초기값이며 응시 자료가 쌓이면 실제 합격 수준에 맞춰 고친다
  const target = Math.round(Math.min(85, Math.max(40, 40 + ((p.lvl - 3.1) / 2.15) * 45)));
  if (coverage < 50) return { parts, coverage, target, score: null, gap: null, match: null, kind: null };
  const score = Math.round(known.reduce((a, b) => a + b.share * (b.score as number), 0) / coverage);
  const gap = score - target;
    // 기준점을 조금 넘는(+0~15) 학교가 가장 잘 맞는 곳. 너무 넉넉하면 상위 학교를 놓칠 수 있어 조금 낮춘다
  const match = gap < 0 ? Math.max(0, 70 + 3 * gap) : gap <= 15 ? 70 + 2 * gap : Math.max(75, 100 - (gap - 15));
  const kind = gap >= 15 ? "안정" : gap >= -5 ? "적정" : gap >= -15 ? "상향" : "무리";
  return { parts, coverage, target, score, gap, match, kind };
}

export type Rec = { verdict: string; weak: string | null; todo: string[]; score: number | null; band: string; basis: string[]; chance: ReturnType<typeof csatChance>; skill: ReturnType<typeof skillFit>; type: number | null };

export function recommend(j: Judge, p: Prof | undefined, mine: SkillMine, typeFit: number | undefined): Rec {
  const chance = csatChance(j);
  const skill = skillFit(p, mine);
  const type = typeFit ?? null;
  const w: [number, number][] = [];
  const basis: string[] = [];
  if (skill?.match != null) { w.push([0.6, skill.match]); basis.push("실력"); }
  if (type !== null) { w.push([0.4, type]); basis.push("유형"); }
  const fitPart = w.length ? w.reduce((a, [k, v]) => a + k * v, 0) / w.reduce((a, [k]) => a + k, 0) : 50; // 근거가 없으면 중립
  // 가장 약한 근거와 할 일
  const parts: [string, number][] = [];
  if (chance.w !== null) parts.push(["최저", chance.w * 100]);
  if (skill?.match != null) parts.push(["실력", skill.match]);
  if (type !== null) parts.push(["유형", type]);
  const low = parts.sort((a, b) => a[1] - b[1])[0];
  const weak = low && low[1] < 60 ? low[0] : null;
  const todo: string[] = [];
  if (chance.w === null) todo.push(chance.label === "직접 확인" ? "모집요강의 최저 조건을 직접 확인하세요." : "이 학교 최저에 쓰이는 과목 등급을 입력하세요.");
  else if (chance.w <= 0.5 && chance.w < 1) todo.push(j.calc ? `최저: ${j.calc}. 한 과목을 한 등급 올리는 게 가장 큰 변수예요.` : "최저 여유를 1등급 이상 만드는 게 먼저예요.");
  if (skill) {
    const miss = skill.parts.filter((x) => x.score === null && x.share >= 15);
    if (miss.length) todo.push(`${miss.map((x) => `${x.name}(${x.share}%)`).join(", ")} 실력 검사를 보면 판단이 정확해져요.`);
    const lowSub = skill.parts.filter((x) => x.score !== null && x.share >= 20).sort((a, b) => (a.score as number) - (b.score as number))[0];
    if (lowSub && skill.gap != null && skill.gap < 0) todo.push(`비중 ${lowSub.share}%인 ${lowSub.name}(${lowSub.score}점)부터 올리세요.`);
  }
  if (chance.w === null) return { verdict: "최저를 계산하지 못해 순위에서 뺐어요.", weak, todo, score: null, band: chance.label, basis, chance, skill, type };
  basis.unshift("최저");
  const score = Math.round(chance.w * fitPart);
  const band = !w.length ? "근거 부족" : score >= 70 ? "적극 추천" : score >= 55 ? "추천" : score >= 40 ? "고려" : score >= 25 ? "도전" : "비추천";
  const sk = skill?.gap != null ? `실력은 이 학교 기출 기준보다 ${skill.gap >= 0 ? `${skill.gap}점 높아` : `${-skill.gap}점 낮아`} ${skill.kind}` : "실력은 응시 과목이 부족해 판단 보류";
  const ty = type === null ? "" : type >= 65 ? ", 시험 방식도 내 유형과 잘 맞아요" : type >= 45 ? ", 시험 방식은 내 유형과 무난해요" : ", 다만 시험 방식이 내 유형과 덜 맞아요";
  const verdict = `${band}. ${chance.w === 1 ? "수능최저가 없고" : `최저 충족 가능성은 ${chance.label}`}, ${sk}${ty}.`;
  return { verdict, weak, todo, score, band, basis, chance, skill, type };
}

// 실력검사: 화면과 서버가 같이 쓰는 정의(답은 여기 없음)

export const SUBJECTS = [
  { key: "common", name: "공통수학", old: "수학(상·하)", note: "고1 과정. 논술 기초 체력" },
  { key: "algebra", name: "대수", old: "수학Ⅰ", note: "지수·로그, 삼각함수, 수열" },
  { key: "calc1", name: "미적분Ⅰ", old: "수학Ⅱ", note: "극한·연속, 미분, 적분" },
  { key: "prob", name: "확률과 통계", old: "확률과 통계", note: "경우의 수, 확률, 통계" },
  { key: "calc2", name: "미적분Ⅱ", old: "미적분", note: "수열의 극한, 여러 가지 미분·적분법" },
  { key: "geom", name: "기하", old: "기하", note: "이차곡선, 벡터, 공간도형" },
] as const;
export type SubjKey = (typeof SUBJECTS)[number]["key"];
export const subjName = (k: string) => SUBJECTS.find((s) => s.key === k)?.name ?? k;

/** 한 번 응시할 때 뽑는 난이도 구성(1 쉬움 ~ 4 어려움). 점수 무게도 난이도와 같다 */
export const DRAW = [1, 2, 2, 3, 3, 4];
export const WEIGHT_TOTAL = DRAW.reduce((a, b) => a + b, 0);

/** 1단(최상)~9단. 점수 경계는 초기 기준이며 응시 자료가 쌓이면 다시 맞춘다 */
export const STAGES = [
  { stage: 1, min: 90, title: "천상천하 유아독존", hanja: "天上天下 唯我獨尊", line: "이 과목에서는 더 올라갈 곳이 거의 없어요. 남은 건 실수를 없애는 일뿐이에요." },
  { stage: 2, min: 80, title: "출신입화", hanja: "出神入化", line: "신의 경지에 들어섰어요. 가장 어려운 소문항만 몇 개 더 잡으면 돼요." },
  { stage: 3, min: 70, title: "군계일학", hanja: "群鷄一鶴", line: "무리 중에서 눈에 띄는 실력이에요. 상위권 대학 기출을 실전처럼 풀 때예요." },
  { stage: 4, min: 60, title: "승승장구", hanja: "乘勝長驅", line: "막힘없이 나아가는 중이에요. 중간 난도 문항을 시간 안에 끝내는 연습이 다음 걸음이에요." },
  { stage: 5, min: 50, title: "일취월장", hanja: "日就月將", line: "날마다 늘고 있어요. 자주 나오는 유형을 확실히 내 것으로 만들면 한 단계 올라가요." },
  { stage: 6, min: 40, title: "형설지공", hanja: "螢雪之功", line: "쌓은 노력이 보이기 시작해요. 쉬운 문항부터 하나도 놓치지 않는 게 지금 목표예요." },
  { stage: 7, min: 30, title: "와신상담", hanja: "臥薪嘗膽", line: "이를 악물고 올라갈 때예요. 교과서 개념을 문제에 바로 꺼내 쓰는 연습부터 해요." },
  { stage: 8, min: 15, title: "등고자비", hanja: "登高自卑", line: "높이 오르려면 낮은 곳부터예요. 기본 문항을 반복하면 점수가 가장 빨리 올라요." },
  { stage: 9, min: 0, title: "초지일관", hanja: "初志一貫", line: "시작한 것 자체가 첫 단계예요. 첫 마음 그대로 한 단원씩 가면 돼요." },
];
export const stageOf = (score: number) => STAGES.find((s) => score >= s.min)!;

export type DrawnItem = { id: string; tier: number; school: string; year: number; mock: boolean; html: string };
export type Graded = { id: string; ok: boolean; skipped: boolean; tier: number; answerHtml: string; school: string; year: number; mock: boolean };

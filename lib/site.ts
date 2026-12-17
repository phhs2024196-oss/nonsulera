import schoolBookData from "./data/school-books.json";
import answerSheetData from "./data/answer-sheets.json";
import answerSheetMissing from "./data/answer-sheets-missing.json";
export const site = {
  name: "논술의 시대",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  tagline: "수학적 사고력으로 풀고, 그 풀이를 논리적인 말로 바꾼다.",
  description:
    "수리논술만 다루는 논술의 시대. 대학이 공개한 자료와 숫자로 논술을 설명하고, 무료 총론 「지피지기」를 배포합니다.",
  instagram: "https://www.instagram.com/nonsulera",
  youtube: "https://www.youtube.com/channel/UC29K8QGvD7m5WKuFDuH51Cw",
  // 검색 콘솔 소유 확인 코드(meta 태그의 content 값). 비워 두면 태그를 내지 않는다
  verify: { google: "", naver: "562f5753cd37ebe48566ff6aa47adba196ff5ea7" },
};

export type Material = {
  slug: string;
  title: string;
  kind: string; // 이름 옆 괄호에 붙는 종류
  summary: string;
  file?: string; // public/ 기준 경로. 없으면 준비 중
  pages?: number;
  updated?: string;
  points?: string[];
  membersOnly?: boolean; // 로그인한 회원만 받기
};

/** 학교편 지피지기: scripts/add-school-book.sh가 lib/data/school-books.json에 추가한다 */
export const schoolBooks = schoolBookData as { code: string; name: string; file: string; updated: string; pages?: number; summary?: string }[];

/** 대학이 공개한 실제 답안지 양식: /mnt/project-files/answer-sheets/build.py가 만든다 */
export type AnswerSheet = { id: string; code: string; school: string; year: number; kind: string; session: string; pages: number; doc: string; url: string; note: string; file: string };
export const answerSheets = answerSheetData as AnswerSheet[];
export const answerSheetsMissing = answerSheetMissing as { school: string; why: string; checked: string }[];
export const answerSheetName = (a: AnswerSheet) => `${a.school} ${a.year} ${a.kind} ${a.session}`;

export const materials: Material[] = [
  {
    slug: "jipijigi",
    title: "지피지기",
    kind: "수리논술 총론",
    summary:
      "논술이 나에게 맞는 문인지, 대학은 무엇을 보는지, 어떻게 시작하는지. 대학이 공개한 숫자와 문장으로 답합니다.",
    file: "/files/jipijigi.pdf",
    updated: "2026-11-30",
    points: [
      "같은 대학, 전형별 합격자 내신 비교 (2026학년도 23개교)",
      "43개 대학 선행학습 영향평가 보고서에서 뽑은 '대학이 보려는 능력'",
      "수능과 논술의 차이 세 가지",
      "논술이 맞는 사람, 신중해야 할 사람, 1분 자가진단",
      "2028 개편, 주요 10개 대학, 유형별 학교 고르기",
    ],
  },
  {
    slug: "jipijigi-schools",
    title: "지피지기 학교편",
    kind: "학교별 논술 가이드북 46권",
    membersOnly: true,
    summary: "학교마다 출제 성향, 시험 형식, 2028 변화를 한 권씩 정리합니다.",
  },
  {
    slug: "munil-jisip",
    title: "문일지십",
    kind: "무료 진단고사",
    summary: "실제 문제를 풀어 보고 지금 내 위치를 확인합니다.",
  },
  {
    slug: "answer-sheets",
    title: "실제 답안지 모음",
    kind: `대학 공개 답안지 양식 ${new Set(answerSheets.map((a) => a.school)).size}개교`,
    summary: "대학이 공개한 실제 논술 답안지 양식을 학교·학년도·회차별로 모았어요. 실제 크기로 인쇄해 실전처럼 연습하세요.",
  },
  ...answerSheets.map((a): Material => ({
    slug: `as-${a.id}`,
    title: answerSheetName(a),
    kind: "실제 답안지",
    file: a.file,
    pages: a.pages,
    summary: `출처: ${a.school} ${a.doc}`,
  })),
  ...schoolBooks.map((b): Material => ({
    slug: `jipijigi-${b.code.toLowerCase()}`,
    title: `지피지기 ${b.name}`,
    kind: "학교편",
    membersOnly: true,
    file: b.file,
    pages: b.pages,
    updated: b.updated,
    summary: b.summary ?? `${b.name} 수리논술의 시험 형식, 자주 나오는 단원, 채점 기준, 대표 기출, 준비 플랜을 한 권에 담았어요.`,
  })),
];

export const books = [
  { key: "ongo", title: "온고지신", kind: "개념서" },
  { key: "hwangol", title: "환골탈태", kind: "논술 사고법·체질 개선" },
  { key: "ilpil", title: "일필휘지", kind: "답안 작성법" },
  { key: "yuyu", title: "유유상종", kind: "유형별 N제" },
  { key: "jeolcha", title: "절차탁마", kind: "양치기 N제" },
  { key: "gisaeng", title: "기생기사", kind: "기출 해설" },
  { key: "baekjeon", title: "백전불태", kind: "실전 모의논술" },
  { key: "sokjeon", title: "속전속결", kind: "2주 완성" },
];

export const grades = ["고1", "고2", "고3", "N수", "학부모", "교사·강사"];
export const strengths = ["미적분", "확률과 통계", "기하", "대수", "아직 모르겠음"];

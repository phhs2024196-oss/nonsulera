// AI 첨삭: 브라우저·서버 공용 타입과 제한값
export const LIMITS = { photos: 4, photoBytes: 5 * 1024 * 1024, textChars: 4000, longEdge: 1568 };
export type GradeMode = "score" | "feedback";
export type ItemMeta = { id: string; school: string; inst: string; year: number; exam: string; no: number | string; mode: GradeMode; points: number; nsub: number };
export type CritOut = { id: string; type: string; max: number; awarded: number | null; status: string; quote: string; quoteFound: boolean; reason: string; flag?: string };
export type GradeResult = {
  requestId: number | null; itemId: string; mode: GradeMode; model: string;
  total: number | null; max: number | null; criteria: CritOut[];
  deductions: { where: string; why: string }[]; hints: string[]; overall: string;
  finalAnswer: { student: string; matches: boolean | null };
  confidence: "high" | "medium" | "low"; needsHuman: boolean; flags: string[]; costKrw: number;
};
export const LIMIT_NOTE = "AI가 대학이 공개한 채점 기준을 적용해 추정한 결과예요. 실제 대학 채점과 다를 수 있고, 점수나 합격을 보장하지 않아요.";

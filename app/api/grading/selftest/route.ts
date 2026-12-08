import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { MODEL, costUsd, getItem, grade, gradingReady } from "@/lib/grading";

export const maxDuration = 120;

/** 미리보기 전용 자가 테스트(운영에서는 항상 404). 헤더 x-grading-test = env GRADING_TEST_TOKEN 일 때만.
 *  DB에 기록하지 않고 횟수도 차감하지 않는다. body: {item, sub?, answer} → 채점 결과 / {item, rubric:true} → 문항·채점기준 */
export async function POST(req: NextRequest) {
  const tok = process.env.GRADING_TEST_TOKEN ?? "";
  const got = req.headers.get("x-grading-test") ?? "";
  const ok = process.env.VERCEL_ENV !== "production" && tok.length >= 32 && got.length === tok.length && timingSafeEqual(Buffer.from(got), Buffer.from(tok));
  if (!ok) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!gradingReady()) return NextResponse.json({ error: "not ready" }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const x = getItem(String(b.item ?? ""));
  if (!x) return NextResponse.json({ error: "no item" }, { status: 404 });
  if (b.rubric) return NextResponse.json({ item: x });
  const label = x.subparts.length > 1 && b.sub ? `[${b.sub}번 답안만 제출함. 다른 소문항은 풀지 않음]\n` : "";
  const t0 = Date.now();
  try {
    const { result, usage } = await grade(x, label + String(b.answer ?? ""));
    return NextResponse.json({ model: MODEL, result, usage, usd: costUsd(MODEL, usage.in, usage.out), ms: Date.now() - t0 });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300), ms: Date.now() - t0 }, { status: 502 });
  }
}

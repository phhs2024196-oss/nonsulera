import { NextResponse, type NextRequest } from "next/server";
import { userClient, currentUser } from "@/lib/supabase/server";
import { KRW_PER_USD, MODEL, costUsd, getItem, grade, gradingReady, transcribe } from "@/lib/grading";
import { LIMITS } from "@/lib/grading-shared";
import { richHtml } from "@/lib/rich";

export const maxDuration = 120;
const QUOTA_MSG: Record<string, string> = { "user limit": "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 써 주세요.", "site limit": "오늘 전체 사용량이 다 찼어요. 내일 다시 써 주세요.", disabled: "지금은 AI 첨삭을 잠시 멈췄어요." };
const fail = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

/** AI 첨삭. action: transcribe(사진→글, 횟수 1회 차감) · grade(채점) · report(신고) */
export async function POST(req: NextRequest) {
  if (!gradingReady()) return fail("준비 중이에요.", 503);
  const user = await currentUser();
  if (!user) return fail("로그인이 필요해요.", 401);
  const sb = await userClient();
  if (!sb) return fail("준비 중이에요.", 503);
  const b = await req.json().catch(() => ({}));
  const action = String(b.action ?? "");

  if (action === "report") {
    const { error } = await sb.rpc("grading_report", { p_id: Number(b.requestId), p_reason: String(b.reason ?? "").slice(0, 500) });
    return error ? fail("신고를 저장하지 못했어요.", 500) : NextResponse.json({ ok: true });
  }

  const item = getItem(String(b.item ?? ""));
  if (!item) return fail("문항을 찾을 수 없어요.");

  const take = async (kind: "photo" | "text") => {
    const { data, error } = await sb.rpc("grading_take_quota", { p_item: item.id, p_mode: item.mode, p_kind: kind });
    if (error) { const k = Object.keys(QUOTA_MSG).find((m) => error.message.includes(m)); return { err: k ? QUOTA_MSG[k] : "요청을 시작하지 못했어요." }; }
    return { id: Number(data) };
  };
  const finishFailed = (id: number, u?: { in: number; out: number }) =>
    sb.rpc("grading_finish", { p_id: id, p_status: "failed", p_model: MODEL, p_in: u?.in ?? 0, p_out: u?.out ?? 0, p_cost: u ? costUsd(MODEL, u.in, u.out) : 0, p_answer: null, p_result: null });

  if (action === "transcribe") {
    const imgs = Array.isArray(b.images) ? b.images : [];
    if (!imgs.length || imgs.length > LIMITS.photos) return fail(`사진은 1~${LIMITS.photos}장이에요.`);
    const parsed: { mediaType: string; data: string }[] = [];
    for (const s of imgs) {
      const m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(s));
      if (!m || (m[3].length * 3) / 4 > LIMITS.photoBytes) return fail("사진 형식이나 크기가 맞지 않아요(JPG·PNG, 5MB 이하).");
      parsed.push({ mediaType: m[1], data: m[3] });
    }
    const q = await take("photo");
    if ("err" in q) return fail(q.err!, 429);
    try {
      const t = await transcribe(parsed);
      await sb.rpc("grading_add_usage", { p_id: q.id, p_in: t.usage.in, p_out: t.usage.out, p_cost: costUsd(MODEL, t.usage.in, t.usage.out) });
      if (!t.isAnswer) { await finishFailed(q.id); return fail("답안 사진으로 보이지 않아요. 답안 쪽만 찍어 주세요(횟수는 차감하지 않았어요)."); }
      return NextResponse.json({ requestId: q.id, text: t.text.slice(0, LIMITS.textChars), unclear: t.unclear });
    } catch (e) {
      await finishFailed(q.id, (e as { usage?: { in: number; out: number } }).usage);
      return fail("사진을 읽지 못했어요. 잠시 뒤 다시 해 주세요(횟수는 차감하지 않았어요).", 502);
    }
  }

  if (action === "grade") {
    const answer = String(b.answer ?? "").trim();
    if (answer.length < 10) return fail("답안이 너무 짧아요.");
    if (answer.length > LIMITS.textChars) return fail(`답안은 ${LIMITS.textChars}자 이하로 줄여 주세요.`);
    let id = Number(b.requestId) || 0;
    if (id) {
      const { data } = await sb.from("grading_requests").select("id,status,item_id").eq("id", id).maybeSingle();
      if (!data || data.status !== "pending" || data.item_id !== item.id) return fail("이미 끝난 요청이에요. 처음부터 다시 해 주세요.");
    } else {
      const q = await take("text");
      if ("err" in q) return fail(q.err!, 429);
      id = q.id!;
    }
    try {
      const { result, usage } = await grade(item, answer);
      const usd = costUsd(MODEL, usage.in, usage.out);
      await sb.rpc("grading_finish", { p_id: id, p_status: "done", p_model: MODEL, p_in: usage.in, p_out: usage.out, p_cost: usd, p_answer: answer, p_result: result });
      const { data: row } = await sb.from("grading_requests").select("cost_usd").eq("id", id).maybeSingle();
      return NextResponse.json({ ...result, requestId: id, costKrw: Math.round(Number(row?.cost_usd ?? usd) * KRW_PER_USD) });
    } catch (e) {
      await finishFailed(id, (e as { usage?: { in: number; out: number } }).usage);
      return fail("채점하지 못했어요. 잠시 뒤 다시 해 주세요(횟수는 차감하지 않았어요).", 502);
    }
  }
  return fail("알 수 없는 요청이에요.");
}

/** 문항 보기(로그인 회원만): 제시문·발문 HTML */
export async function GET(req: NextRequest) {
  if (!gradingReady()) return fail("준비 중이에요.", 503);
  if (!(await currentUser())) return fail("로그인이 필요해요.", 401);
  const x = getItem(req.nextUrl.searchParams.get("item") ?? "");
  if (!x) return fail("문항을 찾을 수 없어요.", 404);
  const html = [...x.stimuli.map((s) => `<div class="gr-stim"><b>(${s.label})</b>${richHtml(s.body)}</div>`), richHtml(x.stem),
    ...(x.subparts.length > 1 ? x.subparts.map((s) => `<div class="gr-sub"><b>${s.id}</b> (${s.points}점)${richHtml(s.stem)}</div>`) : [])].join("");
  return NextResponse.json({ html, cite: x.cite });
}

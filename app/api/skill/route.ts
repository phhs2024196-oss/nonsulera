import { NextResponse, type NextRequest } from "next/server";
import { grade } from "@/lib/skill";
import { userClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const ans: Record<string, string> = {};
  for (const [k, v] of Object.entries(body?.answers ?? {})) if (typeof v === "string") ans[k] = v.slice(0, 80);
  const r = grade(String(body?.token ?? ""), ans);
  if (!r) return NextResponse.json({ ok: false, msg: "시험지가 만료됐어요. 새로 시작해 주세요." }, { status: 400 });
  const sb = await userClient();
  const { data: u } = sb ? await sb.auth.getUser() : { data: { user: null } };
  if (!u?.user) return NextResponse.json({ ok: false, msg: "로그인이 필요해요." }, { status: 401 });
  await sb!.rpc("save_skill", { p_subj: r.subj, p_score: r.score, p_stage: r.stage.stage, p_items: r.items.map((x) => ({ id: x.id, ok: x.ok, t: x.tier, s: x.skipped })) });
  return NextResponse.json({ ok: true, ...r });
}

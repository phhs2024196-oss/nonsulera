import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { SUBJECTS, type SubjKey } from "@/lib/skill-shared";
import { draw, sign } from "@/lib/skill";
import { currentUser } from "@/lib/supabase/server";
import SkillTest from "./SkillTest";

export const metadata: Metadata = { title: "실력 검사", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SkillSubj({ params }: { params: Promise<{ subj: string }> }) {
  const { subj } = await params;
  const s = SUBJECTS.find((x) => x.key === subj);
  if (!s) notFound();
  const user = await currentUser();
  if (!user) redirect(`/login?next=/skill/${subj}`);
  const items = draw(subj as SubjKey);
  if (!items.length) return <div className="wrap article"><h1>{s.name} 실력 검사</h1><p className="muted">문항을 불러오지 못했어요. 잠시 뒤 다시 와 주세요.</p></div>;
  const token = sign(subj, items);
  return (
    <div className="wrap article" style={{ maxWidth: 820 }}>
      <div className="kicker sans" style={{ color: "var(--seal)", fontSize: 15, marginBottom: 10 }}>실력 검사 · {s.name}</div>
      <h1>{s.name} 실력 검사</h1>
      <p className="muted" style={{ fontSize: 15 }}>
        {items.length}문항. 쉬운 것부터 어려운 순서예요. 답은 숫자나 식으로 써요(예: <code>3/5</code>, <code>2sqrt(3)</code>, <code>pi/4</code>, <code>e^2</code>, <code>ln3</code>).
        모르면 비워 두세요. 찍은 답은 실력 판단을 흐려요.
      </p>
      <SkillTest subj={subj} token={token} items={items} />
    </div>
  );
}

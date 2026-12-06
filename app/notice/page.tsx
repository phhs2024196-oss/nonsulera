import type { Metadata } from "next";
import { anonClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "공지", description: "논술의 시대 공지사항." };
export const revalidate = 60;

type N = { id: number; title: string; body: string; created_at: string; updated_at: string };
const day = (s: string) => new Date(s).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" });

export default async function Notice() {
  const sb = anonClient();
  const list = ((await sb?.from("site_notices").select("*").order("created_at", { ascending: false }).limit(50))?.data ?? []) as N[];
  return (
    <div className="wrap article" style={{ maxWidth: 820 }}>
      <h1>공지</h1>
      {list.length === 0 && <p className="muted">아직 공지가 없어요.</p>}
      {list.map((n) => (
        <article key={n.id} style={{ marginTop: 28 }}>
          <h2 style={{ marginBottom: 4 }}>{n.title}</h2>
          <p className="faint" style={{ marginTop: 0 }}>{day(n.created_at)}</p>
          <p style={{ whiteSpace: "pre-line" }}>{n.body}</p>
        </article>
      ))}
    </div>
  );
}

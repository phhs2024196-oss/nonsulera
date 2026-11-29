import Link from "next/link";
import type { Metadata } from "next";
import { SUBJECTS, STAGES, DRAW } from "@/lib/skill-shared";
import { bankStats } from "@/lib/skill";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "수리논술 실력 검사", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SkillHome() {
  const user = await currentUser();
  const st = bankStats();
  const total = st.reduce((a, b) => a + b.n, 0);
  return (
    <div className="wrap article" style={{ maxWidth: 760 }}>
      <div className="kicker sans" style={{ color: "var(--seal)", fontSize: 15, marginBottom: 10 }}>회원 전용 · 과목별 6문항 · 약 30~40분</div>
      <h1>수리논술 실력 검사</h1>
      <p className="muted">
        여러 대학 실제 기출 {total.toLocaleString()}문항에서 매번 새로 6문항을 뽑아요. 쉬운 문항 1개, 보통 2개, 어려운 문항 2개, 최상 1개로
        난이도를 섞고, 한 시험지에 같은 학교가 겹치지 않게 했어요. 답은 숫자나 식으로 쓰고, 채점은 서버가 해요.
      </p>
      {!user && <p className="note-box">실력 검사는 회원만 볼 수 있어요. <Link href="/login?next=/skill">로그인</Link>하면 결과가 저장되고, 대학 진단에 함께 쓰여요.</p>}
      <div className="skill-subjects">
        {st.map((s) => {
          const meta = SUBJECTS.find((x) => x.key === s.key)!;
          const thin = s.n < 80;
          return (
            <Link key={s.key} href={user ? `/skill/${s.key}` : `/login?next=/skill/${s.key}`} className="skill-subj">
              <b>{s.name}</b>
              <span className="faint">{meta.old !== s.name ? `옛 ${meta.old} · ` : ""}{meta.note}</span>
              <span className="faint">기출 {s.n}문항 · {s.schools}개 대학{thin ? " · 문항이 적어 결과 오차가 커요" : ""}</span>
            </Link>
          );
        })}
      </div>
      <h2 style={{ fontSize: 18, margin: "48px 0 12px" }}>점수와 단계</h2>
      <p className="muted" style={{ fontSize: 15 }}>
        맞힌 문항의 난이도 점수를 더해 100점으로 바꿔요(쉬움 1 · 보통 2 · 어려움 3 · 최상 4, 만점 {DRAW.reduce((a, b) => a + b, 0)}).
        점수에 따라 아홉 단계로 나눠요.
      </p>
      <table className="stat" style={{ width: "100%" }}>
        <thead><tr><th>단계</th><th>칭호</th><th>점수</th></tr></thead>
        <tbody>{STAGES.map((s, i) => <tr key={s.stage}><td>{s.stage}단</td><td><b>{s.title}</b> <span className="faint">{s.hanja}</span></td><td>{s.min}~{i === 0 ? 100 : STAGES[i - 1].min - 1}</td></tr>)}</tbody>
      </table>
      <h2 style={{ fontSize: 18, margin: "48px 0 12px" }}>먼저 알아 둘 것</h2>
      <ul className="muted" style={{ fontSize: 15, lineHeight: 1.8 }}>
        <li>6문항으로 정확한 등급을 말할 수는 없어요. 단계는 "지금 이 과목에서 어느 난도까지 풀리는가"를 보여 주는 표시예요.</li>
        <li>단계 경계는 처음 기준이에요. 응시 기록이 쌓이면 실제 정답률에 맞춰 다시 조정해요.</li>
        <li>그림을 봐야 하는 문항, 앞 소문항 답이 필요한 문항, 답이 서술인 문항은 뺐어요. 그래서 실제 논술보다 계산형 비중이 높아요.</li>
        <li>문항 난이도는 기출 DB의 분류 기준이에요. 어려운 문항이 적은 과목(특히 기하)은 결과가 덜 정확해요.</li>
      </ul>
    </div>
  );
}

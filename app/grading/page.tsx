import Link from "next/link";
import type { Metadata } from "next";
import WishButton from "@/components/WishButton";
import { currentUser } from "@/lib/supabase/server";
import { gradingReady, itemList } from "@/lib/grading";
import { LIMIT_NOTE } from "@/lib/grading-shared";
import GradingApp from "./GradingApp";

export const metadata: Metadata = { title: "답안 첨삭", description: "수리논술 답안을 올리면 대학 채점 기준에 맞춰 첨삭해 주는 서비스(준비 중)." };
export const dynamic = "force-dynamic";

export default async function Grading() {
  if (!gradingReady()) {
    return (
      <div className="wrap article">
        <h1>답안 첨삭</h1>
        <p className="answer">쓴 답안을 사진으로 올리면, 대학이 공개한 채점 기준에 맞춰 어느 단계에서 점수가 났고 어디서 깎였는지 알려 드리는 서비스를 준비하고 있어요.</p>
        <p>사람 채점과 결과가 충분히 일치한다고 확인되기 전까지는 공개하지 않아요. 열리면 가장 먼저 알려 드릴게요.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
          <WishButton target="grading" label="열리면 써 볼래요" />
          <Link className="btn ghost" href="/login?next=/me">회원으로 알림 받기</Link>
        </div>
      </div>
    );
  }
  const user = await currentUser();
  return (
    <div className="wrap article">
      <h1>AI 답안 첨삭 <small style={{ fontSize: 14, color: "#a3271c" }}>시범</small></h1>
      <p className="answer">기출 문항을 고르고 답안을 올리면, 대학이 공개한 채점 기준의 항목마다 어디서 점수를 받았고 어디서 깎였는지 근거와 함께 보여 드려요.</p>
      <ul className="gr-limits">
        <li>{LIMIT_NOTE}</li>
        <li>점수는 <b>대학 공식 채점 기준이 있는 문항</b>에만 보여 드려요. 나머지는 피드백만 드려요.</li>
        <li>사진은 먼저 글로 옮긴 뒤 직접 확인·수정하고 채점해요. 옮기기가 틀리면 채점도 틀려요.</li>
        <li>무료 체험: 하루 2회, 사진 4장 또는 글 4,000자까지.</li>
      </ul>
      {user ? <GradingApp items={itemList()} /> : <p><Link className="btn" href="/login?next=/grading">로그인하고 써 보기</Link></p>}
    </div>
  );
}

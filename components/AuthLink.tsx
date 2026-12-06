"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

// 로그인 상태 링크. 관리자(profiles.is_admin, 본인 행만 읽기 허용)에게만 "관리자" 탭을 더 보여 준다.
// 탭은 길 안내일 뿐이고, 관리자 페이지 자체는 DB 함수가 관리자 아니면 거부한다.
export default function AuthLink() {
  const [inUser, setIn] = useState(false);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    const sb = browserClient();
    if (!sb) return;
    const check = async (uid?: string) => {
      setIn(Boolean(uid));
      if (!uid) return setAdmin(false);
      const { data } = await sb.from("profiles").select("is_admin").eq("id", uid).maybeSingle();
      setAdmin(Boolean(data?.is_admin));
    };
    sb.auth.getSession().then(({ data }) => check(data.session?.user.id));
    const { data } = sb.auth.onAuthStateChange((_e, s) => check(s?.user.id));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <>
      {admin && <Link href="/admin">관리자</Link>}
      <Link href={inUser ? "/me" : "/login"}>{inUser ? "내 정보" : "로그인"}</Link>
    </>
  );
}

import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth, pool } from "@/lib/auth";
import { getRoomByCreator } from "@/lib/heap/repo";

// 방을 만든 구독자(public)가 본인 계정을 크리에이터로 바꾼다 (마이페이지의 "크리에이터로 전환").
// 방 만들기와 크리에이터 전환은 따로다: 방은 역할과 상관없이 만들고, 전환은 방이 있을 때만 여기서 한다.
// admin으로는 바꿀 수 없고, 이미 다른 역할이면 아무것도 바꾸지 않는다.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  const { role } = (await request.json().catch(() => ({}))) as { role?: string };
  if (role !== "creator") {
    return NextResponse.json({ error: "허용되지 않은 역할입니다." }, { status: 400 });
  }

  if (!(await getRoomByCreator(session.user.id))) {
    return NextResponse.json({ error: "내 방을 먼저 만들어 주세요." }, { status: 409 });
  }

  await pool.query(
    `update "user" set role = 'creator'
     where id = $1 and coalesce(role, 'public') = 'public'`,
    [session.user.id],
  );
  return NextResponse.json({ ok: true });
}

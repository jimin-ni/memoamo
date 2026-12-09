import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signInHomeHref } from "@/lib/next-path";
import { getViewer } from "@/lib/session";
import { canModerateOwnRoom } from "@/lib/moderation/repo";
import { ReviewBoard } from "@/components/moderation/review-board";
import { T } from "@/components/t";

// 방 주인의 AI 스크리닝 검토 화면. 자기 방에서 나온 기록과 자기가 건 차단만 보인다 (문서 11장).
export default function CreatorModerationPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-10">
      <Suspense fallback={<p className="text-sm text-ash"><T ko="불러오는 중..." en="Loading…" /></p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const viewer = await getViewer();
  if (!viewer) redirect(signInHomeHref("/creator/moderation"));
  // 크리에이터와 방을 만든 구독자(public). 관리자는 /admin/moderation 을 쓴다.
  if (viewer.role === "admin" || !(await canModerateOwnRoom(viewer))) redirect("/");
  return (
    <div className="flex flex-col gap-4">
      {viewer.role === "creator" && (
        <Link href="/creator" className="text-sm text-ink underline">
          ‹ <T ko="크리에이터 페이지" en="Creator page" />
        </Link>
      )}
      <h1 className="text-xl font-medium text-ink"><T ko="메시지 검토" en="Review messages" /></h1>
      <ReviewBoard viewer={viewer} />
    </div>
  );
}

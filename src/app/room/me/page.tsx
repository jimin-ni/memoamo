import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signInHomeHref } from "@/lib/next-path";
import { getViewer } from "@/lib/session";
import { getRoomByCreator } from "@/lib/heap/repo";
import { suggestSlug } from "@/lib/heap/slug";
import { HEAP_TEMPLATES } from "@/lib/heap/templates";
import { ClaimRoom } from "@/components/heap-funnel/claim-room";

// /room/me: 내 미니홈으로 가는 문. 세션을 읽으므로 Suspense 안에서 처리한다 (cacheComponents).
// 로그인 전: 홈 방의 로그인 팝업으로. 로그인하면 /room/me 로 돌아온다.
// 방이 있으면: 그 방으로. 방이 없으면: 방 만들기 화면. 방은 역할(public, creator)과 상관없이 만든다. 크리에이터 전환은 마이페이지에서 따로 한다.
async function MyRoomContent() {
  const viewer = await getViewer();
  if (!viewer) redirect(signInHomeHref("/room/me"));

  const room = await getRoomByCreator(viewer.id);
  if (room) redirect(`/room/${room.slug}`);

  return (
    <ClaimRoom
      nickname={viewer.name}
      suggestedSlug={suggestSlug(viewer.name)}
      templates={HEAP_TEMPLATES.map(({ id, label, blurb, labelEn, blurbEn, image }) => ({ id, label, blurb, labelEn, blurbEn, image }))}
    />
  );
}

export default function MyRoomPage() {
  return (
    <Suspense fallback={<div className="flex-1 bg-[#2f2c24]" />}>
      <MyRoomContent />
    </Suspense>
  );
}

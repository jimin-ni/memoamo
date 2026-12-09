import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/session";
import { getRoomBySlug } from "@/lib/heap/repo";
import { loadRoomView } from "@/lib/heap/room-view";
import { VisitRoom } from "@/components/onboarding-c/visit-room";
import { LoadingScreen } from "@/components/onboarding-c/loading-screen";
import { pretendard } from "@/app/fonts/onboarding";

type RoomPageProps = {
  params: Promise<{ roomId: string }>;
};

// 
async function RoomContent({ params }: RoomPageProps) {
  const { roomId } = await params;
  const viewer = await getViewer();
  const view = await loadRoomView(roomId, viewer, { withOwner: true });
  if (!view) {
    notFound();
  }

  // key: 다른 방으로 옮기면 꾸미기 패널과 둘러보기(내비게이션 바)의 상태도 새로 시작
  return (
    <div className={`${pretendard.variable}`}>
      <VisitRoom
        key={roomId}
        roomId={roomId}
        owner={view.owner}
        data={view.data}
        viewerName={viewer?.name ?? null}
        signedIn={viewer !== null}
        canEdit={view.canEdit}
      />
    </div>
  );
}

// 링크 미리보기: 방 이름과 소개. 사진: opengraph-image.tsx 
// 미리보기 사진 주소(절대 주소); 사이트 주소(BETTER_AUTH_URL, 인증과 같은 출처) 기준
export async function generateMetadata({ params }: RoomPageProps): Promise<Metadata> {
  const { roomId } = await params;
  const room = await getRoomBySlug(roomId);
  if (!room) return { title: "미니홈을 찾을 수 없어요" };
  const title = `${room.name} · 미니홈`;
  const description = room.blurb || `${room.creatorName}의 방. 지난 영상이 사진 더미로 쌓여 있어요.`;
  return {
    metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
    title,
    description,
    openGraph: { title, description, type: "website", url: `/room/${encodeURIComponent(room.slug)}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function RoomPage({ params }: RoomPageProps) {
  return (
    // 대기 화면 -> 방이 뜰 때까지는 VisitRoom 이 같은 화면을 이어 덮음
    <Suspense fallback={<LoadingScreen />}>
      <RoomContent params={params} />
    </Suspense>
  );
}

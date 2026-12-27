import { notFound } from "next/navigation";
import { getViewer } from "@/lib/session";
import { loadRoomView } from "@/lib/heap/room-view";
import { ConceptC } from "./concept-c";
import { ONBOARDING_ROOM_ID } from "./story";

// 첫 화면(/)과 홈(/home)이 띄우는 실제 러브쑤 방. /room/lovesoo 와 같은 값을 읽는다.
// 방 주인이 로그인해 있으면 /room/lovesoo 처럼 꾸미기와 쪽지 답장을 연다 (canEdit 는 방 주인에게만 켜진다, room-view.ts).
// 세션과 DB 읽기는 요청 시점 값이라 Suspense 안에서 읽는다 (cacheComponents).
// screen: "home" 은 온보딩이 끝난 방.
export async function OnboardingRoom({ screen }: { screen?: "home" }) {
  const viewer = await getViewer();
  const view = await loadRoomView(ONBOARDING_ROOM_ID, viewer, { withOwner: true });
  if (!view) {
    notFound();
  }
  return (
    <ConceptC
      data={view.data}
      viewerName={viewer?.name ?? null}
      signedIn={viewer !== null}
      canEdit={view.canEdit}
      owner={view.owner}
      startInRoom={screen === "home"}
    />
  );
}

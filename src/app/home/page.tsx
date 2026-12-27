import { Suspense } from "react";
import { OnboardingRoom } from "@/components/onboarding-c/onboarding-room";
import { LoadingScreen } from "@/components/onboarding-c/loading-screen";
import { pretendard } from "@/app/fonts/onboarding";

// 홈: 온보딩이 끝난 상태의 러브쑤 방 (첫 화면에서 Esc 로 건너뛴 것과 같다). 로그인이 필요한 화면에서 로그인 팝업을 띄우려고 여기로 보낸다 (next-path.ts).
// 세션과 DB 읽기는 요청 시점 값이라 Suspense 안에서 읽는다 (cacheComponents).
export default function HomeRoomPage() {
  return (
    <div className={`${pretendard.variable}`}>
      <Suspense fallback={<LoadingScreen />}>
        <OnboardingRoom screen="home" />
      </Suspense>
    </div>
  );
}

import "./loading-screen.css";
import { T } from "@/components/t";
import { LogoStream } from "@/components/brand/logo-stream";

// 대기 화면. 화면 가운데 흐린 로고 속을 물이 획을 따라 차올랐다 빠진다 (물줄기 로고).
// 서버에서 그릴 수 있게 상태 없이 CSS 애니메이션만 쓴다: 페이지의 Suspense 대기 화면과,
// 방(힙 엔진)이 뜨기 전까지 컨셉 C 위에 덮는 화면에 함께 쓴다.
// leaving: 준비가 끝나 사라지는 중 (투명해진 뒤 누를 수 없다)
export function LoadingScreen({ leaving = false }: { leaving?: boolean }) {
  return (
    <div className={leaving ? "ol-root leaving" : "ol-root"} role="status" aria-live="polite" aria-busy={!leaving}>
      <LogoStream className="ol-logo" />
      <span className="ol-sr">
        <T ko="불러오는 중" en="Loading" />
      </span>
    </div>
  );
}

// GA로 보내는 이벤트. 루트 레이아웃의 GTM이 dataLayer를 읽어 GA4로 넘긴다.
// GTM은 맞춤 이벤트 트리거 하나(이벤트 이름 정규식)와 GA4 이벤트 태그 하나로 아래 이벤트를 모두 보낸다. 이벤트나 매개변수를 추가하면 GTM 트리거 정규식, 데이터 영역 변수, 태그 매개변수도 함께 고친다.
// 이메일, 이름, 메시지 내용 같은 개인정보는 보내지 않는다(Google 정책). 아래 타입에 없는 값은 넣지 않는다.
type UserRole = "admin" | "creator" | "public";

type AnalyticsEvent =
  | { event: "sign_up"; method: "email"; user_role: UserRole }
  | { event: "login"; method: "email"; user_role: UserRole | "unknown" }
  | { event: "chat_message_send"; chat_type: "bubble_room" | "creator_talk" }
  | { event: "onboarding_step"; step: OnboardingStep }
  | { event: "login_popup_open"; trigger: "menu" | "chat" | "guestbook" | "note" | "other" }
  | { event: "sign_up_fail"; reason: string }
  | { event: "login_fail"; reason: string };

// 온보딩에서 어디까지 왔는지. 스크롤 글 3단계, "Ready to Start?", 방 안으로 들어감, Esc로 건너뜀.
export type OnboardingStep = "memories" | "comfort" | "together" | "ready" | "enter" | "skip";

// 실패 이유로 보낼 값. 서버 오류 code(예: USER_ALREADY_EXISTS)만 소문자로 보내고 오류 문구는 보내지 않는다.
export function failReason(code: string | undefined) {
  return code ? code.toLowerCase() : "unknown";
}

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export function trackEvent(payload: AnalyticsEvent) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}

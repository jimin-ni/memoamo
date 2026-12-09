// 로그인 뒤에 돌아갈 주소(?next=)를 고른다.
// 이 사이트 안의 경로만 받는다. "//다른곳"이나 "/\다른곳"처럼 다른 사이트로 새는 주소는 버린다 (열린 리다이렉트 막기).
export function safeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}

// 로그인이 필요한 화면에 로그인 없이 들어온 사람을 보낼 주소: 홈 방에서 로그인 팝업을 띄우고, 로그인하면 next 로 간다 (room-tour.tsx)
export function signInHomeHref(next: string): string {
  return `/home?next=${encodeURIComponent(next)}`;
}

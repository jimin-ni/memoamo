// 화면의 오류 경계가 사용자에게 오류 화면을 보일 때 부른다. /api/qa/errors 가 app_errors 에 쓴다.
// 쏘고 잊는다: 실패해도 화면에는 아무 영향이 없다.
export function reportVisibleError(error: unknown): void {
  try {
    const e = error instanceof Error ? error : null;
    const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
    const body = JSON.stringify({
      name: e?.name ?? typeof error,
      message: e?.message ?? String(error),
      stack: e?.stack ?? null,
      digest,
      path: window.location.pathname,
    });
    const sent = navigator.sendBeacon?.("/api/qa/errors", new Blob([body], { type: "application/json" }));
    if (!sent) void fetch("/api/qa/errors", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } });
  } catch {
    // 기록 실패는 무시한다
  }
}

import type { Instrumentation } from "next";

// 서버가 잡은 오류를 app_errors 에 쓴다 (오류 에이전트, workflows/error-agent).
// 서버 컴포넌트 오류는 화면의 오류 경계에 digest 만 넘어가므로, 원래 메시지와 스택은 여기서만 남길 수 있다.
// DB 모듈은 Node 런타임에서만 불러온다 (proxy 는 edge 에서도 돈다).
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const e = err instanceof Error ? err : new Error(String(err));
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : null;
  // notFound(), redirect() 같은 Next 의 흐름 제어 신호는 오류가 아니다
  if (digest && /^(NEXT_NOT_FOUND|NEXT_REDIRECT|NEXT_HTTP_ERROR_FALLBACK|DYNAMIC_SERVER_USAGE)/.test(digest)) return;
  // Drizzle 은 DB 오류를 "Failed query: <SQL>" 로 감싸고 진짜 원인(relation ... does not exist 등)은 cause 에 둔다.
  // 원인 사슬의 맨 안쪽 메시지를 앞에 둔다. SQL 본문은 묶기에 방해가 되고 길어서 뺀다.
  let root: unknown = e;
  for (let i = 0; i < 5 && root instanceof Error && root.cause instanceof Error; i++) root = root.cause;
  const rootMessage = root instanceof Error && root !== e ? root.message : null;
  const outer = /^Failed query:/.test(e.message) ? "Failed query" : e.message;
  const { recordAppError } = await import("@/lib/errors/repo");
  await recordAppError({
    source: "server",
    name: e.name,
    message: rootMessage ? `${rootMessage} (${outer})` : e.message,
    stack: e.stack ?? null,
    digest,
    path: request.path,
    routeType: context.routeType,
  });
};

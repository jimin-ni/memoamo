// 사용자에게 보인 오류를 app_errors 에 한 줄씩 쓴다 (db/migrations/0019_app_errors.sql).
// 분석과 제안은 Workflow 서비스의 errorLog.analyze 가 한다. 여기서는 쓰기만 하고, 쓰기가 실패해도 던지지 않는다
// (오류를 기록하다 난 오류가 다시 오류 기록을 부르지 않게).
import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { appErrors } from "@/lib/schema";

const LIMITS = { name: 100, message: 1000, stack: 4000, path: 300, digest: 100, routeType: 20 };

export type AppErrorInput = {
  source: "client" | "server";
  name?: string | null;
  message: string;
  stack?: string | null;
  digest?: string | null;
  path?: string | null;
  routeType?: string | null;
  userId?: string | null;
};

const cut = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null);

// 숫자, id, 따옴표 안의 값은 매번 달라지므로 지우고 묶는다
export function normalizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\b[0-9a-f]{12,}\b/gi, "<hex>")
    .replace(/"[^"]{0,200}"|'[^']{0,200}'|`[^`]{0,200}`/g, "<str>")
    .replace(/\d+/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

// 스택에서 맨 위의 앱 코드 줄. node_modules, Next·React 내부를 건너뛴다.
// 원본 경로(src/...)가 보이면 함수 이름 + 경로, 묶인 파일(chunks/...)뿐이면 함수 이름만 쓴다.
// 줄·칸 번호와 묶음 파일 이름은 빌드마다 바뀌므로 넣지 않는다. errorLog.analyze 쪽에 같은 함수가 있다 (jimins-claude/feature-render-workflows).
export function topAppFrame(stack: string | null | undefined): string | null {
  if (!stack) return null;
  for (const line of stack.split("\n").slice(1, 40)) {
    if (!/\bat\b|@/.test(line) || /node_modules|next[\\/]dist|next_dist|react-dom|react_stack|<anonymous>|node:internal/.test(line)) continue;
    const fn = line.trim().match(/^at\s+(?:async\s+)?([^\s(]+)\s+\(/)?.[1] ?? "";
    const src = line.match(/((?:src|app)[\\/][^\s):?]+)/)?.[1];
    if (src) return `${fn ? `${fn} ` : ""}${src.replace(/\\/g, "/")}`;
    // 한두 글자 이름은 줄인 코드의 이름이라 묶는 열쇠로 쓸 수 없다
    if (fn.length > 2) return fn;
  }
  return null;
}

export function fingerprintOf(name: string | null | undefined, message: string, stack: string | null | undefined): string {
  const key = [name ?? "Error", normalizeMessage(message), topAppFrame(stack) ?? ""].join("|");
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

// 주소의 쿼리 문자열은 버린다 (토큰이 들어 있을 수 있다)
function cleanPath(path: string | null | undefined): string | null {
  if (!path) return null;
  return cut(path.split(/[?#]/)[0], LIMITS.path);
}

export async function recordAppError(input: AppErrorInput): Promise<void> {
  try {
    const message = (input.message || "(빈 메시지)").slice(0, LIMITS.message);
    await db.insert(appErrors).values({
      source: input.source,
      fingerprint: fingerprintOf(input.name, message, input.stack),
      digest: cut(input.digest, LIMITS.digest),
      name: cut(input.name, LIMITS.name),
      message,
      stack: cut(input.stack, LIMITS.stack),
      path: cleanPath(input.path),
      routeType: cut(input.routeType, LIMITS.routeType),
      userId: input.userId ?? null,
    });
  } catch (err) {
    console.error("[app-errors] 오류 기록 실패:", err instanceof Error ? err.message : err);
  }
}

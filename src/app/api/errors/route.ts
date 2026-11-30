import { recordAppError } from "@/lib/errors/repo";
import { getViewer } from "@/lib/session";

// 화면의 오류 경계(app/error.tsx, app/global-error.tsx)가 사용자에게 오류 화면을 보일 때 던지는 기록.
// 쏘고 잊는 호출이라 항상 204 를 돌려준다. 한도를 넘거나 모양이 틀리면 조용히 버린다.
const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY = 8192;
const IP_LIMIT = 30;
const IP_WINDOW_MS = 10 * 60 * 1000;
const MAX_KEYS = 5000;

// 인스턴스마다 따로 센다. 정확한 제한이 아니라 한 사람이 표를 채우는 것을 막는 용도다 (opens/route.ts 와 같은 방식).
const hits = new Map<string, { start: number; count: number }>();

function overLimit(ip: string): boolean {
  const now = Date.now();
  const cur = hits.get(ip);
  if (!cur || now - cur.start > IP_WINDOW_MS) {
    if (!cur && hits.size >= MAX_KEYS) {
      for (const [key, v] of hits) if (now - v.start > IP_WINDOW_MS) hits.delete(key);
      if (hits.size >= MAX_KEYS) return true;
    }
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  cur.count += 1;
  return cur.count > IP_LIMIT;
}

const done = () => new Response(null, { status: 204, headers: NO_STORE });
const str = (v: unknown) => (typeof v === "string" ? v : null);

export async function POST(request: Request) {
  try {
    // x-forwarded-for 의 마지막 칸이 Render 프록시가 본 실제 IP 다 (opens/route.ts)
    const hops = (request.headers.get("x-forwarded-for") ?? "").split(",").map((h) => h.trim()).filter(Boolean);
    if (overLimit(hops[hops.length - 1] || "unknown")) return done();
    const text = await request.text();
    if (text.length > MAX_BODY) return done();
    const body = JSON.parse(text) as Record<string, unknown>;
    const message = str(body.message);
    if (!message) return done();
    const viewer = await getViewer().catch(() => null);
    await recordAppError({
      source: "client",
      name: str(body.name),
      message,
      stack: str(body.stack),
      digest: str(body.digest),
      path: str(body.path),
      userId: viewer?.id ?? null,
    });
  } catch {
    // 모양이 틀린 본문
  }
  return done();
}

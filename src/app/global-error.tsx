"use client";

// 맨 위 레이아웃까지 멈췄을 때의 오류 화면. 레이아웃의 스타일과 언어 설정이 없으므로 두 언어를 함께 적고 인라인 스타일을 쓴다.
// 오류는 app_errors 에 기록한다 (lib/errors/report.ts).
import { useEffect } from "react";
import { reportVisibleError } from "@/lib/errors/report";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportVisibleError(error), [error]);
  return (
    <html lang="ko">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#451400", background: "#fff" }}>
        <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, textAlign: "center", padding: 24 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>화면을 불러오지 못했어요 · Something went wrong</h2>
          <button
            type="button"
            onClick={() => retry()}
            style={{ height: 35, padding: "0 12px", border: "1px solid #000", borderRadius: 2, background: "#451400", color: "#fff", fontWeight: 700, cursor: "pointer" }}
          >
            다시 시도 · Try again
          </button>
        </main>
      </body>
    </html>
  );
}

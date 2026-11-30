// 오류 에이전트: Render Workflows 의 태스크 하나 (analyzeErrors).
// 시작 명령: node workflows/error-agent/index.mjs  (SDK 가 태스크를 등록하고 실행 요청을 기다린다)
// 로컬 시험: render workflows dev -- node workflows/error-agent/index.mjs
//           render workflows tasks runs start analyzeErrors --input='[7]' --local
// 정해진 시각에 돌리는 것은 trigger.mjs (Render cron job) 가 한다.
import pg from "pg";
import { task } from "@renderinc/sdk/workflows";
import { analyze } from "./analyze.mjs";

task(
  // 분석은 짧고, 같은 입력으로 다시 돌려도 결과가 같다 (upsert). 실패하면 두 번 더 해 본다.
  { name: "analyzeErrors", timeoutSeconds: 300, retry: { maxRetries: 2, waitDurationMs: 5000, backoffScaling: 2 } },
  async function analyzeErrors(ctx, windowDays = 7) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL 이 없습니다.");
    const days = Math.min(90, Math.max(1, Number(windowDays) || 7));
    const pool = new pg.Pool({ connectionString: url, max: 2 });
    try {
      return await analyze(pool, { windowDays: days });
    } finally {
      await pool.end();
    }
  },
);

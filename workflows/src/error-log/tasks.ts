// 오류 에이전트 task. 사용자에게 보인 오류(app_errors)를 묶어 원인과 제안을 app_error_proposals 에 쓴다.
// 제안만 한다. 코드, 설정, 다른 표는 고치지 않는다. 같은 입력으로 다시 돌려도 결과가 같다 (upsert).
// 쓰기 계정은 error_agent 로 따로 둔다 (#152). app_errors 읽기, app_error_proposals 읽기·쓰기 권한만 있다.
import { task } from "@renderinc/sdk/workflows";
import { Pool } from "pg";
import { requireEnv } from "../common/config";
import { analyze } from "./analyze";

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: requireEnv("ERROR_AGENT_DATABASE_URL"),
      max: 2,
      options: "-c statement_timeout=30000",
    });
  }
  return pool;
}

export const analyzeErrors = task(
  {
    name: "errorLog.analyze",
    timeoutSeconds: 300,
    retry: { maxRetries: 2, waitDurationMs: 5000, backoffScaling: 2 },
  },
  async function analyzeErrors(_ctx, windowDays: number = 7) {
    const days = Math.min(90, Math.max(1, Number(windowDays) || 7));
    const result = await analyze(getPool(), { windowDays: days });
    console.log(`[errorLog.analyze] ${days}일, 묶음 ${result.groups}, 새 제안 ${result.newProposals}`);
    return result;
  },
);

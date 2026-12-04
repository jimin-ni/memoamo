// 오류 에이전트 task. 사용자에게 보인 오류(app_errors)를 묶어 원인과 제안을 app_error_proposals 에 쓴다.
// 제안만 한다. 코드, 설정, 다른 표는 고치지 않는다. 같은 입력으로 다시 돌려도 결과가 같다 (upsert).
// 쓰기 계정은 error_agent 로 따로 둔다 (#152). app_errors 읽기, app_error_proposals 읽기·쓰기 권한만 있다.
// 규칙에 맞지 않는 묶음만 OpenAI 에 보낸다. 키는 OPENAI_API_KEY_ERROR_AGENT (윤 키, #152).
import { task } from "@renderinc/sdk/workflows";
import { Pool } from "pg";
import { z } from "zod";
import { requireEnv } from "../common/config";
import { askJson, sumUsage, type LlmUsage } from "../common/llm";
import { analyze, type Explain } from "./analyze";

const KEY_ENV = "OPENAI_API_KEY_ERROR_AGENT";
const MAX_LLM_CALLS = 10;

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

const ExplanationSchema = z.object({
  title: z.string().describe("묶음 이름. 40자 안쪽 한국어"),
  cause: z.string().describe("가장 그럴듯한 원인. 확실하지 않으면 그렇다고 쓴다"),
  proposal: z.string().describe("사람이 먼저 볼 곳과 해 볼 일. 코드 위치가 있으면 적는다"),
});

// 바뀌는 값을 넣지 않아야 캐시된다.
const SYSTEM = `너는 웹 앱의 오류 묶음을 읽고 원인과 다음 할 일을 제안하는 도우미다.
앱: Next.js App Router(16), TypeScript, Drizzle ORM + PostgreSQL, Better Auth, Render 배포. 화면은 한국어와 영어.
입력은 사용자에게 보인 오류 한 묶음이다. 메시지의 숫자는 <n>, id 는 <id>, 따옴표 안 값은 <str> 로 지워져 있다. 스택 원문은 없다.
- 한국어로 짧게 쓴다.
- 입력에 없는 사실을 지어내지 않는다. 정보가 모자라면 무엇을 더 봐야 하는지 쓴다.
- 코드를 고치라고 단정하지 말고, 사람이 먼저 확인할 곳을 제안한다.`;

function explainWith(usages: LlmUsage[]): Explain {
  return async (input) => {
    const { data, usage } = await askJson({
      system: SYSTEM,
      prompt: JSON.stringify(input),
      schema: ExplanationSchema,
      effort: "medium",
      maxTokens: 8000,
      provider: "openai",
      apiKeyEnv: KEY_ENV,
    });
    usages.push(usage);
    return data;
  };
}

export const analyzeErrors = task(
  {
    name: "errorLog.analyze",
    timeoutSeconds: 600,
    retry: { maxRetries: 2, waitDurationMs: 5000, backoffScaling: 2 },
  },
  async function analyzeErrors(_ctx, windowDays: number = 7) {
    const days = Math.min(90, Math.max(1, Number(windowDays) || 7));
    const usages: LlmUsage[] = [];
    // 키가 없으면 규칙만으로 돌린다
    const explain = process.env[KEY_ENV] ? explainWith(usages) : undefined;
    const result = await analyze(getPool(), { windowDays: days, explain, maxLlmCalls: MAX_LLM_CALLS });
    const llm = sumUsage(usages);
    console.log(
      `[errorLog.analyze] ${days}일, 묶음 ${result.groups}, 새 제안 ${result.newProposals}, ` +
        `LLM ${result.llmCalls}회 (실패 ${result.llmFailed}), $${llm.costUsd.toFixed(4)}`,
    );
    return { ...result, llm };
  },
);

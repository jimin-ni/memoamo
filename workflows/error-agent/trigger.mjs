// 오류 에이전트를 한 번 돌린다. Render cron job 의 명령으로 쓴다 (Workflows 는 아직 스스로 정해진 시각에 돌지 못한다).
//   node workflows/error-agent/trigger.mjs [windowDays]
// 필요한 값: RENDER_API_KEY, ERROR_AGENT_WORKFLOW (Render 의 workflow slug, 기본 cmms-error-agent)
// 로컬 태스크 서버로 보내려면 RENDER_USE_LOCAL_DEV=true (render workflows dev 가 떠 있어야 한다).
import { Render } from "@renderinc/sdk";

const slug = process.env.ERROR_AGENT_WORKFLOW || "cmms-error-agent";
const days = Number(process.argv[2]) || 7;

const render = new Render();
const started = await render.workflows.startTask(`${slug}/analyzeErrors`, [days]);
console.log(`started run ${started.taskRunId}`);
const finished = await started.get();
console.log(JSON.stringify(finished, null, 2));

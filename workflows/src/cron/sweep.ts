// Render Cron Job 진입점: moderation.sweep 실행을 요청만 하고 끝낸다 (기다리지 않음).
// 실제 일은 Workflow 서비스가 한다. 환경 변수: RENDER_API_KEY, RENDER_WORKFLOW_SLUG
import { Render } from "@renderinc/sdk";

const token = process.env.RENDER_API_KEY;
const slug = process.env.RENDER_WORKFLOW_SLUG;
if (!token || !slug) {
  console.error("[sweep cron] RENDER_API_KEY 또는 RENDER_WORKFLOW_SLUG가 없습니다.");
  process.exit(1);
}

// 10분 일정이라 같은 10분 칸에서 두 번 시작되지 않게 한다.
const slot = Math.floor(Date.now() / 600_000);
const run = await new Render({ token }).workflows.startTask(`${slug}/moderation.sweep`, [], {
  idempotencyKey: `sweep:${slot}`,
});
console.log(`[sweep cron] 시작: ${run.taskRunId}`);

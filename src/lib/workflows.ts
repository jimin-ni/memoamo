import "server-only";

import { Render } from "@renderinc/sdk";

// Render Workflow task 시작 (AI 스크리닝 사후 재판정, docs/planning/16-render-workflows.md 6-4).
// RENDER_API_KEY나 RENDER_WORKFLOW_SLUG가 없으면(로컬 개발 기본) 아무것도 하지 않는다. 놓친 글은 sweep이 다시 찾는다.

let client: Render | null = null;

export async function startRecheck(surface: "chat", messageId: string): Promise<void> {
  const token = process.env.RENDER_API_KEY;
  const slug = process.env.RENDER_WORKFLOW_SLUG;
  if (!token || !slug) return;
  client ??= new Render({ token });
  try {
    const run = await client.workflows.startTask(`${slug}/moderation.recheck`, [surface, messageId], {
      idempotencyKey: `${surface}:${messageId}`,
    });
    console.log(`[recheck] 시작 ${surface} ${messageId}: ${run.taskRunId}`);
  } catch (error) {
    console.error(`[recheck] 시작 실패 ${surface} ${messageId}:`, error);
  }
}

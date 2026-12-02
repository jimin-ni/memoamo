// 관리자 검토 알림. Render Cron Job(claude-cron-review-alert)이 10분마다 돌린다. docs/dev/cron.md 참고.
//   node --env-file=.env.local scripts/admin-alerts.mjs [--dry-run]
// 지난 10분 칸(예: 12:10에 돌면 12:00~12:10)에 새로 생긴 검토 거리가 있으면 관리자에게 메일 한 통을 보낸다.
// 검토 거리 (관리자 화면 /admin/moderation 과 같은 기준):
//   - 검토 대기 기록 moderation_events.review_status = 'pending' (자해 보류, 신고, 그 밖의 보류와 방 주인 글 사후 확인)
//   - 검토 대기 자동 차단 sanctions.review_status = 'pending', 풀리지 않은 것
//   - 재검토 요청 sanction_appeals.status = 'pending'
// 건수만 읽는다. 글 원문, 이름, 주소는 읽지도 싣지도 않는다 (원문을 읽으면 열람 기록을 남겨야 한다).
// readReviewQueue 는 윤 PC 토스트(.claude/session-artifacts/alerts)도 같이 쓴다.
import { pathToFileURL } from "node:url";
import pg from "pg";
import { sendAdminMail } from "./admin-mail.mjs";

const WINDOW_MS = 10 * 60 * 1000;

/**
 * 지금 대기 중인 수(pending)와, since 이후에 생긴 수(fresh). since 가 없으면 fresh 는 0이다.
 * @param {pg.Pool | pg.Client} db
 * @param {Date | null} since
 * @param {Date} [until]
 */
export async function readReviewQueue(db, since, until = new Date()) {
  const { rows } = await db.query(
    `select
       count(*) filter (where e.kind = 'self_harm')::int as self_harm,
       count(*) filter (where e.kind <> 'self_harm' and e.source = 'report')::int as report,
       count(*) filter (where e.kind <> 'self_harm' and e.source <> 'report')::int as other,
       count(*) filter (where e.kind = 'self_harm' and e.created_at >= $1 and e.created_at < $2)::int as fresh_self_harm,
       count(*) filter (where e.kind <> 'self_harm' and e.source = 'report' and e.created_at >= $1 and e.created_at < $2)::int as fresh_report,
       count(*) filter (where e.kind <> 'self_harm' and e.source <> 'report' and e.created_at >= $1 and e.created_at < $2)::int as fresh_other
     from moderation_events e where e.review_status = 'pending'`,
    [since ?? until, until],
  );
  const blocks = await db.query(
    `select count(*)::int as n, count(*) filter (where created_at >= $1 and created_at < $2)::int as fresh
       from sanctions where review_status = 'pending' and revoked_at is null`,
    [since ?? until, until],
  );
  const appeals = await db.query(
    `select count(*)::int as n, count(*) filter (where created_at >= $1 and created_at < $2)::int as fresh
       from sanction_appeals where status = 'pending'`,
    [since ?? until, until],
  );
  const e = rows[0];
  return {
    pending: { selfHarm: e.self_harm, report: e.report, other: e.other, autoBlock: blocks.rows[0].n, appeal: appeals.rows[0].n },
    fresh: { selfHarm: e.fresh_self_harm, report: e.fresh_report, other: e.fresh_other, autoBlock: blocks.rows[0].fresh, appeal: appeals.rows[0].fresh },
  };
}

const LABEL = {
  selfHarm: "자해 관련 보류",
  report: "신고",
  other: "그 밖의 보류·사후 확인",
  autoBlock: "자동 차단 검토",
  appeal: "차단 재검토 요청",
};

/** @param {Record<string, number>} counts @returns {string} 예: "자해 관련 보류 1, 신고 2" */
export function describeCounts(counts) {
  return Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${LABEL[/** @type {keyof typeof LABEL} */ (k)] ?? k} ${n}`)
    .join(", ");
}

/** @param {Record<string, number>} counts */
export function total(counts) {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dryRun = process.argv.includes("--dry-run");
  const until = new Date(Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS);
  const since = new Date(until.getTime() - WINDOW_MS);
  const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  let failed = false;
  try {
    await db.query("set default_transaction_read_only = on");
    const q = await readReviewQueue(db, since, until);
    const fresh = total(q.fresh);
    console.log(`[review-alert] ${since.toISOString()}~${until.toISOString()} 새 검토 ${fresh}건, 지금 대기 ${total(q.pending)}건`);
    if (fresh > 0) {
      const lines = [
        `새 검토 거리 ${fresh}건: ${describeCounts(q.fresh)}`,
        `지금 기다리는 것: ${describeCounts(q.pending) || "없음"}`,
        q.pending.selfHarm > 0 ? "자해 관련 보류 글이 있어요. 3~7일 안에 숨김 해제 또는 유지를 정해 주세요." : "",
        "확인: 사이트 > 마이페이지 > 관리자 페이지 (/admin/moderation)",
      ].filter(Boolean);
      const subject = q.fresh.selfHarm > 0 ? "자해 관련 보류 글이 새로 생겼어요" : `검토할 것이 ${fresh}건 새로 생겼어요`;
      if (dryRun) console.log("[review-alert] 메일 (보내지 않음):", subject, "/", lines.join(" / "));
      else {
        await sendAdminMail(subject, lines);
        console.log("[review-alert] 메일 보냄");
      }
    }
  } catch (error) {
    failed = true;
    console.log("[review-alert] 실패:", error instanceof Error ? error.message : "알 수 없음");
  } finally {
    await db.end();
  }
  process.exitCode = failed ? 1 : 0;
}

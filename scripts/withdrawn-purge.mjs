// 보관 기한이 지난 탈퇴 후 보관 정보(withdrawn_accounts)를 지운다: npm run withdrawn:purge
// --dry-run 이면 지울 줄 수만 센다. Render Cron Job 으로 매일 돌릴 수 있다 (docs/dev/cron.md).
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL이 없습니다. .env.local을 확인하세요.");
const dryRun = process.argv.includes("--dry-run");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const result = dryRun
    ? await client.query("select count(*)::int as n from withdrawn_accounts where expires_at < now()")
    : await client.query("delete from withdrawn_accounts where expires_at < now()");
  const count = dryRun ? result.rows[0].n : result.rowCount;
  console.log(`${dryRun ? "지울 대상" : "지움"}: ${count}줄`);
} finally {
  await client.end();
}

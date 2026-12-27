// 보관 기한이 지난 탈퇴 후 보관 정보(withdrawn_accounts)를 지운다. 유튜브 하루 점검 크론이 매일 부른다 (docs/dev/cron.md).
// 직접 실행: npm run withdrawn:purge. --dry-run 이면 지울 줄 수만 센다.
import { pathToFileURL } from "node:url";
import pg from "pg";

/**
 * 만료된 줄을 지우고 그 수를 돌려준다. dryRun 이면 지우지 않고 세기만 한다.
 * @param {{ query: (text: string) => Promise<{ rows: any[]; rowCount: number | null }> }} db
 * @param {boolean} dryRun
 * @returns {Promise<number>}
 */
export async function purgeWithdrawn(db, dryRun) {
  if (dryRun) {
    const { rows } = await db.query("select count(*)::int as n from withdrawn_accounts where expires_at < now()");
    return rows[0].n;
  }
  const { rowCount } = await db.query("delete from withdrawn_accounts where expires_at < now()");
  return rowCount ?? 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL이 없습니다. .env.local을 확인하세요.");
  const dryRun = process.argv.includes("--dry-run");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    console.log(`${dryRun ? "지울 대상" : "지움"}: ${await purgeWithdrawn(client, dryRun)}줄`);
  } finally {
    await client.end();
  }
}

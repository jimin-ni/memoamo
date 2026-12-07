// 삭제 트랜잭션을 실제 PostgreSQL 에 돌려 본다. 평소 테스트에서는 건너뛴다.
// 실행: WITHDRAWAL_TEST_DB_URL=postgres://... npx vitest run src/lib/withdrawal/repo.live.test.ts
// 쓰는 DB 는 마이그레이션을 모두 적용한 **일회용 DB**여야 한다. 공유 DB(Render)에 돌리지 않는다.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const url = process.env.WITHDRAWAL_TEST_DB_URL;

describe.skipIf(!url)("deleteAccount (실제 DB)", () => {
  let pool: import("pg").Pool;
  let deleteAccount: typeof import("./repo").deleteAccount;
  let previewWithdrawal: typeof import("./repo").previewWithdrawal;
  const made: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.MODERATION_EMAIL_HMAC_KEY = "test-key";
    ({ pool } = await import("@/lib/db"));
    ({ deleteAccount, previewWithdrawal } = await import("./repo"));
  });

  afterAll(async () => {
    if (!pool) return;
    if (made.length) await pool.query(`delete from "user" where id = any($1)`, [made]);
    await pool.query("delete from withdrawn_accounts where email_hmac like 'zz-test-%'");
    await pool.end();
  });

  async function makeUser(tag: string, role = "public") {
    const id = `wd-${tag}-${Math.random().toString(36).slice(2, 8)}`;
    made.push(id);
    await pool.query(`insert into "user"(id, name, email, role) values ($1, $2, $3, $4)`, [id, tag, `${id}@Example.test`, role]);
    await pool.query(
      `insert into "session"(id, "expiresAt", token, "userId") values ($1, now() + interval '1 day', $1, $2)`,
      [`s-${id}`, id],
    );
    return id;
  }

  async function addStrike(userId: string) {
    await pool.query(
      `insert into moderation_events(user_id, surface, target_id, source, kind, counts_as_strike)
       values ($1, 'chat', gen_random_uuid(), 'auto', 'abuse', true)`,
      [userId],
    );
  }

  const exists = async (id: string) => (await pool.query(`select 1 from "user" where id = $1`, [id])).rowCount === 1;
  const retained = async () => (await pool.query("select * from withdrawn_accounts")).rows;

  it("이력이 없으면 보관 없이 모두 지운다", async () => {
    const id = await makeUser("clean");
    const before = (await retained()).length;
    const res = await deleteAccount({ id, role: "public" }, false);
    expect(res).toEqual({ ok: true, retained: false });
    expect(await exists(id)).toBe(false);
    expect((await pool.query(`select 1 from "session" where "userId" = $1`, [id])).rowCount).toBe(0);
    expect((await retained()).length).toBe(before);
  });

  it("경고가 있으면 안내 확인 없이는 거절하고 계정은 그대로 둔다", async () => {
    const id = await makeUser("strike-noack");
    await addStrike(id);
    expect((await previewWithdrawal(id)).hasHistory).toBe(true);
    expect(await deleteAccount({ id, role: "public" }, false)).toEqual({ ok: false, error: "retention-ack" });
    expect(await exists(id)).toBe(true);
  });

  it("경고가 있고 확인했으면 확인용 값만 남기고 지운다", async () => {
    const id = await makeUser("strike-ack");
    await addStrike(id);
    await addStrike(id);
    const before = (await retained()).length;
    expect(await deleteAccount({ id, role: "public" }, true)).toEqual({ ok: true, retained: true });
    expect(await exists(id)).toBe(false);
    expect((await pool.query("select 1 from moderation_events where user_id = $1", [id])).rowCount).toBe(0);
    const rows = await retained();
    expect(rows.length).toBe(before + 1);
    const row = rows.find((r) => r.strike_count === 2 && !r.had_sanction);
    expect(row).toBeTruthy();
    expect(row.email_hmac).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(id);
    const days = (new Date(row.expires_at).getTime() - new Date(row.withdrawn_at).getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(90);
  });

  it("차단(제재) 기록만 있어도 이력으로 본다", async () => {
    const id = await makeUser("sanction");
    await pool.query(`insert into sanctions(user_id, scope) values ($1, 'global')`, [id]);
    expect((await previewWithdrawal(id)).hasHistory).toBe(true);
    expect(await deleteAccount({ id, role: "public" }, true)).toEqual({ ok: true, retained: true });
    expect((await retained()).some((r) => r.had_sanction)).toBe(true);
  });

  it("관리자 계정은 지우지 않는다", async () => {
    const id = await makeUser("admin", "admin");
    expect(await deleteAccount({ id, role: "admin" }, true)).toEqual({ ok: false, error: "admin" });
    expect(await exists(id)).toBe(true);
  });

  it("이미 없는 계정은 not-found", async () => {
    expect(await deleteAccount({ id: "wd-missing", role: "public" }, true)).toEqual({ ok: false, error: "not-found" });
  });

  it("탈퇴할 때 만료된 보관 행도 함께 지운다", async () => {
    await pool.query(
      `insert into withdrawn_accounts(email_hmac, withdrawn_at, expires_at)
       values ('zz-test-old', now() - interval '100 days', now() - interval '10 days')`,
    );
    const id = await makeUser("purge");
    await deleteAccount({ id, role: "public" }, false);
    expect((await pool.query("select 1 from withdrawn_accounts where email_hmac = 'zz-test-old'")).rowCount).toBe(0);
  });

  it("키가 없으면 지우되 보관은 하지 않는다", async () => {
    const key = process.env.MODERATION_EMAIL_HMAC_KEY;
    delete process.env.MODERATION_EMAIL_HMAC_KEY;
    try {
      const id = await makeUser("nokey");
      await addStrike(id);
      const before = (await retained()).length;
      expect(await deleteAccount({ id, role: "public" }, true)).toEqual({ ok: true, retained: false });
      expect(await exists(id)).toBe(false);
      expect((await retained()).length).toBe(before);
    } finally {
      process.env.MODERATION_EMAIL_HMAC_KEY = key;
    }
  });
});

// 탈퇴 서버 액션을 실제 Better Auth 와 PostgreSQL 로 돌려 본다. 평소 테스트에서는 건너뛴다.
// 실행: WITHDRAWAL_TEST_DB_URL=postgres://... npx vitest run src/lib/withdrawal/actions.live.test.ts
// 쓰는 DB 는 마이그레이션을 모두 적용하고 Better Auth 테이블이 있는 **일회용 DB**여야 한다. 공유 DB(Render)에 돌리지 않는다.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const url = process.env.WITHDRAWAL_TEST_DB_URL;
let currentHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => currentHeaders }));

describe.skipIf(!url)("deleteAccountAction (실제 Better Auth)", () => {
  let auth: typeof import("@/lib/auth").auth;
  let pool: import("pg").Pool;
  let act: typeof import("./actions");
  const email = `wd-live-${Math.random().toString(36).slice(2, 8)}@example.test`;
  const password = "correct-horse-1";

  async function signIn() {
    const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    currentHeaders = new Headers({ cookie });
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.BETTER_AUTH_SECRET = "test-secret-test-secret-test-secret-123";
    process.env.BETTER_AUTH_URL = "http://localhost:3000";
    ({ auth } = await import("@/lib/auth"));
    ({ pool } = await import("@/lib/db"));
    act = await import("./actions");
    await auth.api.signUpEmail({ body: { email, password, name: "wdlive" } });
    await signIn();
  });

  afterAll(async () => {
    await pool?.query(`delete from "user" where email = $1`, [email]);
    await pool?.end();
  });

  it("로그인하지 않으면 거절한다", async () => {
    const saved = currentHeaders;
    currentHeaders = new Headers();
    expect(await act.deleteAccountAction(password, false)).toEqual({ ok: false, error: "not-signed-in" });
    currentHeaders = saved;
  });

  it("비밀번호가 틀리면 지우지 않고, 빈 값도 틀린 것으로 본다", async () => {
    expect(await act.deleteAccountAction("wrong-password-1", false)).toEqual({ ok: false, error: "wrong-password" });
    expect(await act.deleteAccountAction("", false)).toEqual({ ok: false, error: "wrong-password" });
    expect((await pool.query(`select 1 from "user" where email = $1`, [email])).rowCount).toBe(1);
  });

  it("다섯 번 틀리면 맞는 비밀번호도 잠시 거절한다", async () => {
    for (let i = 0; i < 3; i++) await act.deleteAccountAction("wrong-password-1", false);
    expect(await act.deleteAccountAction("wrong-password-1", false)).toEqual({ ok: false, error: "too-many-attempts" });
    expect(await act.deleteAccountAction(password, false)).toEqual({ ok: false, error: "too-many-attempts" });
    expect((await pool.query(`select 1 from "user" where email = $1`, [email])).rowCount).toBe(1);
  });

  it("맞는 비밀번호면 계정과 세션이 지워진다", async () => {
    const other = `wd-live-ok-${Math.random().toString(36).slice(2, 8)}@example.test`;
    await auth.api.signUpEmail({ body: { email: other, password: "correct-horse-2", name: "wdok" } });
    const res = await auth.api.signInEmail({ body: { email: other, password: "correct-horse-2" }, asResponse: true });
    currentHeaders = new Headers({ cookie: res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });
    expect(await act.deleteAccountAction("correct-horse-2", false)).toEqual({ ok: true, retained: false });
    expect((await pool.query(`select 1 from "user" where email = $1`, [other])).rowCount).toBe(0);
    expect((await pool.query(`select 1 from "account" a left join "user" u on u.id = a."userId" where u.id is null`)).rowCount).toBe(0);
  });
});

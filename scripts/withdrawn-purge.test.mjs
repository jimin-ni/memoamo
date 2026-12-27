import { describe, expect, it } from "vitest";
import { purgeWithdrawn } from "./withdrawn-purge.mjs";

// 보낸 SQL을 모아 두는 가짜 DB
function fakeDb(result) {
  const sent = [];
  return { sent, query: async (text) => (sent.push(text), result) };
}

describe("purgeWithdrawn", () => {
  it("기한이 지난 줄만 지우고 지운 수를 돌려준다", async () => {
    const db = fakeDb({ rows: [], rowCount: 2 });
    expect(await purgeWithdrawn(db, false)).toBe(2);
    expect(db.sent).toEqual(["delete from withdrawn_accounts where expires_at < now()"]);
  });
  it("dry-run 이면 세기만 하고 지우지 않는다", async () => {
    const db = fakeDb({ rows: [{ n: 3 }], rowCount: 1 });
    expect(await purgeWithdrawn(db, true)).toBe(3);
    expect(db.sent).toHaveLength(1);
    expect(db.sent[0]).toMatch(/^select count/);
  });
});

import { describe, expect, it } from "vitest";
import { PASSWORD_LIMIT, clearPasswordFailures, isPasswordLocked, recordPasswordFailure } from "./password";

describe("비밀번호 재입력 횟수 제한", () => {
  it("한도만큼 틀리면 잠기고, 시간이 지나면 풀린다", () => {
    const id = "limit-user";
    const t0 = 1_000_000;
    for (let i = 0; i < PASSWORD_LIMIT.maxFailures - 1; i++) recordPasswordFailure(id, t0 + i);
    expect(isPasswordLocked(id, t0 + 10)).toBe(false);
    recordPasswordFailure(id, t0 + 20);
    expect(isPasswordLocked(id, t0 + 30)).toBe(true);
    expect(isPasswordLocked(id, t0 + PASSWORD_LIMIT.windowMs + 1)).toBe(false);
  });

  it("성공하면 횟수를 지운다", () => {
    const id = "clear-user";
    for (let i = 0; i < PASSWORD_LIMIT.maxFailures; i++) recordPasswordFailure(id, 5_000_000 + i);
    expect(isPasswordLocked(id, 5_000_100)).toBe(true);
    clearPasswordFailures(id);
    expect(isPasswordLocked(id, 5_000_100)).toBe(false);
  });

  it("사용자마다 따로 센다", () => {
    for (let i = 0; i < PASSWORD_LIMIT.maxFailures; i++) recordPasswordFailure("a-user", 9_000_000 + i);
    expect(isPasswordLocked("b-user", 9_000_100)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { emailCheckValue, normalizeEmailForCheck } from "./email";
import { WITHDRAWAL_POLICY, retentionWeeks } from "./policy";

describe("normalizeEmailForCheck", () => {
  it("대소문자와 앞뒤 공백을 맞춘다", () => {
    expect(normalizeEmailForCheck("  Fan@Example.COM ")).toBe("fan@example.com");
  });

  it("Gmail 은 점과 + 뒤를 지운다", () => {
    expect(normalizeEmailForCheck("A.B+x@gmail.com")).toBe("ab@gmail.com");
    expect(normalizeEmailForCheck("a.b@googlemail.com")).toBe("ab@gmail.com");
  });

  it("Gmail 이 아니면 점과 + 를 그대로 둔다", () => {
    expect(normalizeEmailForCheck("a.b+x@example.com")).toBe("a.b+x@example.com");
  });
});

describe("emailCheckValue", () => {
  it("같은 사람의 주소 표기는 같은 값, 키가 다르면 다른 값", () => {
    expect(emailCheckValue("a.b+x@gmail.com", "k1")).toBe(emailCheckValue("AB@gmail.com", "k1"));
    expect(emailCheckValue("ab@gmail.com", "k1")).not.toBe(emailCheckValue("ab@gmail.com", "k2"));
  });

  it("64자 16진수이고 이메일 원문이 들어 있지 않다", () => {
    const value = emailCheckValue("ab@example.com", "k1");
    expect(value).toMatch(/^[0-9a-f]{64}$/);
    expect(value).not.toContain("ab@example.com");
  });
});

describe("retentionWeeks", () => {
  it("90일은 13주로 올린다", () => {
    expect(WITHDRAWAL_POLICY.retentionDays).toBe(90);
    expect(retentionWeeks()).toBe(13);
    expect(retentionWeeks(91)).toBe(13);
    expect(retentionWeeks(92)).toBe(14);
  });
});

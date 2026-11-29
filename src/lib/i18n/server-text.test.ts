import { describe, expect, it } from "vitest";
import { localize } from "./server-text";
import { moderationText } from "@/lib/moderation/policy";

describe("localize", () => {
  it("한국어는 그대로 둔다", () => {
    expect(localize("방을 찾을 수 없어요.", "ko")).toBe("방을 찾을 수 없어요.");
  });
  it("표에 있는 글을 영어로 바꾼다", () => {
    expect(localize("방을 찾을 수 없어요.", "en")).toBe("Room not found.");
    expect(localize(moderationText("ko").removed, "en")).toBe(moderationText("en").removed);
  });
  it("숫자가 든 글도 바꾼다", () => {
    expect(localize("7초 뒤에 다시 보낼 수 있어요.", "en")).toBe("You can send again in 7 seconds.");
    expect(localize(moderationText("ko").blocked(2), "en")).toBe(moderationText("en").blocked(2));
    expect(localize(`${moderationText("ko").blocked(3)} ${moderationText("ko").nowBlocked}`, "en")).toBe(
      `${moderationText("en").blocked(3)} ${moderationText("en").nowBlocked}`,
    );
  });
  it("위치가 붙은 검사 결과는 뒷부분만 바꾼다", () => {
    expect(localize("items[3].fn: 링크는 http(s) 주소여야 해요.", "en")).toBe("items[3].fn: links must be http(s) addresses.");
    expect(localize("이메일 주소가 올바르지 않아요.", "en")).toBe("The email address isn’t valid.");
  });
  it("모르는 글(사람이 쓴 글 등)은 그대로 둔다", () => {
    expect(localize("안녕하세요 반가워요", "en")).toBe("안녕하세요 반가워요");
    expect(localize("", "en")).toBe("");
  });
});

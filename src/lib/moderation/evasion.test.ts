import { describe, expect, it } from "vitest";
import { findEvasion, findSplit } from "./evasion";
import { buildLexicon } from "./lexicon";
import { screen } from "./screen";

// 테스트용 가짜 사전. hell과 penal은 정상 문장이 잘못 이어지는지 보려고 넣는다.
const lexicon = buildLexicon(
  [
    { term: "blarg", lang: "en", tag: "sev5" },
    { term: "hell", lang: "en", tag: "sev5" },
    { term: "penal", lang: "en", tag: "sev5" },
    { term: "queen", lang: "en", tag: "hate" },
    { term: "시발", lang: "ko", tag: "ko" },
  ],
  ["queen"],
  "t",
);

describe("findEvasion", () => {
  it.each(["bl;arg", "bl.arg", "bl-arg", "b;l;a;r;g", "bl'arg", "bl!arg", "hey,bl;arg", "BL；ARG", "bl;arging", "bl;aaarg"])("쪼갠 단어: %s", (s) => {
    expect(findEvasion(lexicon, s)?.kind).toBe("joined");
  });
  it.each(["b*arg", "bl*rg", "b**rg", "b#arg!", "bl*rging", "**bl*rg**"])("가린 단어: %s", (s) => {
    expect(findEvasion(lexicon, s)?.kind).toBe("masked");
  });
  it.each([
    "he'll be back", "he’ll be back", "wow;nice", "well-known", "so good...thanks", "*hugs*", "5*3=15", "#1 fan",
    "qu;een", "qu*en", "https://a.com/bl-arg", "다시.발표해요", "10:30-11:00", "and/or",
  ])("정상 문장: %s", (s) => {
    expect(findEvasion(lexicon, s)).toBeNull();
  });
});

describe("findSplit", () => {
  it("두 번이나 여러 번에 나눠 보낸 단어", () => {
    expect(findSplit(lexicon, "arg", ["bl"])?.kind).toBe("split");
    expect(findSplit(lexicon, "arg you", ["bl"])?.kind).toBe("split");
    expect(findSplit(lexicon, "arg", ["hey bl"])?.kind).toBe("split");
    expect(findSplit(lexicon, "g", ["r", "a", "l", "b"])?.kind).toBe("split");
  });
  it("정상 대화", () => {
    expect(findSplit(lexicon, "al is here", ["a new pen"])).toBeNull();
    expect(findSplit(lexicon, "arg", [])).toBeNull();
    expect(findSplit(lexicon, "arg", ["hello", "bl"])).toBeNull();
    expect(findSplit(lexicon, "😀", ["bl"])).toBeNull();
  });
});

describe("screen", () => {
  const run = async (text: string, recentTexts?: string[]) => {
    let calls = 0;
    const r = await screen(
      { text, surface: "chat", authorId: "u1", recentTexts },
      { lexicon, moderate: async () => (calls++, { status: "timeout" }) },
    );
    return { ...r, calls };
  };
  it("경고 없이 검토로 보내고 OpenAI를 부르지 않는다", async () => {
    expect(await run("bl;arg")).toMatchObject({ outcome: "hold_review", reasons: ["evasion:joined:en:sev5"], calls: 0 });
    expect(await run("arg", ["bl"])).toMatchObject({ outcome: "hold_review", reasons: ["evasion:split:en:sev5"], calls: 0 });
  });
  it("그대로 쓴 단어와 위협은 여전히 위반", async () => {
    expect((await run("blarg")).outcome).toBe("block");
    expect((await run("bl;arg im gonna kill you")).outcome).toBe("block");
  });
  it("자해와 연락처가 검토보다 먼저", async () => {
    expect((await run("bl;arg i want to die")).outcome).toBe("hold_self_harm");
    expect((await run("bl;arg 010-1234-5678")).outcome).toBe("contact");
  });
});

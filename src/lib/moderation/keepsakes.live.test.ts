// 방 주인이 쓴 기념품 이름과 설명을 판정 모듈(screen)에 돌려 본다. 로컬 관리자 점검용이며 평소 테스트에서는 건너뛴다.
// 실행: npm run moderation:keepsakes
// - 공유 DB 의 모든 방 레이아웃에서 기념품({ kind: "keepsake", name, caption })을 찾아 판정한다. 읽기 전용 트랜잭션만 쓴다.
// - 판정 결과를 어디에도 저장하지 않고, 방도 고치지 않는다. 표로만 보인다.
// - 사전·regex 는 공유 DB 의 것(moderation_terms, moderation_allowlist, moderation_patterns)을 쓴다 (server.ts 와 같다).
// - 이름(24자까지)은 방명록 이름처럼 짧아 OpenAI 판정이 흔들리므로 사전·regex 만 쓴다. 설명은 OpenAI 까지 부른다.
// - 지금 기념품이 없는 방이 많으므로, .moderation-private/keepsake-samples.jsonl({"name": "...", "caption": "..."} 한 줄씩, gitignore)이
//   있으면 그 줄도 함께 돌린다. 판정 모듈이 기념품 글에 어떻게 반응하는지 미리 볼 수 있다.
// 글 원문은 MODERATION_EVAL_SHOW_TEXT=1 일 때만 표에 찍는다 (평가셋과 같은 규칙).
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "vitest";
import pg from "pg";
import { buildLexicon } from "./lexicon";
import { moderateWithOpenAI } from "./openai";
import { screen, type ScreenResult } from "./screen";

const SAMPLES = ".moderation-private/keepsake-samples.jsonl";
// npm run moderation:keepsakes 로 부를 때만 돈다 (npm 이 npm_lifecycle_event 를 붙인다). 그냥 npm test 에서는 건너뛴다.
const enabled = process.env.npm_lifecycle_event === "moderation:keepsakes";
const showText = process.env.MODERATION_EVAL_SHOW_TEXT === "1";

type Keepsake = { room: string; name: string; caption?: string };

// 레이아웃 안 어디에 있든 { kind: "keepsake" } 를 모두 찾는다 (가구의 fn, 슬롯 등 모양이 바뀌어도 찾도록)
function findKeepsakes(node: unknown, room: string, out: Keepsake[]) {
  if (Array.isArray(node)) {
    for (const v of node) findKeepsakes(v, room, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (o.kind === "keepsake" && typeof o.name === "string") {
    out.push({ room, name: o.name, caption: typeof o.caption === "string" ? o.caption : undefined });
  }
  for (const v of Object.values(o)) findKeepsakes(v, room, out);
}

describe.skipIf(!enabled)("기념품 이름·설명 판정 (공유 DB 읽기 전용 + 실제 OpenAI)", () => {
  it("결과 표", { timeout: 300_000 }, async () => {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    let keepsakes: Keepsake[] = [];
    let lexicon;
    const patterns: { name: string; re: RegExp }[] = [];
    try {
      await client.query("begin read only");
      const rooms = await client.query<{ slug: string; layout: unknown }>("select slug, layout from heap_rooms order by slug");
      for (const r of rooms.rows) findKeepsakes(r.layout, r.slug, keepsakes);
      const terms = await client.query("select term, lang, tag, version from moderation_terms where enabled");
      const allow = await client.query("select term from moderation_allowlist");
      const pats = await client.query("select name, pattern from moderation_patterns where enabled");
      await client.query("rollback");
      const version = terms.rows.length ? `${terms.rows.map((t) => t.version).sort().at(-1)}#${terms.rows.length}` : "none";
      lexicon = buildLexicon(terms.rows, allow.rows.map((a) => a.term), version);
      for (const p of pats.rows) {
        try {
          patterns.push({ name: p.name, re: new RegExp(p.pattern, "iu") });
        } catch {
          console.warn("잘못된 regex 건너뜀", p.name);
        }
      }
      console.log(`방 ${rooms.rowCount}개에서 기념품 ${keepsakes.length}개. 사전 ${version}, DB regex ${patterns.length}개`);
    } finally {
      await client.end();
    }

    if (existsSync(SAMPLES)) {
      const samples = readFileSync(SAMPLES, "utf8")
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as { name: string; caption?: string })
        .map((s) => ({ room: "(sample)", name: s.name, caption: s.caption }));
      console.log(`시험 줄 ${samples.length}개 (${SAMPLES})`);
      keepsakes = keepsakes.concat(samples);
    }

    const skipOpenAI = async () => ({ status: "skipped_surface" as const });
    const brief = (r: ScreenResult) => `${r.outcome}${r.reasons.length ? ` (${r.reasons.join(",")})` : ""}`;
    const out: Record<string, string>[] = [];
    for (const [i, k] of keepsakes.entries()) {
      // 사용자당 OpenAI 상한에 걸리지 않게 줄마다 다른 가짜 작성자로 부른다 (평가셋과 같다)
      const name = await screen({ text: k.name, surface: "note", authorId: `keepsake-${i}-n` }, { lexicon, extraPatterns: patterns, moderate: skipOpenAI });
      const caption = k.caption
        ? await screen({ text: k.caption, surface: "note", authorId: `keepsake-${i}-c` }, { lexicon, extraPatterns: patterns, moderate: moderateWithOpenAI })
        : null;
      out.push({
        room: k.room,
        name: showText ? k.name : `#${i + 1}`,
        nameResult: brief(name),
        caption: k.caption === undefined ? "-" : showText ? k.caption : `#${i + 1}`,
        captionResult: caption ? `${brief(caption)} openai=${caption.openai}` : "-",
      });
    }
    if (out.length) console.table(out);
    const flagged = out.filter((o) => !o.nameResult.startsWith("publish") || (o.captionResult !== "-" && !o.captionResult.startsWith("publish")));
    console.log(`걸린 기념품 ${flagged.length}/${out.length}`);
  });
});

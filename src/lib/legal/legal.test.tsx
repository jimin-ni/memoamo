import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import privacy from "./privacy.json";
import terms from "./terms.json";
import { LEGAL_FOOTER, type Bilingual, type LegalDoc } from "./types";

vi.mock("@/components/back-button", () => ({ BackButton: () => null }));
vi.mock("@/lib/settings/prefs", () => ({ useLanguage: () => "ko" }));

const docs: [string, LegalDoc][] = [
  ["privacy", privacy as LegalDoc],
  ["terms", terms as LegalDoc],
];

function texts(doc: LegalDoc): Bilingual[] {
  const out: Bilingual[] = [doc.title, ...doc.intro];
  for (const section of doc.sections) {
    out.push(section.title);
    for (const block of section.blocks) {
      if ("p" in block) out.push(block.p);
      else if ("ul" in block) out.push(...block.ul);
      else out.push(...block.table.head, ...block.table.rows.flat());
    }
  }
  return out;
}

describe.each(docs)("%s 본문", (_name, doc) => {
  it("모든 글에 한국어와 영어가 있다", () => {
    for (const t of texts(doc)) {
      expect(t.ko.trim()).not.toBe("");
      expect(t.en.trim()).not.toBe("");
    }
  });

  it("표의 칸 수가 머리 칸 수와 같고, 화면의 key 로 쓰는 값이 겹치지 않는다", () => {
    const sectionTitles = doc.sections.map((s) => s.title.ko);
    expect(new Set(sectionTitles).size).toBe(sectionTitles.length);
    for (const section of doc.sections) {
      for (const block of section.blocks) {
        if ("ul" in block) expect(new Set(block.ul.map((i) => i.ko)).size).toBe(block.ul.length);
        if ("table" in block) {
          const { head, rows } = block.table;
          expect(new Set(head.map((h) => h.ko)).size).toBe(head.length);
          expect(new Set(rows.map((r) => r[0].ko)).size).toBe(rows.length);
          for (const row of rows) {
            expect(row.length).toBe(head.length);
            expect(new Set(row.map((c) => c.ko)).size).toBe(row.length);
          }
        }
      }
    }
  });

  it("화면 맨 밑에 수정 가능 안내가 있다", async () => {
    const { LegalDocument } = await import("@/components/legal/legal-document");
    const html = renderToStaticMarkup(<LegalDocument doc={doc} />);
    expect(html).toContain(LEGAL_FOOTER.ko);
    expect(html.lastIndexOf(LEGAL_FOOTER.ko)).toBeGreaterThan(html.lastIndexOf("</table>"));
    expect(html.trimEnd().endsWith(`${LEGAL_FOOTER.ko}</p></article></main>`)).toBe(true);
  });
});

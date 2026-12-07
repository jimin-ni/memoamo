// src/lib/legal 의 JSON 본문(한국어)을 docs 문서의 표시 구간으로 옮긴다: npm run legal:docs
// 표시 구간: <!-- legal:begin --> 와 <!-- legal:end --> 사이. 본문 정본은 JSON 이고 docs 는 거기서 만든 사본이다.
import { readFileSync, writeFileSync } from "node:fs";

const FOOTER = "상기 내용은 향후 수정될 수 있습니다.";
const targets = [
  ["src/lib/legal/privacy.json", "docs/planning/14-privacy-policy-draft.md"],
  ["src/lib/legal/terms.json", "docs/planning/18-terms-of-service-draft.md"],
];

const cell = (text) => text.replaceAll("|", "\\|");

function render(doc) {
  const out = [`## ${doc.title.ko}`, ""];
  for (const line of doc.intro) out.push(line.ko, "");
  for (const section of doc.sections) {
    out.push(`### ${section.title.ko}`, "");
    for (const block of section.blocks) {
      if (block.p) out.push(block.p.ko, "");
      else if (block.ul) out.push(...block.ul.map((item) => `- ${item.ko}`), "");
      else {
        const { head, rows } = block.table;
        out.push(`| ${head.map((h) => cell(h.ko)).join(" | ")} |`);
        out.push(`|${head.map(() => "---").join("|")}|`);
        for (const row of rows) out.push(`| ${row.map((c) => cell(c.ko)).join(" | ")} |`);
        out.push("");
      }
    }
  }
  out.push("---", "", FOOTER);
  return out.join("\n");
}

for (const [jsonPath, mdPath] of targets) {
  const doc = JSON.parse(readFileSync(jsonPath, "utf8"));
  const md = readFileSync(mdPath, "utf8");
  const begin = "<!-- legal:begin -->";
  const end = "<!-- legal:end -->";
  const i = md.indexOf(begin);
  const j = md.indexOf(end);
  if (i < 0 || j < i) throw new Error(`${mdPath}: 표시 구간이 없습니다.`);
  writeFileSync(mdPath, `${md.slice(0, i + begin.length)}\n\n${render(doc)}\n\n${md.slice(j)}`);
  console.log(`${mdPath} 갱신`);
}

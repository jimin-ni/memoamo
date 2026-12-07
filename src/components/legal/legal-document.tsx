// /terms 와 /privacy 가 쓰는 문서 화면. 본문(ko/en)은 src/lib/legal 의 JSON 에서 받고, 맨 밑에 수정 가능 안내를 붙인다.
import { BackButton } from "@/components/back-button";
import { T } from "@/components/t";
import { LEGAL_FOOTER, type Bilingual, type LegalDoc } from "@/lib/legal/types";

function Text({ text }: { text: Bilingual }) {
  return <T ko={text.ko} en={text.en} />;
}

export function LegalDocument({ doc }: { doc: LegalDoc }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-12">
      <BackButton />
      <article className="flex flex-col gap-6 rounded-sm border border-hairline bg-white p-8">
        <h1 className="text-[32px] leading-[1.2] font-medium text-ink">
          <Text text={doc.title} />
        </h1>
        {doc.intro.map((line) => (
          <p key={line.ko} className="text-sm leading-relaxed text-ink">
            <Text text={line} />
          </p>
        ))}
        {doc.sections.map((section) => (
          <section key={section.title.ko} className="flex flex-col gap-3">
            <h2 className="text-lg font-medium text-ink">
              <Text text={section.title} />
            </h2>
            {section.blocks.map((block, i) => {
              if ("p" in block) {
                return (
                  <p key={i} className="text-sm leading-relaxed text-ink">
                    <Text text={block.p} />
                  </p>
                );
              }
              if ("ul" in block) {
                return (
                  <ul key={i} className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink">
                    {block.ul.map((item) => (
                      <li key={item.ko}>
                        <Text text={item} />
                      </li>
                    ))}
                  </ul>
                );
              }
              return (
                <div key={i} className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm text-ink">
                    <thead>
                      <tr>
                        {block.table.head.map((cell) => (
                          <th key={cell.ko} className="border border-hairline bg-black/[0.03] p-2 font-medium">
                            <Text text={cell} />
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.table.rows.map((row) => (
                        <tr key={row[0].ko}>
                          {row.map((cell) => (
                            <td key={cell.ko} className="border border-hairline p-2 align-top leading-relaxed">
                              <Text text={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </section>
        ))}
        <p className="border-t border-hairline pt-4 text-sm font-medium text-ink">
          <Text text={LEGAL_FOOTER} />
        </p>
      </article>
    </main>
  );
}

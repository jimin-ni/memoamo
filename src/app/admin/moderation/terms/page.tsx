import { Suspense, type ReactNode } from "react";
import { T, TInput } from "@/components/t";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signInHomeHref } from "@/lib/next-path";
import { getViewer } from "@/lib/session";
import { readDictionary, summarize, type Dictionary } from "@/lib/moderation/dictionary-repo";
import { AddAllowForm, RemoveAllowButton } from "@/components/moderation/dictionary-controls";

// 판정 사전 관리 화면 (관리자 전용). 사전, 허용 목록, DB regex를 보고 허용 목록을 고친다.
// 단어는 서버에서 관리자 확인 뒤에만 그린다. 관리자가 아니면 데이터를 읽지 않는다.
type Tab = "terms" | "allow" | "patterns";
type Search = { tab?: string; q?: string; status?: string };

export default function AdminDictionaryPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Suspense fallback={<p className="text-sm text-ash"><T ko="불러오는 중..." en="Loading…" /></p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  const viewer = await getViewer();
  if (!viewer) redirect(signInHomeHref("/admin/moderation/terms"));
  if (viewer.role !== "admin") redirect("/");
  const dict = await readDictionary(viewer);
  if (!dict) redirect("/");

  const sp = await searchParams;
  const tab: Tab = sp.tab === "allow" || sp.tab === "patterns" ? sp.tab : "terms";
  const q = (sp.q ?? "").normalize("NFKC").toLowerCase().trim();
  const status = sp.status === "on" || sp.status === "off" ? sp.status : "all";
  const s = summarize(dict);

  const tabs: { key: Tab; label: ReactNode }[] = [
    { key: "terms", label: <T ko={`사전 ${s.terms} (켬 ${s.termsOn})`} en={`Dictionary ${s.terms} (on ${s.termsOn})`} /> },
    { key: "allow", label: <T ko={`허용 목록 ${s.allow}`} en={`Allow list ${s.allow}`} /> },
    { key: "patterns", label: <T ko={`DB regex ${s.patterns} (켬 ${s.patternsOn})`} en={`DB regex ${s.patterns} (on ${s.patternsOn})`} /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-xl font-medium text-ink">
          <T ko="판정 사전 (관리자)" en="Screening dictionary (admin)" />
        </h1>
        <Link href="/admin/moderation" className="text-xs text-ash underline">
          <T ko="메시지 검토로" en="Back to review" />
        </Link>
      </div>
      <p className="text-xs text-ash">
        <T ko="판정 서버는 켜진 단어와 regex, 허용 목록 전체를 5분마다 다시 읽어요." en="The screening server reloads enabled words, regexes and the whole allow list every 5 minutes." />
      </p>

      <nav className="flex gap-1 border-b border-hairline text-sm">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/admin/moderation/terms?tab=${t.key}`}
            className={`-mb-px border-b-2 px-3 py-1.5 ${t.key === tab ? "border-ink font-medium text-ink" : "border-transparent text-ash"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <form className="flex flex-wrap items-center gap-2 text-sm" action="/admin/moderation/terms">
        <input type="hidden" name="tab" value={tab} />
        <TInput
          name="q"
          defaultValue={sp.q ?? ""}
          ko="찾기"
          en="Search"
          className="w-48 rounded-sm border border-hairline bg-white px-2 py-1"
        />
        {tab !== "allow" && (
          <select name="status" defaultValue={status} aria-label="상태 · Status" className="rounded-sm border border-hairline bg-white px-2 py-1">
            {/* <option> 안에는 글만 둘 수 있어 두 언어를 함께 적는다 */}
            <option value="all">전체 · All</option>
            <option value="on">켬 · On</option>
            <option value="off">끔 · Off</option>
          </select>
        )}
        <button type="submit" className="rounded-sm border border-ink px-2 py-0.5 text-xs font-bold hover:bg-cream">
          <T ko="적용" en="Apply" />
        </button>
      </form>

      {tab === "terms" && <TermsTable dict={dict} q={q} status={status} />}
      {tab === "allow" && <AllowTable dict={dict} q={q} />}
      {tab === "patterns" && <PatternsTable dict={dict} q={q} status={status} />}
    </div>
  );
}

const TH = "border-b border-hairline px-2 py-1 text-left text-xs font-medium text-ash";
const TD = "border-b border-hairline px-2 py-1 align-top";

function matchStatus(enabled: boolean, status: string) {
  return status === "all" || (status === "on") === enabled;
}

function Count({ shown, total }: { shown: number; total: number }) {
  return (
    <p className="text-xs text-ash">
      {shown === total ? <T ko={`${total}개`} en={`${total}`} /> : <T ko={`${total}개 중 ${shown}개`} en={`${shown} of ${total}`} />}
    </p>
  );
}

function TermsTable({ dict, q, status }: { dict: Dictionary; q: string; status: string }) {
  const rows = dict.terms.filter(
    (t) => matchStatus(t.enabled, status) && (!q || t.term.toLowerCase().includes(q) || t.tag.includes(q) || t.source.toLowerCase().includes(q)),
  );
  return (
    <section className="flex flex-col gap-2">
      <Count shown={rows.length} total={dict.terms.length} />
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className={TH}>
              <T ko="단어" en="Word" />
            </th>
            <th className={TH}>
              <T ko="언어" en="Language" />
            </th>
            <th className={TH}>
              <T ko="근거" en="Reason" />
            </th>
            <th className={TH}>
              <T ko="출처" en="Source" />
            </th>
            <th className={TH}>
              <T ko="버전" en="Version" />
            </th>
            <th className={TH}>
              <T ko="상태" en="Status" />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className={t.enabled ? "" : "text-ash"}>
              <td className={`${TD} break-all`}>{t.term}</td>
              <td className={TD}>{t.lang}</td>
              <td className={TD}>{t.tag}</td>
              <td className={TD}>{t.source}</td>
              <td className={TD}>{t.version}</td>
              <td className={TD}>{t.enabled ? <T ko="켬" en="On" /> : <T ko="끔" en="Off" />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const dateFormat = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "numeric", day: "numeric", timeZone: "Asia/Seoul" });

function AllowTable({ dict, q }: { dict: Dictionary; q: string }) {
  const rows = dict.allowlist.filter((a) => !q || a.term.toLowerCase().includes(q) || (a.note ?? "").toLowerCase().includes(q));
  return (
    <section className="flex flex-col gap-3">
      <p className="text-xs text-ash">
        <T ko="허용 목록에 든 단어 안에서 걸린 일치는 판정에서 빠져요. 정상 단어가 잘못 걸릴 때 넣어요." en="Matches inside allow-listed words are ignored. Add words that get flagged by mistake." />
      </p>
      <AddAllowForm />
      <Count shown={rows.length} total={dict.allowlist.length} />
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className={TH}>
              <T ko="단어" en="Word" />
            </th>
            <th className={TH}>
              <T ko="메모" en="Note" />
            </th>
            <th className={TH}>
              <T ko="추가일" en="Added" />
            </th>
            <th className={TH} />
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className={`${TD} break-all`}>{a.term}</td>
              <td className={`${TD} text-ash`}>{a.note}</td>
              <td className={`${TD} whitespace-nowrap text-ash`}>{dateFormat.format(a.createdAt)}</td>
              <td className={`${TD} text-right`}>
                <RemoveAllowButton id={a.id} term={a.term} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function PatternsTable({ dict, q, status }: { dict: Dictionary; q: string; status: string }) {
  const rows = dict.patterns.filter(
    (p) => matchStatus(p.enabled, status) && (!q || p.name.toLowerCase().includes(q) || p.pattern.toLowerCase().includes(q)),
  );
  if (dict.patterns.length === 0) return (
      <p className="text-sm text-ash">
        <T ko="DB에 둔 regex가 아직 없어요." en="No regexes in the DB yet." />
      </p>
    );
  return (
    <section className="flex flex-col gap-2">
      <Count shown={rows.length} total={dict.patterns.length} />
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className={TH}>
              <T ko="이름" en="Name" />
            </th>
            <th className={TH}>regex</th>
            <th className={TH}>
              <T ko="버전" en="Version" />
            </th>
            <th className={TH}>
              <T ko="상태" en="Status" />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className={p.enabled ? "" : "text-ash"}>
              <td className={TD}>{p.name}</td>
              <td className={`${TD} break-all font-mono text-xs`}>{p.pattern}</td>
              <td className={TD}>{p.version}</td>
              <td className={TD}>{p.enabled ? <T ko="켬" en="On" /> : <T ko="끔" en="Off" />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

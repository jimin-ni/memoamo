// errorLog.analyze 의 분석: app_errors(0019, main 의 src/lib/qa/repo.ts 가 씀)를 묶음(fingerprint)별로 모으고, 규칙으로 원인과 제안을 붙여 app_error_proposals(0020) 에 쓴다.
// 이 에이전트는 제안만 한다. 코드, 설정, 다른 표는 고치지 않는다.
import type { Pool } from "pg";

// LLM 없이 규칙만 쓴다. 규칙에 걸리지 않는 묶음은 "unknown" 으로 남겨 사람이 스택을 읽게 한다.

export type ErrorSample = { name: string | null; message: string; frame: string | null };
type Match = RegExpMatchArray | null;
type Rule = {
  id: string;
  test: (e: ErrorSample) => Match;
  title: (m: Match, e: ErrorSample) => string;
  cause: (m: Match, e: ErrorSample) => string;
  proposal: (m: Match, e: ErrorSample) => string;
};

// 규칙은 위에서부터 처음 맞는 것 하나를 쓴다. m 은 메시지에 대한 정규식 결과 (test 가 맞았으므로 비어 있지 않다).
const RULES: Rule[] = [
  {
    id: "auth-schema",
    test: (e: ErrorSample) => e.message.match(/Database schema mismatch[\s\S]*?Missing tables\s+([^\n]+)/),
    title: () => "로그인 표가 DB 와 맞지 않음",
    cause: (m: Match) => `Better Auth 가 쓰는 표나 열이 이 DB 에 없습니다 (빠진 표: ${m![1].trim()}). 모든 화면의 세션 읽기가 실패합니다.`,
    proposal: () => "이 DB 가 맞는 DB 인지 먼저 확인합니다 (DATABASE_URL). 맞다면 npm run auth:migrate 로 로그인 표를 맞춥니다.",
  },
  {
    id: "missing-table",
    test: (e: ErrorSample) => e.message.match(/relation "([^"]+)" does not exist/),
    title: (m: Match) => `표 ${m![1]} 가 없음`,
    cause: (m: Match) => `코드가 읽는 표 ${m![1]} 가 이 DB 에 아직 없습니다. 그 표를 만드는 마이그레이션이 적용되지 않았을 가능성이 큽니다.`,
    proposal: () => "공유 DB 의 bubble_migrations 와 db/migrations/ 를 비교해 빠진 파일을 찾고, 팀에 알린 뒤 적용합니다. 표가 없을 때도 화면이 떠야 하면 읽는 쪽에서 빈 값으로 넘기는 방법도 있습니다 (repo.ts 의 listRoomShotTimes 처럼).",
  },
  {
    id: "missing-column",
    test: (e: ErrorSample) => e.message.match(/column "([^"]+)"(?: of relation "([^"]+)")? does not exist/),
    title: (m: Match) => `열 ${m![1]} 가 없음`,
    cause: (m: Match) => `코드가 쓰는 열 ${m![1]}${m![2] ? ` (${m![2]})` : ""} 가 DB 에 없습니다. src/lib/schema.ts 가 마이그레이션보다 앞서 있습니다.`,
    proposal: () => "해당 열을 추가하는 마이그레이션이 적용되었는지 확인합니다. schema.ts 를 먼저 합친 브랜치가 있는지도 봅니다.",
  },
  {
    id: "db-connection",
    test: (e: ErrorSample) => e.message.match(/ECONNREFUSED|ETIMEDOUT|Connection terminated|too many clients|remaining connection slots|timeout exceeded when trying to connect|self[- ]signed certificate/i),
    title: () => "DB 연결 실패",
    cause: () => "앱이 DB 에 연결하지 못했습니다. DB 가 멈췄거나, 연결 수 한도에 닿았거나, 접속 주소·인증서 설정이 틀렸을 수 있습니다.",
    proposal: () => "Render 대시보드에서 cmms-db-01 상태와 연결 수를 봅니다. 같은 시각에 여러 경로에서 함께 났다면 DB 쪽, 한 경로에서만 났다면 그 경로의 쿼리를 봅니다.",
  },
  {
    id: "chunk-load",
    test: (e: ErrorSample) => `${e.name} ${e.message}`.match(/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/),
    title: () => "배포 뒤 옛 화면 파일 요청",
    cause: () => "새 배포 뒤에도 브라우저가 옛 화면을 들고 있다가, 이제 없는 파일을 불러오려 했습니다.",
    proposal: () => "배포 직후에만 몰려 있으면 저절로 사라집니다. 계속 나면 이 오류에서 한 번 새로 고침하도록 오류 화면을 바꾸는 것을 검토합니다.",
  },
  {
    id: "hydration",
    test: (e: ErrorSample) => e.message.match(/Hydration failed|did not match|hydrat/i),
    title: () => "서버와 브라우저 화면 불일치",
    cause: () => "서버가 그린 화면과 브라우저가 처음 그린 화면이 다릅니다. 시각, 난수, 언어 설정, localStorage 값을 첫 그리기에서 읽으면 이렇게 됩니다.",
    proposal: (m: Match, e: ErrorSample) => `${e.frame ?? "해당 컴포넌트"} 에서 첫 그리기에 브라우저 전용 값을 읽는지 봅니다. 그런 값은 useEffect 뒤에 읽거나 서버에서 같은 값을 넘깁니다.`,
  },
  {
    id: "null-access",
    test: (e: ErrorSample) => e.message.match(/Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '([^']+)'\))?|undefined is not an object|null is not an object|is not a function|is not iterable/),
    title: (m: Match, e: ErrorSample) => `빈 값 접근${m![2] ? ` (.${m![2]})` : ""}${e.frame ? ` @ ${e.frame.split(" ").pop()}` : ""}`,
    cause: () => "코드가 있다고 여긴 값이 비어 있었습니다. 서버가 그 값을 보내지 않았거나, 아직 불러오기 전에 읽었을 수 있습니다.",
    proposal: (m: Match, e: ErrorSample) => `${e.frame ?? "스택 맨 위 앱 코드"} 에서 그 값이 어디서 오는지 따라갑니다. 비어 있을 수 있는 값이면 그 자리에서 빈 경우를 처리하고, 비면 안 되는 값이면 보내는 쪽을 고칩니다.`,
  },
  {
    id: "network",
    test: (e: ErrorSample) => e.message.match(/Failed to fetch|NetworkError|Load failed|fetch failed|ENOTFOUND|socket hang up/),
    title: () => "네트워크 요청 실패",
    cause: () => "앱 안 요청이나 외부 서비스 요청이 응답 없이 끊겼습니다.",
    proposal: () => "외부 서비스(YouTube, OpenAI 등)로 가는 요청이면 실패 시 빈 결과로 넘기는지 확인합니다. 사용자 연결 문제라면 한 사람에게 몰려 있는지 users 수를 봅니다.",
  },
  {
    id: "external-quota",
    test: (e: ErrorSample) => e.message.match(/quota|rate limit|429|quotaExceeded/i),
    title: () => "외부 서비스 한도 초과",
    cause: () => "외부 API 의 사용 한도에 닿았습니다.",
    proposal: () => "어느 API 인지 스택에서 찾고, 결과를 캐시하거나 호출 횟수를 줄입니다.",
  },
];

const UNKNOWN: Omit<Rule, "test"> = {
  id: "unknown",
  title: (m: Match, e: ErrorSample) => `${e.name ?? "Error"}: ${e.message.slice(0, 60)}`,
  cause: () => "알려진 규칙에 맞지 않습니다.",
  proposal: (m: Match, e: ErrorSample) => `${e.frame ?? "스택"} 를 사람이 읽고, 같은 모양이 또 나오면 error-log/analyze.ts 에 규칙을 더합니다.`,
};

// 스택 맨 위의 앱 코드 줄 (main 의 src/lib/qa/repo.ts 의 topAppFrame 과 같은 규칙. 고치면 둘 다 고친다)
export function topAppFrame(stack: string | null | undefined): string | null {
  if (!stack) return null;
  for (const line of stack.split("\n").slice(1, 40)) {
    if (!/\bat\b|@/.test(line) || /node_modules|next[\\/]dist|next_dist|react-dom|react_stack|<anonymous>|node:internal/.test(line)) continue;
    const fn = line.trim().match(/^at\s+(?:async\s+)?([^\s(]+)\s+\(/)?.[1] ?? "";
    const src = line.match(/((?:src|app)[\\/][^\s):?]+)/)?.[1];
    if (src) return `${fn ? `${fn} ` : ""}${src.replace(/\\/g, "/")}`;
    if (fn.length > 2) return fn;
  }
  return null;
}

export function classify(e: ErrorSample) {
  for (const rule of RULES) {
    const m = rule.test(e);
    if (m) return { rule: rule.id, title: rule.title(m, e), cause: rule.cause(m, e), proposal: rule.proposal(m, e) };
  }
  return { rule: UNKNOWN.id, title: UNKNOWN.title(null, e), cause: UNKNOWN.cause(null, e), proposal: UNKNOWN.proposal(null, e) };
}

// 화면 쪽 기록(client)이 서버 오류의 digest 를 들고 있으면 그 서버 오류의 묶음으로 센다.
// 서버 컴포넌트 오류는 브라우저에 "An error occurred in the Server Components render" 같은 가려진 메시지만 가므로,
// 원인은 서버 기록에 있고 화면 기록은 "사용자가 보았다"는 증거다.
const GROUPS_SQL = `
with recent as (
  select e.*, coalesce(s.fingerprint, e.fingerprint) as fp
  from app_errors e
  left join lateral (
    select fingerprint from app_errors s
    where e.source = 'client' and e.digest is not null and s.source = 'server' and s.digest = e.digest
    limit 1
  ) s on true
  where e.created_at > now() - make_interval(days => $1)
)
select
  fp as fingerprint,
  count(*)::int as occurrences,
  count(distinct user_id)::int as users,
  count(*) filter (where source = 'client')::int as seen_on_screen,
  min(created_at) as first_seen,
  max(created_at) as last_seen,
  (array_agg(distinct path) filter (where path is not null))[1:5] as paths,
  (array_agg(row_to_json(r) order by (source = 'server') desc, created_at desc))[1] as sample
from recent r
group by fp
order by count(*) desc
limit 200`;

// $13 text_source, $14 keepText: 이미 LLM 이 쓴 문장을 다시 부르지 않을 때 true. 그때는 횟수·시각·상태만 고친다.
const UPSERT_SQL = `
insert into app_error_proposals as p
  (fingerprint, rule, title, cause, proposal, sample_message, sample_frame, occurrences, users, paths, first_seen, last_seen, status, analyzed_at, text_source)
values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'open', now(), $13)
on conflict (fingerprint) do update set
  rule = case when $14::boolean then p.rule else excluded.rule end,
  title = case when $14::boolean then p.title else excluded.title end,
  cause = case when $14::boolean then p.cause else excluded.cause end,
  proposal = case when $14::boolean then p.proposal else excluded.proposal end,
  text_source = case when $14::boolean then p.text_source else excluded.text_source end,
  sample_message = excluded.sample_message, sample_frame = excluded.sample_frame,
  occurrences = excluded.occurrences, users = excluded.users, paths = excluded.paths,
  first_seen = least(p.first_seen, excluded.first_seen), last_seen = excluded.last_seen,
  -- 고쳤다고 표시한 뒤에 또 나면 다시 연다. 넘긴(dismissed) 것은 그대로 둔다.
  status = case when p.status = 'done' and excluded.last_seen > p.last_seen then 'open' else p.status end,
  analyzed_at = now()
returning (xmax = 0) as inserted, status`;

const EXISTING_SQL = `
select fingerprint, text_source, status, last_seen from app_error_proposals where fingerprint = any($1::text[])`;

type GroupRow = {
  fingerprint: string;
  occurrences: number;
  users: number;
  seen_on_screen: number;
  first_seen: Date;
  last_seen: Date;
  paths: string[] | null;
  sample: { name: string | null; message: string; stack: string | null };
};

type Existing = { text_source: "rule" | "llm"; status: string; last_seen: Date };

// LLM 에 보내는 것. 숫자·id·따옴표 값을 지운 메시지, 맨 위 앱 코드 줄, 주소, 횟수만 보낸다. 스택 원문은 보내지 않는다 (#152).
export type ExplainInput = {
  name: string | null;
  message: string;
  frame: string | null;
  paths: string[];
  occurrences: number;
  users: number;
  seenOnScreen: number;
};
export type Explanation = { title: string; cause: string; proposal: string };
export type Explain = (input: ExplainInput) => Promise<Explanation>;

// main 의 src/lib/qa/repo.ts normalizeMessage 와 같은 규칙. 고치면 둘 다 고친다.
export function normalizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\b[0-9a-f]{12,}\b/gi, "<hex>")
    .replace(/"[^"]{0,200}"|'[^']{0,200}'|`[^`]{0,200}`/g, "<str>")
    .replace(/\d+/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

export type AnalyzeOptions = {
  windowDays?: number;
  // 없으면 LLM 을 부르지 않는다 (규칙만).
  explain?: Explain;
  // 한 번 실행에서 LLM 을 부르는 최대 횟수. 넘친 묶음은 규칙 문장으로 두고 다음 실행에서 부른다.
  maxLlmCalls?: number;
};

// windowDays: 몇 일치 기록을 볼지.
export async function analyze(pool: Pool, { windowDays = 7, explain, maxLlmCalls = 10 }: AnalyzeOptions = {}) {
  const { rows } = await pool.query<GroupRow>(GROUPS_SQL, [windowDays]);
  const existing = new Map<string, Existing>();
  if (rows.length) {
    const ex = await pool.query<Existing & { fingerprint: string }>(EXISTING_SQL, [rows.map((g) => g.fingerprint)]);
    for (const r of ex.rows) existing.set(r.fingerprint, r);
  }
  let llmCalls = 0;
  let llmFailed = 0;
  const out = [];
  for (const g of rows) {
    const s = g.sample;
    const e = { name: s.name, message: s.message, frame: topAppFrame(s.stack) };
    const c = classify(e);
    let text = { title: c.title, cause: c.cause, proposal: c.proposal };
    let source: "rule" | "llm" = "rule";
    let keepText = false;

    if (c.rule === "unknown") {
      const prev = existing.get(g.fingerprint);
      const reopening = prev?.status === "done" && g.last_seen > prev.last_seen;
      if (prev?.text_source === "llm" && !reopening) {
        keepText = true;
      } else if (explain && llmCalls < maxLlmCalls) {
        llmCalls += 1;
        try {
          const x = await explain({
            name: e.name, message: normalizeMessage(e.message), frame: e.frame, paths: g.paths ?? [],
            occurrences: g.occurrences, users: g.users, seenOnScreen: g.seen_on_screen,
          });
          text = { title: x.title, cause: x.cause, proposal: x.proposal };
          source = "llm";
        } catch (err) {
          llmFailed += 1;
          console.error(`[errorLog.analyze] LLM 실패 ${g.fingerprint}:`, err instanceof Error ? err.message : err);
          // 실패하면 규칙 문장으로 두고 text_source 를 rule 로 남긴다. 다음 실행에서 다시 부른다.
        }
      }
      // 한도가 찼거나 실패한 묶음도 규칙 문장(rule)으로 남아 다음 실행에서 다시 부른다.
    }

    const res = await pool.query<{ inserted: boolean; status: string }>(UPSERT_SQL, [
      g.fingerprint, c.rule, text.title.slice(0, 200), text.cause, text.proposal,
      s.message.slice(0, 1000), e.frame, g.occurrences, g.users, g.paths ?? [], g.first_seen, g.last_seen,
      source, keepText,
    ]);
    out.push({
      fingerprint: g.fingerprint, rule: c.rule, title: text.title, textSource: keepText ? "llm" : source,
      occurrences: g.occurrences, users: g.users,
      seenOnScreen: g.seen_on_screen, paths: g.paths ?? [], isNew: res.rows[0].inserted, status: res.rows[0].status,
    });
  }
  return {
    windowDays, groups: out.length, newProposals: out.filter((x) => x.isNew).length,
    llmCalls, llmFailed, proposals: out,
  };
}

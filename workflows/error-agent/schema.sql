-- 오류 기록과 오류 분석 제안 (오류 에이전트, workflows/error-agent).
-- 시험 단계: 공유 DB 에 넣기 전까지 이 파일은 db/migrations/ 밖에 둔다 (npm run db:bubble 이 집어 가지 않게).
-- 확정되면 공유 DB 의 bubble_migrations 에서 다음 번호를 받아 db/migrations/00NN_app_errors.sql 로 옮긴다.

-- 1. 사용자에게 보인 오류 한 건에 한 줄. 앱이 쓴다 (src/lib/errors/repo.ts).
--    client: 화면의 오류 경계(error.tsx, global-error.tsx)가 보낸 것
--    server: Next 서버가 잡은 오류 (instrumentation.ts onRequestError)
--    path 는 쿼리 문자열을 뺀 주소. 헤더, 쿠키, 요청 본문은 남기지 않는다.
create table app_errors (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('client', 'server')),
  -- 같은 오류를 묶는 열쇠: 오류 이름 + 숫자·id 를 지운 메시지 + 맨 위 앱 코드 줄
  fingerprint text not null check (char_length(fingerprint) <= 64),
  -- 서버 오류와 그 오류를 화면에서 본 오류 경계를 잇는 값 (Next 가 붙인다)
  digest text check (char_length(digest) <= 100),
  name text check (char_length(name) <= 100),
  message text not null check (char_length(message) <= 1000),
  stack text check (char_length(stack) <= 4000),
  path text check (char_length(path) <= 300),
  -- server 만: render, route, action, proxy
  route_type text check (char_length(route_type) <= 20),
  user_id text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create index app_errors_created_idx on app_errors (created_at);
create index app_errors_fingerprint_idx on app_errors (fingerprint, created_at);

-- 2. 에이전트의 제안. 묶음(fingerprint) 하나에 한 줄. 에이전트는 이 표에만 쓰고 코드는 고치지 않는다.
--    status: open(새로 나옴), dismissed(사람이 넘김), done(사람이 고침). 고친 뒤 다시 나면 에이전트가 open 으로 되돌린다.
create table app_error_proposals (
  fingerprint text primary key,
  rule text not null,
  title text not null,
  cause text not null,
  proposal text not null,
  sample_message text not null,
  sample_frame text,
  occurrences integer not null,
  users integer not null,
  paths text[] not null default '{}',
  first_seen timestamptz not null,
  last_seen timestamptz not null,
  status text not null default 'open' check (status in ('open', 'dismissed', 'done')),
  analyzed_at timestamptz not null default now()
);

-- 0019: 사용자에게 보인 오류 기록 (QA). 앱이 쓴다 (src/lib/qa/repo.ts).
-- 분석과 제안은 Workflow 서비스의 errorLog.analyze 가 하고, 그 제안 표는 0020 (jimins-claude/feature-render-workflows) 에 있다.
--    client: 화면의 오류 경계(error.tsx, global-error.tsx)가 보낸 것 (POST /api/qa/errors)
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

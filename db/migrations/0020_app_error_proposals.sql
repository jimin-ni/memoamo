-- 0020: 오류 에이전트(errorLog.analyze)의 제안. 묶음(fingerprint) 하나에 한 줄.
-- 0019 의 app_errors 를 묶어서 쓴다. 에이전트는 이 표에만 쓰고 코드는 고치지 않는다.
-- 쓰기 계정 error_agent 의 권한은 docs/dev/error-log-agent.md 에 있다 (계정은 마이그레이션 밖에서 만든다).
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

-- 탈퇴 후 보관 정보. 경고나 제재 이력이 있는 계정만 탈퇴할 때 한 줄을 남기고, expires_at 이 지나면 지운다.
-- 기준 문서: docs/planning/12-ai-screening.md 16장, docs/planning/14-privacy-policy-draft.md 2장
-- 러너(scripts/db-migrate.mjs)가 파일 하나를 트랜잭션 하나로 실행하므로 begin/commit은 쓰지 않는다.
--
-- user 를 가리키는 외래키를 두지 않는다. 계정을 지우면 함께 지워지기 때문이다.
-- 이메일 원문, 닉네임, 글은 남기지 않는다. 이메일은 서버 비밀 키(MODERATION_EMAIL_HMAC_KEY)로 만든 확인용 값(HMAC-SHA256)만 둔다.

create table withdrawn_accounts (
  id uuid primary key default gen_random_uuid(),
  email_hmac text not null,
  -- 탈퇴 시점의 경고 횟수
  strike_count integer not null default 0 check (strike_count >= 0),
  -- 탈퇴 시점에 제재(차단) 기록이 한 번이라도 있었는지
  had_sanction boolean not null default false,
  withdrawn_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > withdrawn_at)
);

create index withdrawn_accounts_email_idx on withdrawn_accounts (email_hmac);
create index withdrawn_accounts_expires_idx on withdrawn_accounts (expires_at);

-- 트리 쪽지 AI 스크리닝 사후 재판정 표시 (2026-12-03, 윤 쪽). 번호 안내: #189
-- 0014(bubble_messages)와 같은 모양이다. 쪽지를 저장할 때 OpenAI 단계를 건너뛰었으면(호출 실패, 시간 초과 등)
-- 사전·regex 판정으로 공개하고 recheck_status를 'pending'으로 남긴다. 재판정 task(moderation.recheck)가 OpenAI 단계만 다시 한다.
-- 0013의 screen_status, screened_at, normalized_hash는 그대로다.
-- 러너(scripts/db-migrate.mjs)가 파일 하나를 트랜잭션 하나로 실행하므로 begin/commit은 쓰지 않는다.
--
-- 공유 DB라 기본값이 있는 칸만 더한다. 이 파일을 적용해도 예전 코드는 그대로 동작한다.
-- 방명록(heap_guestbook)은 이름 12자뿐이라 사전 판정으로 충분해 더하지 않는다.

alter table heap_notes
  -- 저장할 때의 OpenAI 단계 결과 (screen()의 openai 값). 이 파일 적용 전 쪽지는 null
  add column openai_status text,
  -- none: 재판정 대상 아님, pending: 대기, done: 끝남, failed: 여러 번 실패해 포기
  add column recheck_status text not null default 'none'
    check (recheck_status in ('none', 'pending', 'done', 'failed')),
  add column recheck_attempts integer not null default 0,
  add column rechecked_at timestamptz;

create index heap_notes_recheck_idx on heap_notes (created_at)
  where recheck_status = 'pending';

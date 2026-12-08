-- 0029: DAVID 방의 주소를 /room/dname 에서 /room/david 로 바꾼다 (slug 'dname' -> 'david').
-- 방 사진, 방문 기록, 방명록, 쪽지는 방 id(uuid)에 붙어 있어 그대로 따라온다. 옛 주소는 next.config.ts 가 새 주소로 보낸다.
-- 시드 파일(public/heap/rooms/david, public/heap/shots/david.webp, index.json)도 같은 커밋에서 옮겼다.
-- 러너(scripts/db-migrate.mjs)가 파일 하나를 트랜잭션 하나로 실행하므로 begin/commit은 쓰지 않는다.
-- dname 방이 없거나 david 가 이미 있으면 실패해 아무것도 바뀌지 않는다.
do $$
begin
  if exists (select 1 from heap_rooms where slug = 'david') then
    raise exception 'david 주소를 쓰는 방이 이미 있습니다.';
  end if;
  update heap_rooms set slug = 'david', updated_at = now() where slug = 'dname';
  if not found then
    raise exception 'dname 방이 없습니다.';
  end if;
end $$;

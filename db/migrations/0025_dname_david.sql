-- 0025: 디네임 방(dname)의 방 이름과 방 주인(크리에이터) 계정 이름을 DAVID 로, 방 소개를 '-' 로 바꾼다 (2026-12-03).
-- 방 주소(slug 'dname')와 방 주인은 그대로 둔다. 시드 파일(public/heap/rooms/index.json, dname/creator.json)도 같은 커밋에서 고쳤다.
-- 러너(scripts/db-migrate.mjs)가 파일 하나를 트랜잭션 하나로 실행하므로 begin/commit은 쓰지 않는다.
-- 방이 없으면 실패해 아무것도 바뀌지 않는다. 다시 실행해도 결과가 같다.
do $$
declare
  owner text;
begin
  select creator_id into owner from heap_rooms where slug = 'dname' for update;
  if owner is null then
    raise exception 'dname 방이 없습니다.';
  end if;

  update heap_rooms set name = 'DAVID', blurb = '-', updated_at = now() where slug = 'dname';
  update "user" set name = 'DAVID', "updatedAt" = now() where id = owner;
end $$;

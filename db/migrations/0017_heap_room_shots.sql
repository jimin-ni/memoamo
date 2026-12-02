-- 방 사진 (방 이동 창의 방 카드 위쪽 그림). 방 주인이 꾸미기를 저장하고 방으로 돌아오면
-- 방 화면이 점심(NOON) 빛으로 한 장 찍어 올린다 (heap-room.tsx 의 heap:shot, actions.ts 의 saveRoomShotAction).
-- 방마다 한 장만 둔다. 사진이 없는 방은 public/heap/shots/<slug>.webp (처음 일괄 촬영본)을 쓴다.
create table if not exists heap_room_shots (
  room_id uuid primary key references heap_rooms(id) on delete cascade,
  image bytea not null,
  mime text not null default 'image/webp',
  updated_at timestamptz not null default now()
);

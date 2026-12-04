-- 방 이동 창의 폴라로이드에 보이는 쇼츠 한 편 (방마다 한 줄). 그 방의 가장 최근 쇼츠의 썸네일, 제목, 올린 날짜, 조회수.
-- 한 달에 한 번만 다시 고른다: month(한국 시간 'YYYY-MM')가 이번 달이 아니면 방 화면을 열 때 새로 고르고 조회수를 YouTube 에서 다시 읽는다
-- (repo.ts 의 getFeaturedShort). 표가 없으면 매번 heap_reels 에서 고르고 조회수는 DB 값을 쓴다.
create table if not exists heap_room_featured_short (
  room_id uuid primary key references heap_rooms(id) on delete cascade,
  external_id text not null,
  title text not null default '',
  thumbnail_url text,
  published_at timestamptz,
  view_count bigint,
  month text not null,
  updated_at timestamptz not null default now()
);

-- 0023: 채널·영상·출처의 플랫폼에서 instagram, tiktok 을 뺀다 (#173).
-- 유튜브 썸네일은 출처 표시와 함께만 쓸 수 있고, 인스타그램·틱톡은 크리에이터 연결 없이 약관대로 썸네일을 받을 길이 없다.
-- 적용 전 공유 DB에 instagram, tiktok 줄은 없었다 (heap_reels, heap_creator_channels, heap_sources 모두 0줄, 2026-12-02 확인).
-- 그런 줄이 생겼다면 add constraint 가 실패해 전체가 취소된다. 줄을 지우지 않는다.
-- 이름은 Postgres 기본 규칙(테이블_컬럼_check)이다. 없는 이름이면 이 문장이 실패해 전체가 취소된다.
-- heap_reels 의 'x' 는 0008 에서 더한 그대로 둔다.

alter table heap_creator_channels drop constraint heap_creator_channels_platform_check;
alter table heap_creator_channels add constraint heap_creator_channels_platform_check
  check (platform in ('youtube', 'chzzk', 'twitch', 'soop'));

alter table heap_reels drop constraint heap_reels_platform_check;
alter table heap_reels add constraint heap_reels_platform_check
  check (platform in ('youtube', 'chzzk', 'twitch', 'soop', 'x'));

-- heap_sources 는 0022 (yoon-claude/polaroid-sources, 공유 DB에는 적용됨)가 만든다. 그 파일이 아직 main 에 없을 수 있어
-- 표가 있을 때만 바꾼다.
do $$
begin
  if to_regclass('heap_sources') is not null then
    alter table heap_sources drop constraint heap_sources_platform_check;
    alter table heap_sources add constraint heap_sources_platform_check
      check (platform in ('youtube', 'chzzk', 'twitch', 'soop'));
  end if;
end $$;

-- 0024: 러브쑤 방(lovesoo)의 링크 모음(노트북의 fn.links)에서 틱톡과 인스타그램 줄을 뺀다 (2026-12-03).
-- 0023 에서 플랫폼 목록에서 인스타그램·틱톡을 뺀 것과 맞춘다. 다른 줄과 순서는 그대로 둔다.
-- 시드 파일(public/heap/rooms/lovesoo/layout.json, creator.json)도 같은 커밋에서 고쳤다.
-- 러너(scripts/db-migrate.mjs)가 파일 하나를 트랜잭션 하나로 실행하므로 begin/commit은 쓰지 않는다.
-- 다시 실행해도 결과가 같다 (뺄 줄이 없으면 그대로 남는다).
update heap_rooms
set
  layout = jsonb_set(
    layout,
    '{items}',
    (
      select jsonb_agg(
        case
          when item -> 'fn' ->> 'kind' = 'pc' and jsonb_typeof(item -> 'fn' -> 'links') = 'array' then
            jsonb_set(
              item,
              '{fn,links}',
              coalesce(
                (
                  select jsonb_agg(link order by pos)
                  from jsonb_array_elements(item -> 'fn' -> 'links') with ordinality as l(link, pos)
                  where coalesce(link ->> 'url', '') !~* '^https?://([a-z0-9-]+\.)*(tiktok|instagram)\.com(/|$)'
                ),
                '[]'::jsonb
              )
            )
          else item
        end
        order by n
      )
      from jsonb_array_elements(layout -> 'items') with ordinality as t(item, n)
    )
  ),
  updated_at = now()
where slug = 'lovesoo' and jsonb_typeof(layout -> 'items') = 'array' and jsonb_array_length(layout -> 'items') > 0;

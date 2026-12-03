-- 결제: 주문과 거래, 산 것의 효과 (2026-12-03, 윤 쪽). 번호 안내: #189
-- 결제 팝업(#187, #188)의 상품: EXTRA NOTES, HYPE NOTE, HYPE ENTRY, EXTEND LIMIT, 유료 3D 가구.
-- 주문(payment_orders)은 "무엇을 샀나", 거래(payment_transactions)는 "돈이 어떻게 오갔나"다. 한 주문에 결제 한 번과 환불 여러 번이 붙을 수 있다.
-- 산 것의 효과: 유료 가구와 EXTRA NOTES 는 주문에서 읽는다. EXTEND LIMIT 는 남은 횟수(payment_credits)가 쓸 때마다 줄어든다.
-- HYPE 는 대상 줄에 표시를 남긴다 (hyped_at).
-- 러너(scripts/db-migrate.mjs)가 파일 하나를 트랜잭션 하나로 실행하므로 begin/commit은 쓰지 않는다.
--
-- 공유 DB라 새 표와 null 칸만 더하고, 방명록 이름 한도는 넓히기만 한다. 이 파일을 적용해도 예전 코드는 그대로 동작한다.

-- 주문. 금액은 센트 단위 정수 (부동소수 오차를 피한다).
-- user_id: 계정을 지워도 환불과 정산을 위해 주문은 남긴다 (set null).
-- target_id: HYPE 가 붙는 쪽지(heap_notes) 또는 방명록 줄(heap_guestbook)의 id. 두 표를 가리키므로 외래 키를 걸지 않는다.
-- asset_id: 유료 가구의 카탈로그 id (public/heap/models/catalogue.json 의 premium 가구). 카탈로그는 파일이라 외래 키가 없다.
create table payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id text references "user"(id) on delete set null,
  product text not null
    check (product in ('extra_notes', 'hype_note', 'hype_entry', 'extend_limit', 'asset')),
  room_id uuid references heap_rooms(id) on delete set null,
  target_id uuid,
  asset_id text,
  quantity integer not null default 1 check (quantity > 0),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  -- pending: 결제 전, paid: 결제됨, failed: 결제 실패, cancelled: 결제 전에 그만둠, refunded: 전액 환불, partially_refunded: 일부 환불
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  check (product <> 'asset' or asset_id is not null),
  check (product not in ('hype_note', 'hype_entry') or target_id is not null)
);

create index payment_orders_user_idx on payment_orders (user_id, created_at desc);
-- 산 것 찾기: 이 사람이 산 가구, 오늘의 EXTRA NOTES
create index payment_orders_paid_idx on payment_orders (user_id, product)
  where status in ('paid', 'partially_refunded');

-- 거래. 결제사와 오간 돈 한 번이 한 줄이다 (결제 charge, 환불 refund).
-- provider_ref: 결제사 쪽 id (PayPal 의 capture id, refund id). 같은 알림이 두 번 와도 한 줄만 남도록 unique.
-- 결제사의 원문 응답은 남기지 않는다 (개인 정보가 섞일 수 있다).
create table payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references payment_orders(id) on delete restrict,
  kind text not null check (kind in ('charge', 'refund')),
  provider text not null check (provider in ('paypal', 'test')),
  provider_ref text,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  -- 환불 사유 (refund 만)
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_ref)
);

create index payment_transactions_order_idx on payment_transactions (order_id, created_at);

-- 남은 횟수. EXTEND LIMIT 처럼 한 번 사면 여러 번 쓰고, 쓸 때마다 하나씩 줄어드는 상품 (사람과 상품마다 한 줄).
-- 결제가 끝나면 주문의 quantity × 한 번에 주는 횟수(payment/policy.ts 의 extendUsesPerPurchase)만큼 더하고, 긴 글 하나에 하나 줄인다.
-- 줄이기는 remaining > 0 일 때만 한다 (payment/credits-repo.ts). 환불하면 남은 만큼 뺀다.
create table payment_credits (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  product text not null check (product in ('extend_limit')),
  remaining integer not null default 0 check (remaining >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, product)
);

-- HYPE NOTE, HYPE ENTRY: 반짝이게 된 시각. null 이면 HYPE 없음
alter table heap_notes add column hyped_at timestamptz;
alter table heap_guestbook add column hyped_at timestamptz;

-- EXTEND LIMIT: 긴 글은 기본 한도의 두 배까지. 기본 한도를 넘긴 글에 횟수를 쓰는 규칙은 서버 코드가 지킨다.
--   방명록 이름 12 -> 24자
--   트리 쪽지 본문 200자 8줄 -> 400자 16줄 (줄바꿈 15개)
--   버블 메시지는 바꾸지 않는다: 구독자 200 -> 400자가 이미 DB 의 500자 안이고, 방 주인(500자)은 늘지 않는다
alter table heap_guestbook drop constraint heap_guestbook_name_check;
alter table heap_guestbook add constraint heap_guestbook_name_check
  check (char_length(name) between 1 and 24);
alter table heap_notes drop constraint heap_notes_body_check;
alter table heap_notes add constraint heap_notes_body_check check (
  char_length(body) between 1 and 400
  and char_length(body) - char_length(replace(body, E'\n', '')) <= 15
);

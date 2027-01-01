# 마이그레이션 목록과 주의 사항

- 기준: `main` 42b5757 (2026-12-07) + 이 브랜치의 `0028`. 파일은 `db/migrations/`, 실행은 `npm run db:bubble` (`scripts/db-migrate.mjs`).
- 러너는 파일 이름 순서대로, 적용하지 않은 것만 실행합니다. 파일 하나가 트랜잭션 하나이고, 기록은 `bubble_migrations`에 남습니다. 파일 안에 `begin`/`commit`을 쓰지 않습니다.
- Better Auth 테이블(`user`, `session` 등)은 여기 없고 `npm run auth:migrate`로 만듭니다.

## 주의 (공유 DB)

1. **번호는 쓰기 전에 이슈로 알립니다.** DB가 하나라서 두 사람이 같은 번호를 쓰면 한쪽이 적용되지 않거나 순서가 꼬입니다. 0005는 번호를 바로잡은 전례가 있습니다 (`0006` 참고).
2. **이미 있는 파일은 고치지 않고 새 번호로 추가합니다.** 이미 적용된 파일을 고쳐도 다시 실행되지 않습니다.
3. **브랜치에만 있는 번호가 있습니다.** `0026_heap_note_recheck.sql`, `0027_payments.sql`은 `yoon-claude/payment-cleanup`에 있고 `main`에는 없습니다. 이 둘이 병합되기 전에 다른 `0026`, `0027`을 만들지 않습니다.
4. **`0022`는 비어 있습니다** (파일 없음). 러너는 번호가 건너뛰어도 문제없이 돕니다.
5. **적용하면 팀원에게 알립니다.** 스키마가 바뀌면 `src/lib/schema.ts`도 맞추고, 각자 `npm run db:bubble`을 돌려야 합니다.
6. **데이터를 가정하는 파일이 있습니다.** `0010`(lovesoo 방과 계정), `0025`(dname 방), `0029`(dname → david)는 해당 방이 없으면 실패하고 전체가 취소됩니다. 새 DB에서는 `npm run heap:seed` 등으로 방을 먼저 넣어야 합니다. 일회용 DB로 전체를 돌릴 때도 같습니다.
7. **삭제가 따라가는 외래키.** 사용자를 지우면 대부분의 표가 `on delete cascade`로 함께 지워집니다 (일부는 `set null`). 새 표에 사용자 외래키를 넣을 때는 계정 삭제(`docs/dev/withdrawal.md`)에서 어떻게 되는지 정하세요. 탈퇴 후에도 남겨야 하는 표(`0028`)는 사용자 외래키를 두지 않습니다.
8. **적용 전 확인.** 제약을 바꾸는 파일(`0023`처럼)은 기존 데이터가 새 제약에 걸리면 실패하고 전체가 취소됩니다. 공유 DB의 데이터를 먼저 세어 보세요.

## 목록

| 번호 | 파일 | 내용 |
|---|---|---|
| 0001 | `0001_bubble.sql` | 1:1 테이블 (0002에서 삭제) |
| 0002 | `0002_bubble_rooms.sql` | `bubble_rooms`, `bubble_members`, `bubble_messages` |
| 0003 | `0003_creator_profiles.sql` | `creator_profiles.persona` |
| 0004 | `0004_creator_talk.sql` | 크리에이터 톡 표 (`creator_chats` 등, 지금은 `FEATURE_ON`으로 막힘) |
| 0005 | `0005_sicham.sql` | 시참 (2026-11-13 폐기, 테이블만 남음) |
| 0006 | `0006_creator_avatars.sql` | `creator_avatars` |
| 0007 | `0007_heap_rooms.sql` | 힙 미니룸 표 |
| 0008 | `0008_heap_notes_audit.sql` | 힙 보안 감사 후속, 실패 시도 제한, X 플랫폼, 방문 통계, 쪽지 |
| 0009 | `0009_heap_note_style.sql` | 쪽지 글 스타일 (글자 크기, 장식, 색, 작성자 이름) |
| 0010 | `0010_lovesoo_concept2_owner.sql` | lovesoo 방을 시안 2 배치로, 방 주인 계정 이동 (데이터 의존) |
| 0011 | `0011_moderation.sql` | AI 스크리닝: 판정·경고·차단 표, 버블 메시지 판정 칸 |
| 0012 | `0012_heap_reel_uploader.sql` | 힙 영상을 올린 채널 이름 |
| 0013 | `0013_heap_screening.sql` | 쪽지·방명록 스크리닝 연결, 개인 차단(`heap_blocks`) |
| 0014 | `0014_bubble_recheck.sql` | 사후 재판정 표시 (Render Workflows) |
| 0015 | `0015_bubble_reply.sql` | 버블 인용 답장 `reply_to_id` |
| 0016 | `0016_block_source.sql` | 차단을 건 자리와 글 앞부분 (마이페이지 BLOCKED) |
| 0017 | `0017_heap_room_shots.sql` | 방 사진 `heap_room_shots` |
| 0018 | `0018_heap_room_featured_short.sql` | 방 카드에 보이는 쇼츠 한 편 |
| 0019 | `0019_app_errors.sql` | 사용자에게 보인 오류 기록 (QA) |
| 0020 | `0020_app_error_proposals.sql` | 오류 에이전트 제안 |
| 0021 | `0021_app_error_proposal_source.sql` | 제안 문장의 출처 (`rule`, `llm`) |
| 0022 | (없음) | 번호만 비어 있음 |
| 0023 | `0023_youtube_only_platforms.sql` | 채널·영상·출처 플랫폼에서 instagram, tiktok 제거 (#173) |
| 0024 | `0024_lovesoo_drop_social_links.sql` | lovesoo 링크 모음에서 틱톡·인스타그램 제거 |
| 0025 | `0025_dname_david.sql` | dname 방 이름과 방 주인 이름 변경 (데이터 의존) |
| 0026 | `0026_heap_note_recheck.sql` | **`yoon-claude/payment-cleanup`에만 있음.** 쪽지 재판정 칸 |
| 0027 | `0027_payments.sql` | **`yoon-claude/payment-cleanup`에만 있음.** 결제 표 |
| 0028 | `0028_withdrawn_accounts.sql` | 탈퇴 후 보관 정보 (이 브랜치) |
| 0029 | `0029_dname_slug_david.sql` | dname 방 주소를 david 로 변경 (데이터 의존, 옛 주소는 `next.config.ts`가 새 주소로 보냄) |

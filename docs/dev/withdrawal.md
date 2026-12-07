# 탈퇴 및 계정 삭제 개발 메모

- 상태: 구현됨, 브랜치 `jimins-claude/legal-docs-withdrawal` (2026-12-07). 머지 전.
- 규칙의 기준: `docs/planning/12-ai-screening.md` 16장. 문구 기준: `docs/planning/14-privacy-policy-draft.md`.

## 흐름

1. 마이페이지(로그아웃 옆) "탈퇴 및 계정 삭제" 단추 → `previewAccountDeletionAction`이 경고·제재 이력과 방 유무를 알려 줌
2. 안내창 1: "정말로 삭제할까요", 되돌릴 수 없음, 방이 있으면 방과 방의 쪽지·방명록도 삭제됨
3. 이력이 있으면 안내창 2: 탈퇴 후 90일(약 13주) 보관되는 정보 안내
4. 마지막 안내창(이력 없으면 1, 있으면 2)에서 **비밀번호를 다시 입력**하고 삭제 단추를 누른다
5. `deleteAccountAction(password, acknowledgedRetention)` → Better Auth `verifyPassword`로 확인 → 한 트랜잭션에서 사용자 잠금 → 보관 행 기록 → 만료 행 정리 → 사용자 삭제(외래키 `on delete cascade`로 글, 방, 세션 삭제) → 로그아웃 후 첫 화면

## 파일

| 파일 | 하는 일 |
|---|---|
| `db/migrations/0028_withdrawn_accounts.sql` | 보관 표. 사용자 외래키 없음 |
| `src/lib/withdrawal/policy.ts` | 보관 일수(90). 화면의 "N주" 계산 |
| `src/lib/withdrawal/email.ts` | 이메일 정규화(Gmail 점·`+` 제거)와 HMAC-SHA256 |
| `src/lib/withdrawal/repo.ts` | 미리보기와 삭제 트랜잭션 |
| `src/lib/withdrawal/actions.ts` | 서버 액션. 로그인, 관리자 제외, 비밀번호 확인, 오류 변환 |
| `src/lib/withdrawal/password.ts` | 비밀번호 틀림 횟수 제한 (사용자당 10분에 5회, 서버 메모리) |
| `src/components/mypage/delete-account.tsx` | 단추와 안내창 |
| `scripts/withdrawn-purge.mjs` | 만료 행 정리 (`npm run withdrawn:purge`, `--dry-run`) |

## 지킬 것

- 경고·제재 이력이 있는 계정은 서버가 `acknowledgedRetention` 없이는 거절한다.
- 관리자 계정은 이 화면으로 삭제할 수 없다 (서버도 거절).
- 비밀번호가 틀리면 지우지 않는다. 사용자당 10분에 5회 틀리면 맞는 비밀번호도 10분 동안 거절한다. 횟수는 서버 메모리에 있어 서버가 다시 뜨면 비워지고, 서버가 여러 대면 대마다 따로 센다.
- `MODERATION_EMAIL_HMAC_KEY`가 없으면 삭제는 하되 보관은 하지 않는다. Render 환경 변수에 넣어야 한다.
- 보관 일수는 `policy.ts`에서만 바꾼다. 바꾸면 14 문서의 본문(`privacy.json`)의 "90일(약 13주)"도 함께 바꾼다.

## 아직 없는 것

- 이메일이 아닌 방식(소셜 로그인 등)으로 만든 계정의 본인 확인. 지금은 이메일·비밀번호 가입만 있어 필요 없다.
- 같은 이메일로 다시 가입할 때 `withdrawn_accounts`를 확인해 이어받는 코드
- 만료 행 정리의 정기 실행 (Render Cron Job)

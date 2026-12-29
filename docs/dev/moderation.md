# AI 스크리닝 개발 문서 (코드 구조와 흐름)

- 규칙의 기준: `docs/planning/12-ai-screening.md` (무엇을 어떻게 판정하고 처리하는지). 이 문서는 **그 규칙이 어느 코드에 어떻게 들어 있는지**만 적습니다. 둘이 어긋나면 12 문서가 이깁니다.
- 한국어 보강 작업 지시서: `docs/dev/moderation-korean.md` (구현 전)
- 사후 재판정(Render Workflows): 설계 `docs/planning/16-render-workflows.md`, 작업 목록 `docs/dev/render-workflows.md`
- 마지막 확인: 2026-12-02, 브랜치 `jimins-claude/feature-render-workflows` (main 머지, 재판정 1~8단계)
- 위 브랜치는 2026-12-04에 `main`에 병합 (#198).
- 2026-12-07 대조: 이 문서가 적은 파일 경로와 함수·상수 이름이 모두 코드에 있음을 확인했다. 동작 설명(수치, 흐름)은 다시 대조하지 않았다.

## 1. 표면과 담당

| 표면 | 판정 연결 | 저장 | 화면 | 마이그레이션 | 담당 |
|---|---|---|---|---|---|
| 버블 채팅 (`chat`) | `src/lib/bubble/actions.ts` 전송 | `moderation/repo.ts` `saveChatMessage` | `components/bubble/*`, `components/moderation/chat-moderation.tsx` | `0011` | 본인 |
| 쪽지 (`note`) | `src/lib/heap/actions.ts` `screenForHeap` → `addNoteAction` | `heap/notes-repo.ts` | 힙 방 엔진 패널 | `0013` | 힙 담당 |
| 방명록 (`guestbook`) | 같은 `screenForHeap` → `addGuestbookAction` | `heap/repo.ts` | 힙 방 엔진 패널 | `0013` | 힙 담당 |
| 닉네임 (`nickname`) | `api/signup/nickname` → `moderation/nickname.ts` | 저장 안 함 (판정만) | `onboarding-c/login-popup.tsx` (`signup/use-signup.ts`) | 없음 | 본인 |
| 사후 재판정 (버블) | Render Workflow `moderation.recheck` | `moderation/persist.ts` `recheckChatMessage` | 폴링으로 반영 | `0014` | 본인 |

## 2. 파일 지도

### 2-1. 판정 (순수 모듈, DB 없음)

| 파일 | 하는 일 | 테스트 |
|---|---|---|
| `moderation/policy.ts` | 모든 숫자와 문구: OpenAI 모델·시간 제한·상한·차단기, 카테고리 기준값, 경고 3회, 도배 방지, 관리자 연락처 | |
| `moderation/normalize.ts` | 소문자, 전각→반각, 구분자 제거, 반복 축약, 숫자·기호 치환 → `{text, tokens, squeezedTokens, compact}` | `moderation.test.ts` |
| `moderation/lexicon.ts` | 사전 구조 만들기(`buildLexicon`)와 비교(`matchLexicon`) | 〃 |
| `moderation/evasion.ts` | 우회 표기: 기호로 쪼갠 단어, `*`·`#`로 가린 단어, 여러 메시지로 나눠 보낸 단어 | `evasion.test.ts` |
| `moderation/patterns.ts` | 코드에 둔 욕설·위협 regex | 〃 |
| `moderation/contact.ts` | 연락처(전화, 이메일, 메신저 ID)와 링크 수 | 〃 |
| `moderation/openai.ts` | OpenAI Moderation `fetch`. 사용자당 상한, 장애 차단기(프로세스 메모리) | 〃 |
| `moderation/screen.ts` | **판정 함수 하나** `screen(input, deps)`. 싼 것부터: 사전 → regex → 우회 표기 → 연락처 → OpenAI → 결정. 함께 걸렸을 때의 우선순위는 3-1-1 | 〃, `eval.live.test.ts` |

- 이 파일들은 `server-only`, `@/` 별칭, DB를 쓰지 않습니다. 그래서 Render Workflow도 그대로 import합니다. 이 성질을 깨면 Workflow 빌드가 깨집니다.

### 2-2. 저장 (DB)

| 파일 | 하는 일 | 누가 쓰나 |
|---|---|---|
| `moderation/persist.ts` | 판정 결과 반영: `planScreen`(결과 → 저장 계획), `recordScreenEvent`(판정 기록 + 경고 + 자동 차단), `applyAutoBlock`, `takeDownPosts`, `lockUser`, `countStrikes`, 사전 읽기 `loadScreenLists`, 재판정 `needsRecheck`, `recheckChatMessage` | 웹 서비스, Render Workflow |
| `moderation/repo.ts` | 웹 서비스 전용 저장 계층: 쓰기 가능 확인, 도배 방지, 채팅 저장, 신고, 차단, 검토, 재검토 요청, 원문 열람 기록. `persist.ts`의 함수를 같은 이름으로 다시 내보냄 | 웹 서비스 |
| `moderation/server.ts` | `screenText()`: 사전을 메모리에 5분 캐시하고 `screen()`에 OpenAI를 붙임. 개발 로그 | 웹 서비스 |
| `moderation/dictionary-repo.ts`, `dictionary-actions.ts` | 관리자 사전 화면: 사전 읽기, 허용 목록 추가·삭제 | `/admin/moderation/terms` |
| `moderation/actions.ts` | Server Actions: 신고, 크리에이터 차단, 원문 보기, 재검토 요청, 판정·제재 결정 | 버블, 검토 화면 |
| `moderation/notice.ts` | 저장 결과 → 작성자 안내창 문구 | 버블 |
| `moderation/nickname.ts` | 닉네임 판정 (저장 없음), 요청자 키 | 가입 API |
| `heap/screen-view.ts` | 쪽지·방명록 상태를 보는 사람별로 `hide/removed/own/plain`으로 | 힙 |
| `heap/moderation-actions.ts` | 쪽지·방명록 신고, 작성자 차단, 원문 보기, 개인 숨기기 | 힙 |

### 2-3. 화면

| 경로 | 파일 | 누가 |
|---|---|---|
| `/admin/moderation` | `app/admin/moderation/page.tsx`, `components/moderation/review-board.tsx`, `review-controls.tsx` | 관리자: 전체 검토, 자해 원문, 전체 차단 |
| `/admin/moderation/terms` | `app/admin/moderation/terms/page.tsx`, `components/moderation/dictionary-controls.tsx` | 관리자: 사전 보기, 허용 목록 |
| `/creator/moderation` | `app/creator/moderation/page.tsx` | 방 주인: 내 방 범위 검토, 크리에이터 차단 |
| 버블 안 | `components/moderation/chat-moderation.tsx` | 신고, 차단, 삭제 문구, 원문 보기 |

### 2-4. 데이터

| 테이블·열 | 마이그레이션 | 내용 |
|---|---|---|
| `bubble_messages.screen_status`, `screened_at`, `status_changed_at`, `normalized_hash` | `0011` | 판정 상태와 폴링 기준점 |
| `moderation_events` | `0011` | 글 하나에 기록 하나 (`unique(surface, target_id)`) |
| `sanctions`, `sanction_appeals` | `0011` | 자동·크리에이터·전체 차단과 재검토 요청 |
| `moderation_terms`, `moderation_allowlist`, `moderation_patterns` | `0011` | 사전, 허용 목록, DB regex |
| `moderation_access_log`, `user_age_checks` | `0011` | 원문 열람 기록, 14세 확인 |
| `heap_notes.screen_status` 등, `heap_guestbook.screen_status` 등 | `0013` | 쪽지·방명록 판정 상태 |
| `heap_blocks` | `0013` | 개인 숨기기 (보는 사람 기준으로 특정 작성자 글을 안 보이게) |
| `bubble_messages.openai_status`, `recheck_status`, `recheck_attempts`, `rechecked_at` | `0014` (2026-12-02 공유 DB 적용) | 사후 재판정 표시 |

## 3. 흐름

### 3-1. 버블 전송 (동기 판정)

```mermaid
sequenceDiagram
  participant U as 작성자
  participant A as bubble/actions.ts
  participant R as moderation/repo.ts
  participant S as server.ts → screen.ts
  participant O as OpenAI
  participant P as persist.ts
  participant DB as 공유 DB
  U->>A: 전송
  A->>R: getWriteBlock (14세, 차단) — 방 주인·관리자는 건너뜀
  A->>A: 글자 수, 전송 간격·개수 (bubble/policy.ts)
  A->>R: chatPreScreenBlock (같은 글 반복, 위반 직후 대기)
  A->>S: screenText
  A->>R: recentChatTexts (60초 안의 내 공개 글)
  S->>S: 정규화 → 사전 → regex → 우회 표기 → 연락처
  S->>O: (앞에서 안 걸렸을 때만) Moderation
  O-->>S: 카테고리 점수 / 실패면 통과
  S-->>A: ScreenResult
  A->>R: saveChatMessage
  R->>P: planScreen → INSERT → recordScreenEvent (한 트랜잭션, 사용자 잠금)
  P->>DB: 기록, 경고, 3회면 자동 차단 + 예전 글 내림
  A-->>U: 안내창 (published / blocked n/3 / contact_first / hold_*)
```

### 3-1-1. 여러 신호가 함께 걸렸을 때

| 함께 걸린 것 | 결과 | OpenAI |
|---|---|---|
| 사전 + 자해 문장 틀(`findSelfHarm`) | `hold_self_harm` | 보내지 않음 |
| 사전 + 자해 문장 틀 + 위협 regex | `block` | 보내지 않음 |
| 연락처 + OpenAI 위반 | `block`, 근거 둘 다 기록 | 연락처를 가리고 보냄(`maskContact`) |
| 연락처 + OpenAI 자해 | `hold_self_harm`, 근거 둘 다 기록 | 〃 |
| 연락처 + OpenAI 검토 숨김·통과·실패 | `contact` | 〃 |

- 사전에 걸린 글을 OpenAI에 보내지 않는 이유: 개인정보 처리방침이 "금지어 목록에 걸리지 않은 글"만 보낸다고 적고 있습니다.
- 닉네임과 방명록 이름은 연락처에 걸리면 OpenAI를 부르지 않습니다.

### 3-1-2. 우회 표기 (`evasion.ts`)

| 종류 | 예 (시험용 단어) | 비교 방법 | 근거 이름 |
|---|---|---|---|
| 기호로 쪼갬 | `bad;word` | 띄어쓰기 없이 이어진 조각을 붙여 사전과 비교 | `evasion:joined:*` |
| 글자를 가림 | `b*dword` | `*`, `#` 하나를 글자 하나로 보고 사전과 비교 | `evasion:masked:*` |
| 나눠 보냄 | `bad` 전송, `word` 전송 | 60초(`splitWindowMs`) 안에 같은 방에 쓴 내 공개 글의 끝 단어와 새 글의 첫 단어를 이어 비교. 채팅만 | `evasion:split:*` |

- 결과는 `hold_review`(숨김, 경고 없음, 검토 목록)입니다. 자해 문장 틀이 함께 있으면 `hold_self_harm`, 연락처가 함께 있으면 `contact`입니다. OpenAI에는 보내지 않습니다.
- 닉네임은 `publish`만 통과하므로 우회 표기도 거절됩니다.
- 띄어쓰기 언어(영어 등)의 단어만 봅니다. 한국어는 `moderation-korean.md`에서 다룹니다.
- 오탐 방지: `he'll` 같은 축약형과 링크는 빼고, 나눠 보낸 두 글이 모두 여러 단어면 이어 보지 않습니다.
- 한계: 한 메시지 안에서 띄어쓰기로만 나눈 표기(`bad word`)와, 먼저 공개된 앞 조각은 처리하지 않습니다.

### 3-2. 판정 결과 → 저장 계획 (`planScreen`)

```mermaid
flowchart TD
  R[ScreenResult.outcome] -->|publish| PUB[published, 기록 없음]
  R --> PRIV{방 주인·관리자?}
  PRIV -->|예| PUB2[published + 사후 확인 기록 pending, 경고 없음]
  PRIV -->|아니오| K{outcome}
  K -->|block| B[blocked + 경고 1]
  K -->|contact| C{연락처 기록 있음?}
  C -->|처음| C1[blocked, 경고 없음, contact_first]
  C -->|2번째부터| B
  K -->|hold_self_harm| H1[held + 관리자 검토, 경고 없음]
  K -->|hold_review| H2[held + 검토 목록, 경고 없음]
  B --> AB{경고 3회 이상?}
  AB -->|예| SB[자동 차단 sanctions + 채팅·쪽지·방명록 공개 글 내림]
```

### 3-3. 사후 재판정 (Render Workflows, 버블)

```mermaid
flowchart LR
  S[동기 판정: OpenAI error/timeout/상한/차단기] --> P[published로 공개 + recheck_status=pending]
  P -->|after + startTask| RC[moderation.recheck]
  CR[Cron 10분] --> SW[moderation.sweep] -->|ctx.run 10개씩| RC
  RC --> CK{pending이고 published?}
  CK -->|아니오| END[done 또는 건너뜀]
  CK -->|예| SC[screen 다시: OpenAI 상한 없음, 10초]
  SC -->|OpenAI 또 실패| RT[attempts+1, 5회면 failed, 아니면 Render 재시도]
  SC -->|통과| DONE[done]
  SC -->|위반| TX[planScreen → 조건부 UPDATE → recordScreenEvent]
  TX --> POLL[폴링이 status_changed_at으로 화면에서 내림]
```

- 2026-12-02 기준 구현: `saveChatMessage`가 `needsRecheck`로 `pending` 표시와 재판정 id 반환, `src/lib/workflows.ts` `startRecheck`(키가 없으면 아무것도 안 함), 버블 전송 뒤 `after()`로 시작, `recheck`·`sweep` task, Cron(`workflows/src/cron/sweep.ts`). 확인 결과는 16 문서 10-1장

## 4. 바꿀 때 지킬 것

| 바꾸는 것 | 같이 볼 곳 |
|---|---|
| 숫자, 기준값, 문구 | `policy.ts`만. 버블 규칙 값은 `bubble/policy.ts` |
| 판정 단계 순서나 결과 종류 | `screen.ts`, `persist.ts` `planScreen`, `notice.ts`, 12 문서 4·6장, 테스트 |
| 경고·차단 규칙 | `persist.ts`. 웹 서비스와 Workflow가 같이 바뀜 → Workflow 재배포 필요 |
| 새 표면 | `PostSurface`, `moderation_events.surface` check(마이그레이션), `takeDownPosts`, 검토 화면 범위 |
| `persist.ts`의 import | `@/`, `server-only`, `@/lib/db` 금지. 상대 경로만 |
| 테이블 열 | `db/migrations/000N_*.sql` 새 번호 + `schema.ts` + `moderation_worker` 권한(16 문서 5장) |

## 5. 확인 방법

| 무엇 | 명령 |
|---|---|
| 단위 테스트 | `npm test` (판정 모듈, 재판정 대상, 힙 화면 상태) |
| 평가셋 (실제 OpenAI 호출) | `npm run moderation:eval` (`.env.local` 필요, 문장은 저장소 밖) |
| 사전 적재 | `npm run moderation:terms -- extract <dataset>` → 사람 검토 → `load <csv>` (`.moderation-private/`, gitignore) |
| 개발 로그 | `npm run dev`에서 자동, 운영은 `MODERATION_DEBUG=1`. 원문과 사전 단어는 찍지 않음 |
| Workflow | `cd workflows && npm run check`, 배포 후 대시보드에서 `moderation.recheck` 실행 (`["chat", "<id>"]`) |
| E2E | 12 문서 19-0의 30개 항목, 관리자 8개 항목 (브라우저 수동) |

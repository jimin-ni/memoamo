# Render Workflows 개발 계획 (AI 스크리닝 사후 재판정, 버블)

- 설계와 결정의 기준: `docs/planning/16-render-workflows.md`. 이 문서는 **무엇을 어떤 순서로 만들고 어떻게 확인하는지**만 적습니다.
- 개발: 본인 (Jimin). 팀 합의가 필요한 항목은 GitHub 이슈에서 받습니다 (0장).
- 브랜치: `main` (개발은 `jimins-claude/feature-render-workflows`에서 했고 2026-12-04에 병합, #198).
- 마감: 2026-12-05. 시연 최소선은 6단계입니다.

## 현재 상태 (새 세션은 여기부터 읽기)

마지막 갱신: 2026-12-05

| 항목 | 상태 |
|---|---|
| 끝난 단계 | 1~6, 7 코드 (`startRecheck`, 전송 뒤 `after()`), **8 (`sweep` + Cron Job, 실행 확인)** |
| 대기 | 없음. 2026-12-04에 main 병합 (#198) |
| 다음 할 일 | 9단계 시연 녹화 (진행 중). 7단계 화면 확인 |
| 남은 확인 | 4단계 화면 확인, 7단계 화면 경로(`after()`), 중복 실행·삭제 글 재판정 |
| Cron Job | `memoamo-sweep` 실행 중 (2026-12-05 실행 성공 확인) |
| 사용자가 할 일 | 키 등록 끝 (Workflow: `OPENAI_API_KEY`, `RENDER_API_KEY`, `DATABASE_URL`=`moderation_worker`. 웹 서비스: `RENDER_API_KEY`, `RENDER_WORKFLOW_SLUG`). 테스트 데이터 정리 여부 결정 |
| 관련 이슈 | #124 `jimins-claude/feature-agents` 삭제 제안 (답 대기), #125 공유 DB·공용 코드 변경 동의 (동의 받음) |
| Render 설정 | Workflow `memoamo-agent`, Cron Job `memoamo-sweep` 모두 Branch `main` (2026-12-05 대시보드 확인), Root `workflows`, Build `npm ci`, Singapore. Workflow Start `npm start`, Cron Command `npm run cron:sweep` |

- 단계를 끝낼 때마다 이 표와 맨 아래 "진행 기록"을 같이 고칩니다.
- 함께 진행 중인 다른 계획: 개발 보조 에이전트, PR 리뷰, impeccable (`docs/planning/15-agents.md`). 에이전트 진행 상태는 `docs/dev/agents.md`

## 단계 흐름

```mermaid
flowchart LR
  S1[1 서비스 연결 ✔] --> S4[4 persist.ts 분리 ✔]
  I[#125 팀 동의] --> S2[2 0014 적용]
  I --> S3[3 moderation_worker]
  S2 --> S5[5 저장 때 pending 표시]
  S4 --> S6c[6 recheck 코드 ✔]
  S3 --> S6[6 recheck 실행 확인]
  S5 --> S6
  S6c --> S6
  K1[OpenAI 키] --> S6
  S6 --> S7[7 웹 서비스 startTask]
  K2[Render API 키] --> S7
  S7 --> S8[8 sweep + Cron]
  S8 --> S9[9 시연, 문서, main 머지]
```

- ✔: 끝남 (코드만 끝난 것 포함). 6단계 실행 확인이 시연 최소선입니다.

## 0. 시작 전 조건

| 항목 | 상태 | 막히는 단계 |
|---|---|---|
| Render Workflow 서비스 생성 | 완료 (2026-11-26) | 1 |
| 팀 합의: 마이그레이션 `0014` 번호 | #125 동의 (2026-11-26) | 2 |
| 팀 합의: DB 계정 `moderation_worker` (힙 테이블 일부 수정 권한 포함) | #125 동의 (2026-11-26) | 3 |
| 팀 합의: `src/lib/moderation/` 저장 로직 분리 (`persist.ts`) | #125 동의 (2026-11-26) | 4 |
| Workflow 전용 OpenAI 키 | 본인 발급 필요 | 6 |
| Render API 키 | 본인 발급 필요 | 7 |

합의를 기다리는 동안 1단계와 4단계의 코드 작성(공유 DB를 건드리지 않는 부분)을 먼저 합니다.

## 1. Workflow 서비스 연결과 뼈대 확인

Render 대시보드 설정

| 칸 | 값 |
|---|---|
| Repository | `jimin-ni/CMMS` (이름 변경 후 `jimin-ni/memoamo`) |
| Branch | `jimins-claude/feature-render-workflows` |
| Region | Singapore |
| Language | Node |
| Root Directory | `workflows` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Auto-Deploy | On (이 브랜치에 푸시하면 다시 배포) |

할 일
- [x] 첫 배포 후 대시보드에 `hello`, `helloMany`가 보이는지 확인
- [x] 대시보드에서 `hello`를 `["memoamo"]`로 실행 → `Hello, memoamo!`
- [x] `workflows/src/check/shared.ts`: `../../../src/lib/moderation/normalize.ts`를 import하는 `check.normalize` task 추가
- [x] 배포 후 `check.normalize`를 `["ㅅ ㅂ 테스트"]`로 실행해 정규화 결과가 나오면 Root Directory 밖의 파일을 읽을 수 있음
- [x] (필요 없었음) Root Directory `workflows` 그대로 `../src`의 파일을 읽을 수 있음. `check.normalize` 성공 (2026-11-26). 확인 task는 지움
- [x] Workflow 슬러그: `memoamo-agent` (task 식별자 예: `memoamo-agent/hello`). 환경 변수 `RENDER_WORKFLOW_SLUG`에 씀

검사: `cd workflows && npm run check`

## 2. 마이그레이션 `0014_bubble_recheck.sql`

- [x] 이슈에서 번호 합의 확인
- [x] `db/migrations/0014_bubble_recheck.sql` 작성 (내용은 16 문서 4장)
- [x] `src/lib/schema.ts`의 `bubbleMessages`에 `openaiStatus`, `recheckStatus`, `recheckAttempts`, `recheckedAt` 추가
- [x] 적용 전 `bubble_migrations`에서 미적용 파일이 `0014`뿐인지 확인
- [x] `npm run db:bubble`로 공유 DB 적용
- [ ] 확인: 기존 버블 화면에서 메시지 보내기, 삭제, 폴링이 그대로 동작

## 3. DB 계정 `moderation_worker`

- [x] 이슈에서 권한 범위 합의 확인
- [x] 비밀번호를 로컬에서 만들고 16 문서 5장 SQL 실행 (SQL과 비밀번호는 커밋하지 않음)
- [x] 확인: 이 계정으로 `SELECT email FROM "user"` 거부, `DELETE FROM bubble_messages` 거부, `SELECT id FROM bubble_messages LIMIT 1` 성공
- [x] Render Workflow 서비스 Environment에 `DATABASE_URL` (Internal URL + 이 계정)

## 4. 저장 로직 분리 (`persist.ts`)

동작을 바꾸지 않는 리팩터링입니다.

- [x] `src/lib/moderation/persist.ts` 새로 만들기: `lockUser`, `countStrikes`, `takeDownPosts`, `applyAutoBlock`, `planScreen`, `recordScreenEvent`를 옮김. `@/` 별칭과 `@/lib/db` import 없이 `tx`(또는 실행기)만 받음
- [x] 사전 읽기 `loadScreenLists(exec)`를 `server.ts`에서 떼어 `persist.ts`로
- [x] `repo.ts`, `server.ts`는 `persist.ts`를 import해서 기존 이름 그대로 export
- [x] 다른 파일의 import 경로는 바꾸지 않음
- [x] 검사: `npm test`, `npx tsc --noEmit`, `npx eslint src scripts`, `npm run build`
- [ ] 확인: 로컬에서 위반 문장 전송 → 숨김, 경고 안내 n/3 (기존과 같음). 코드상 동작은 같음 (함수 본문을 그대로 옮김), 화면 확인은 남음

## 5. 저장할 때 재판정 표시

- [x] `saveChatMessage`: `openaiStatus = result.openai` 저장
- [x] 재판정 대상(`error`, `timeout`, `skipped_rate`, `skipped_breaker`)이고 `plan.status === "published"`면 `recheckStatus = "pending"`
- [x] 단위 테스트: `needsRecheck`의 `openai` 값별 결과 (`persist.test.ts`). `saveChatMessage`는 이 함수 결과를 그대로 씀
- [x] 확인: 로컬 `.env.local`의 `OPENAI_API_KEY`를 일부러 틀린 값으로 두고 보통 문장 전송 → DB에서 `recheck_status = 'pending'`

## 6. `moderation.recheck` task (시연 최소선)

파일
- [x] `workflows/src/common/config.ts`: 필요한 환경 변수가 없으면 바로 실패
- [x] `workflows/src/common/db.ts`: Drizzle + pg, `moderation_worker` 연결
- [x] `workflows/src/moderation/moderate.ts`: OpenAI Moderation 호출. 사용자 상한 없음, 시간 제한과 재시도만
- [x] `workflows/src/moderation/tasks.ts`: `recheck(surface, messageId)` (동작은 16 문서 6-3)
- [x] **의존성 해석 문제 대응**: `../src/lib/schema.ts`가 쓰는 `drizzle-orm`을 Render에서 찾을 수 있게 `workflows/build.mjs`(esbuild)로 `dist/index.js` 한 파일로 묶음. `npm ci`의 `postinstall`이 빌드하므로 Render 설정은 그대로. `drizzle-orm` 0.45.4, `pg` 8.23.1 추가. `tsconfig.json`의 `paths`로 타입도 한 벌로 맞춤. 레포 밖 빈 폴더에서 `dist/index.js` 단독 실행 확인. Render에서 `check.shared` 실행 확인은 남음
- [x] Render Workflow Environment에 `OPENAI_API_KEY` (Workflow 전용 키)

확인
- [x] 5단계에서 만든 `pending` 메시지 id로 대시보드 실행 `["chat", "<id>"]`
  - 보통 문장: `recheck_status = 'done'`, 화면 변화 없음
  - 위반 문장: 다른 구독자 화면에서 내려감, `moderation_events`에 `source = 'auto'` 기록, 경고 수 +1
- [ ] 같은 id로 한 번 더 실행해도 아무것도 바뀌지 않음 (중복 안전)
- [ ] 이미 삭제한 메시지 id로 실행하면 `done`으로만 바뀜

## 7. 웹 서비스에서 자동 실행

- [x] 루트에 `@renderinc/sdk` 설치
- [x] `src/lib/workflows.ts` (`server-only`): `startRecheck(surface, id)`. `RENDER_API_KEY`나 `RENDER_WORKFLOW_SLUG`가 없으면 아무것도 안 함
- [x] `src/lib/bubble/actions.ts`: 저장 결과가 `pending`이면 `after(() => startRecheck("chat", id))`. 오류는 로그만
- [x] `.env.example`에 두 키 추가 (값 없이)
- [x] Render 웹 서비스 Environment에 두 키 추가
- [x] 검사: `npx tsc --noEmit`, `npx eslint src scripts`, `npm run build`
- [ ] 확인: 배포 환경에서 위반 문장이 판정 실패로 공개된 뒤 몇 초 안에 내려가는지, 걸린 시간 기록

## 8. `moderation.sweep` + Cron Job

- [x] `tasks.ts`에 `sweep()` 추가 (16 문서 6-3)
- [x] `workflows/src/cron/sweep.ts`: `startTask("<slug>/moderation.sweep", [])`만 하고 끝 (10분 칸마다 `idempotencyKey`). `npm run cron:sweep`
- [x] Render Cron Job 서비스 생성: 같은 브랜치, Singapore, Root `workflows`, Build `npm ci`, 일정 `*/10 * * * *`, Command `npm run cron:sweep`, Environment에 `RENDER_API_KEY`, `RENDER_WORKFLOW_SLUG`
- [x] 확인: 재판정을 시작하지 않은 `pending` 위반 글 → 다음 Cron 주기에 숨김 (웹 서비스 키를 빼는 대신 시작 호출을 생략해 같은 상황을 만듦)

## 9. 마무리

- [ ] 시연 녹화 (16 문서 9장 시나리오) (진행 중)
- [ ] 측정값 기록: 전송→숨김 시간, task 실행 시간, 재시도 수
- [x] 문서 갱신: 16 문서 상태(10-1장 확인 결과), 12 문서 21-3, 03 문서 버전 표와 5절, 04 결정 로그, `docs/dev/moderation.md` (2026-12-02). 시연 뒤 한 번 더
- [ ] 테스트 계정, 테스트 메시지 정리 여부 확인
- [x] 제출(12-05) 때 Cron Job `memoamo-sweep` 다시 켜기 (Resume)
- [x] main 머지 후 Workflow 서비스와 Cron Job의 Branch를 main으로 변경

## 진행 기록

| 날짜 | 단계 | 내용 |
|---|---|---|
| 2026-11-26 | 0 | 계획 작성, Workflow 서비스 생성 |
| 2026-11-26 | 1 | Workflow 서비스 배포, `hello`, `check.normalize` 실행 성공. 슬러그 `memoamo-agent` |
| 2026-11-26 | 4 | `persist.ts` 분리. `npm test`(73개 통과), `tsc`, `eslint`, `build` 통과 |
| 2026-11-26 | 6 준비 | 묶음 빌드(`build.mjs`) 추가, 확인용 `check.shared` task 추가 |
| 2026-11-26 | 6 준비 | Render에서 `check.shared` 성공 (표 이름, 함수, 정규화 결과). 확인 task 삭제 |
| 2026-11-26 | 2, 6, 8 코드 | `0014` 파일과 `schema.ts` 열 정의 작성(DB 미적용). `persist.ts`에 `needsRecheck`, `recheckChatMessage` 추가와 단위 테스트. Workflow에 `moderation.recheck`, `moderation.sweep` 등록. `npm test` 76개, `tsc`, `eslint`, `build` 통과 |
| 2026-11-27 | 0 | #125 팀원 동의 확인. 2, 3단계 진행 가능 |
| 2026-12-02 | 머지 | main 머지 (충돌 4개 정리). main의 `policy.ts` `@/lib/i18n` import를 상대 경로로 바꿔 Workflow 타입 검사 통과 |
| 2026-12-02 | 2 | 미적용이 `0014`뿐인 것 확인 후 공유 DB 적용 |
| 2026-12-02 | 3 | `moderation_worker` 생성. 허용(버블 읽기, `user`의 `id`·`role`, 재판정 열 UPDATE) 4건과 거부(`user.email`, `account`, `session`, DELETE, 본문 UPDATE, INSERT) 6건 확인. 비밀번호는 로컬 `workflows/.env`에만 |
| 2026-12-02 | 키 | Workflow 전용 OpenAI 키, Render API 키(웹 서비스, Workflow), `RENDER_WORKFLOW_SLUG`(웹 서비스) 등록 |
| 2026-12-02 | 5, 7 코드 | `saveChatMessage`가 `openai_status`, `recheck_status` 저장하고 재판정 대상 id 반환. `src/lib/workflows.ts` `startRecheck`, 버블 전송 뒤 `after()`로 시작. 루트에 `@renderinc/sdk` 1.11.0. `tsc`, `eslint`, 테스트 90개, `build` 통과 |
| 2026-12-02 | 6 | 로컬(`OPENAI_API_KEY` 일부러 틀림, 401)에서 test11 → creatorTest03 방에 두 문장 저장 → 둘 다 `pending` → `startRecheck`로 Render 실행. 위반 문장(영어 위협)은 `blocked`, `moderation_events`에 `source = auto`, `openai:harassment/threatening`, 경고 +1. 보통 문장은 `published` 그대로 `done`. 저장→재판정 끝 6.5초, 9.6초 |
| 2026-12-02 | 8 | `cron/sweep.ts` 추가, Render Cron Job 생성(사용자). 재판정 시작 없이 `pending` 위반 글 저장(11:11:41 UTC) → 11:20 주기 `sweep`이 찾아 `blocked` (11:20:16). 이전 주기(11:10)는 `found: 0`(글 저장 전). 테스트 데이터 삭제 |
| 2026-12-02 | 8 | Cron Job 정지 (배포 웹 서비스에 아직 재판정 코드가 없어 처리할 글이 없음). 12-05 제출 때 다시 켬. #174에 진행 상황 공유 |
| 2026-12-02 | 9 | 16(상태, 6-5 Cron, 7 환경 변수, 10-1 확인 결과), 12(21-3), 03(버전 표, 5절), 04(결정 로그 3건), `docs/dev/moderation.md` 갱신 |
| 2026-12-05 | 9 | main 병합(#198, 12-04) 뒤 Workflow 서비스와 `memoamo-sweep`의 Branch `main` 확인, `memoamo-sweep` 실행 중. 시연 녹화 진행 중 |

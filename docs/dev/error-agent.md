# 오류 에이전트 개발 메모

- 상태: 시험 구현 (2026-11-30). 커밋 전, 로컬 main 의 작업 트리에만 있음. 공유 DB 는 건드리지 않음
- 목적: 사용자에게 보인 오류를 표에 쌓고, 정해진 시각에 묶어서 원인과 제안을 남긴다. Render 트랙의 Render Workflows 사용 조건(`docs/planning/03-tech-stack.md` 5장)도 채운다
- 지금 한 결정 (Yoon)
  - 자체 표 + Render Workflow. Google Analytics 는 오류 수집에 쓰지 않음 (스택이 없고 하루 늦고 광고 차단기에 막힘)
  - 에이전트는 제안만 한다. 코드, 설정, 다른 표를 고치지 않는다
  - 지금은 LLM 없이 규칙만 쓴다. LLM 은 나중에 붙인다
- 공통 기반이라 지민 쪽 영역과 겹친다. 공유 DB 에 넣기 전에 지민에게 알린다

## 흐름

```
사용자가 오류 화면을 봄
  ├─ 서버 오류: src/instrumentation.ts (onRequestError) ─┐
  └─ 화면 오류 경계: src/app/error.tsx, global-error.tsx  │
        └─ POST /api/errors ────────────────────────────┤
                                                         ▼
                                    app_errors (한 건에 한 줄, src/lib/errors/repo.ts)
                                                         │
Render cron job: node workflows/error-agent/trigger.mjs  │
  └─ Render Workflow 태스크 analyzeErrors ───────────────┘ 최근 N일을 묶음별로 읽음
        └─ app_error_proposals (묶음 하나에 한 줄: 규칙, 제목, 원인, 제안, 횟수, 사람 수, 주소)
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `workflows/error-agent/schema.sql` | 두 표. 확정 전이라 `db/migrations/` 밖에 둠 (`npm run db:bubble` 이 집어 가지 않게) |
| `src/lib/errors/repo.ts` | `app_errors` 쓰기, 묶음 열쇠(fingerprint) 계산. 쓰기 실패는 던지지 않음 |
| `src/lib/errors/report.ts` | 화면 오류 경계가 `/api/errors` 로 보내는 쏘고 잊는 호출 |
| `src/app/api/errors/route.ts` | 화면 쪽 기록 받기. 항상 204, IP 당 10분에 30건, 본문 8KB |
| `src/instrumentation.ts` | 서버 오류 기록. Drizzle 의 `Failed query` 는 안쪽 원인(cause)을 꺼내 씀. notFound·redirect 는 뺌 |
| `src/app/error.tsx`, `global-error.tsx` | 오류 화면 (두 언어, 다시 시도 단추) + 기록 |
| `src/app/dev/boom/` | 개발 전용 시험 화면. `?kind=server|client&n=1`. 배포에서는 404 |
| `workflows/error-agent/analyze.mjs` | 묶기, 규칙, upsert. Render 없이도 불러 쓸 수 있음 |
| `workflows/error-agent/index.mjs` | Render Workflow 태스크 `analyzeErrors(windowDays=7)` 등록 |
| `workflows/error-agent/trigger.mjs` | 태스크를 한 번 돌림. Render cron job 의 명령 |
| `src/lib/schema.ts` | `appErrors` (Drizzle, 열만) |

## 표

`app_errors`: source(client/server), fingerprint, digest, name, message, stack, path(쿼리 문자열 없음), route_type, user_id, created_at. 헤더·쿠키·본문은 남기지 않는다.

`app_error_proposals`: fingerprint 가 기본 키. rule, title, cause, proposal, sample_message, sample_frame, occurrences, users, paths, first_seen, last_seen, status(open/dismissed/done), analyzed_at.

- 다시 돌려도 같은 줄을 고쳐 쓴다 (upsert)
- done 으로 표시한 묶음이 또 나면 open 으로 되돌린다. dismissed 는 그대로 둔다

## 묶는 방법

- 열쇠 = 오류 이름 + 메시지에서 숫자·id·따옴표 값을 지운 것 + 스택 맨 위의 앱 코드 줄
- 앱 코드 줄: node_modules, Next·React 내부를 건너뛴 첫 줄. `src/...` 경로가 보이면 함수 이름 + 경로, 묶인 파일뿐이면 함수 이름만. 빌드 해시와 줄 번호는 넣지 않는다
- 같은 함수가 `repo.ts` 와 `analyze.mjs` 에 하나씩 있다. 고치면 둘 다 고친다
- 화면 쪽 기록이 서버 오류의 digest 를 들고 있으면 그 서버 오류 묶음으로 센다 (서버 컴포넌트 오류는 브라우저에 가려진 메시지만 간다)

## 규칙 (analyze.mjs, 위에서부터 처음 맞는 것)

auth-schema, missing-table, missing-column, db-connection, chunk-load, hydration, null-access, network, external-quota. 어디에도 맞지 않으면 unknown 으로 남겨 사람이 스택을 읽는다. 같은 모양이 또 나오면 규칙을 더한다.

## 로컬 시험 (공유 DB 를 쓰지 않음)

1. 버리는 DB 시작: `.claude/session-artifacts/error-agent/db.ps1 start` (포트 3901, 두 표 + 빈 user 표)
2. 개발 서버를 그 DB 로: `.claude/launch.json` 의 `cmms-dev-throwaway-db` (포트 3000, DATABASE_URL 만 바꿈)
3. 오류 내기: `/dev/boom?kind=server&n=1`, `&n=2`, `?kind=client&n=1`, `/room/lovesoo`
4. 분석: `node .claude/session-artifacts/error-agent/run-direct.mjs` (두 번 돌려서 중복이 없는지 봄)
5. 정리: 서버 멈춤, `db.ps1 stop`

주의
- `instrumentation.ts` 가 불러오는 파일을 고치면 개발 서버를 다시 켠다. 그 묶음은 저장해도 다시 불러오지 않는다
- 개발 모드에서는 React 가 effect 를 두 번 불러 화면 쪽 기록이 두 줄씩 생긴다. 배포에서는 한 줄

### 2026-11-30 시험 결과

| 묶음 | 횟수 | 위치 |
|---|---|---|
| 로그인 표가 DB 와 맞지 않음 (auth-schema) | 8 | `/`, `/room/lovesoo` |
| 표 boom_* 가 없음 (n=1, n=2 한 묶음) | 6 | `Boom` |
| 빈 값 접근 .name (서버·화면 기록 한 묶음) | 3 | `ClientBoom` |
| 표 heap_rooms 가 없음 | 1 | `roomWithClock` |

두 번째 실행에서 새 제안 0, 같은 줄만 고침.

## Render

- 패키지 `@renderinc/sdk` 1.11, Render CLI 2.39 (`winget install Render.CLI`)
- 로컬 태스크 서버 포트는 `G:\ports.txt` 에서 빈 자리를 받아 `--port` 로 준다 (2026-11-30 시험 때 쓴 3903 은 다른 프로젝트 몫이었다)
- 태스크 정의: `task({ name, timeoutSeconds, retry }, fn)`. 파일을 불러오면 SDK 가 스스로 태스크 서버를 띄운다
- 서비스 종류 `workflow`, 시작 명령 `node workflows/error-agent/index.mjs`, 환경 변수 `DATABASE_URL`
- 정해진 시각 실행은 Workflows 가 아직 못 한다. Render cron job 을 하나 두고 `node workflows/error-agent/trigger.mjs 7` 을 돌린다. 이 job 에는 `RENDER_API_KEY`, `ERROR_AGENT_WORKFLOW`(workflow slug) 가 필요하다
- 요금: 실행 시간만큼 (flex 기준 CPU 시간당 $0.20). 이 태스크는 몇 초면 끝난다

## 아직 확인하지 못한 것

- `render workflows dev` (로컬 태스크 서버) 가 Windows 에서 응답하지 않았다. 포트는 열렸지만 요청이 돌아오지 않음. 일꾼이 등록을 마치지 못한 것으로 보이나 확인하지 않음. 분석 코드는 직접 불러서 시험함
- 실제 Render 에 올려 돌려 본 적 없음
- 서버 오류에는 user_id 가 없다 (instrumentation 에서 세션을 읽지 않음). 사람 수는 화면 쪽 기록으로만 센다
- 화면에 보이지만 오류 경계를 거치지 않는 실패(서버 액션이 돌려준 "불러오지 못했어요" 안내 등)는 아직 기록하지 않는다

## 공유 DB 에 넣을 때

1. 공유 DB 의 `bubble_migrations` 에서 다음 번호를 받는다
2. `schema.sql` 을 `db/migrations/00NN_app_errors.sql` 로 옮기고 시험용 머리글을 정리한다
3. 지민에게 알리고 적용한다
4. Render 에 workflow 서비스와 cron job 을 만든다

## 나중에

- 제안을 볼 관리자 화면 (`/admin` 아래). 지금은 표를 직접 읽는다
- LLM 으로 원인·제안 문장 쓰기 (규칙에 안 맞는 unknown 부터)
- 오래된 `app_errors` 지우기 (예: 30일)

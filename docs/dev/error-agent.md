# 오류 기록 (QA) 개발 메모

- 상태 (2026-12-04)
  - 기록: main 에서 동작 중 (#156). 공유 DB `app_errors` 에 19건
  - 분석 에이전트 `errorLog.analyze`: 코드는 `yoon-claude/error-log-agent` 에 있다 (`jimins-claude/feature-render-workflows` 에서 갈라짐, #152). 아직 그 브랜치에 합쳐지지 않았고 Render 에서 돈 적이 없다. `app_error_proposals` 는 0건
  - 0019, 0020, 0021 공유 DB 적용됨. `error_agent` 계정은 있지만 아래 GRANT 가 아직 없다
- 목적: 사용자에게 보인 오류를 `app_errors` 에 한 줄씩 쌓는다. 묶어서 원인과 제안을 남기는 일은 에이전트가 한다
- 결정
  - 자체 표에 쌓는다. Google Analytics 는 오류 수집에 쓰지 않음 (스택이 없고 하루 늦고 광고 차단기에 막힘) (Yoon)
  - 오류 기록은 main 의 QA 영역(`src/lib/qa/`, `/api/qa/errors`), 에이전트는 Workflow 서비스 (#152, 지민)
  - 표 `app_errors` 는 0019 (main), 제안 표 `app_error_proposals` 는 0020 (에이전트 브랜치) (#152, 지민)
  - 에이전트 쓰기 계정은 `error_agent` 로 따로 둔다. 두 표 권한만 준다 (#152, 지민)

## 흐름

```
사용자가 오류 화면을 봄
  ├─ 서버 오류: src/instrumentation.ts (onRequestError) ─┐
  └─ 화면 오류 경계: src/app/error.tsx, global-error.tsx  │
        └─ POST /api/qa/errors ─────────────────────────┤
                                                         ▼
                                    app_errors (한 건에 한 줄, src/lib/qa/repo.ts)
                                                         │
Workflow 서비스 errorLog.analyze (yoon-claude/error-log-agent) ┘ 최근 N일을 묶어서 app_error_proposals 에 씀
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `db/migrations/0019_app_errors.sql` | `app_errors` 표 |
| `src/lib/qa/repo.ts` | `app_errors` 쓰기, 묶음 열쇠(fingerprint) 계산. 쓰기 실패는 던지지 않음 |
| `src/lib/qa/report.ts` | 화면 오류 경계가 `/api/qa/errors` 로 보내는 쏘고 잊는 호출 |
| `src/app/api/qa/errors/route.ts` | 화면 쪽 기록 받기. 항상 204, IP 당 10분에 30건, 본문 8KB |
| `src/instrumentation.ts` | 서버 오류 기록. Drizzle 의 `Failed query` 는 안쪽 원인(cause)을 꺼내 씀. notFound·redirect 는 뺌 |
| `src/app/error.tsx`, `global-error.tsx` | 오류 화면 (두 언어, 다시 시도 단추) + 기록 |
| `src/app/dev/boom/` | 개발 전용 시험 화면. `?kind=server|client&n=1`. 배포에서는 404 |
| `src/lib/schema.ts` | `appErrors` (Drizzle, 열만) |

## 표

`app_errors`: source(client/server), fingerprint, digest, name, message, stack, path(쿼리 문자열 없음), route_type, user_id, created_at. 헤더·쿠키·본문은 남기지 않는다.

## 묶는 열쇠

- 열쇠 = 오류 이름 + 메시지에서 숫자·id·따옴표 값을 지운 것 + 스택 맨 위의 앱 코드 줄
- 앱 코드 줄: node_modules, Next·React 내부를 건너뛴 첫 줄. `src/...` 경로가 보이면 함수 이름 + 경로, 묶인 파일뿐이면 함수 이름만. 빌드 해시와 줄 번호는 넣지 않는다
- 같은 함수가 에이전트 쪽에도 있다. 고치면 둘 다 고친다
- 화면 쪽 기록이 서버 오류의 digest 를 들고 있으면 에이전트가 그 서버 오류 묶음으로 센다 (서버 컴포넌트 오류는 브라우저에 가려진 메시지만 간다)

## 주의

- `instrumentation.ts` 가 불러오는 파일을 고치면 개발 서버를 다시 켠다. 그 묶음은 저장해도 다시 불러오지 않는다
- 개발 모드에서는 React 가 effect 를 두 번 불러 화면 쪽 기록이 두 줄씩 생긴다. 배포에서는 한 줄
- 서버 오류에는 user_id 가 없다 (instrumentation 에서 세션을 읽지 않음)
- 서버 쪽은 오류 화면이 뜨지 않은 오류도 쓴다. Route Handler, Server Action 실패도 `onRequestError` 를 거친다 (route_type 으로 구분)
- IP 당 10분 30건 한도는 화면 쪽 기록(`/api/qa/errors`)에만 있다. 서버 쪽 기록에는 한도가 없다. 한도는 인스턴스마다 따로 센다
- 화면에 보이지만 오류 경계를 거치지 않는 실패(서버 액션이 돌려준 "불러오지 못했어요" 안내 등)는 아직 기록하지 않는다

## 에이전트 쓰기 계정 `error_agent` (지민 님이 공유 DB 에서 만듦)

`agent_ro`(15 문서 5-1)와 같은 방식이다. 비밀번호는 만든 사람이 로컬에서 정하고 Workflow 서비스의 환경 변수 `ERROR_AGENT_DATABASE_URL` 에만 넣는다. 0019 와 0020 을 적용한 뒤에 돌린다.

```sql
CREATE ROLE error_agent LOGIN PASSWORD '<로컬에서 만든 값>';
GRANT CONNECT ON DATABASE <db이름> TO error_agent;
GRANT USAGE ON SCHEMA public TO error_agent;
GRANT SELECT ON app_errors TO error_agent;
GRANT SELECT, INSERT, UPDATE ON app_error_proposals TO error_agent;
```

- `app_errors` 는 읽기만 한다. 오래된 줄 지우기를 에이전트가 맡게 되면 그때 `DELETE` 를 더한다
- `"user"` 를 포함한 다른 표에는 권한이 없다. 사람 수는 `app_errors.user_id` 를 세기만 한다

## 나중에

- 제안을 볼 관리자 화면 (`/admin` 아래). 지금은 표를 직접 읽는다
- 오래된 `app_errors` 지우기 (예: 30일)

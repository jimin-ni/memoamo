# 오류 에이전트 `errorLog.analyze` 개발 메모

- 상태: 코드 작성 (2026-11-30). Render 에서 돌려 본 적 없음. 0020 공유 DB 미적용
- 할 일: 사용자에게 보인 오류(`app_errors`, 0019)를 묶음별로 모아 규칙으로 원인과 제안을 `app_error_proposals`(0020)에 쓴다
- 앱 쪽 오류 기록(`src/lib/qa/`, `POST /api/qa/errors`, 0019)은 main 에 있다. 그쪽 문서는 main 의 `docs/dev/error-agent.md`
- 결정 (#152)
  - 에이전트는 이 Workflow 서비스의 task 하나. main 에는 아직 올리지 않는다 (지민)
  - 쓰기 계정 `error_agent` 를 따로 둔다. `moderation_worker` 는 버블 쓰기 권한이 있어 섞지 않는다 (지민)
  - 제안만 한다. 코드, 설정, 다른 표를 고치지 않는다. LLM 없이 규칙만 쓴다 (Yoon)

## 파일

| 파일 | 하는 일 |
|---|---|
| `workflows/src/error-log/tasks.ts` | task `errorLog.analyze(windowDays=7)`. 1~90일. 연결은 `ERROR_AGENT_DATABASE_URL` |
| `workflows/src/error-log/analyze.ts` | 묶기, 규칙, upsert. `pg.Pool` 만 받으므로 Render 없이도 불러 쓸 수 있다 |
| `db/migrations/0020_app_error_proposals.sql` | 제안 표 |

## 표 `app_error_proposals`

fingerprint 가 기본 키. rule, title, cause, proposal, sample_message, sample_frame, occurrences, users, paths, first_seen, last_seen, status(open/dismissed/done), analyzed_at.

- 다시 돌려도 같은 줄을 고쳐 쓴다 (upsert)
- done 으로 표시한 묶음이 또 나면 open 으로 되돌린다. dismissed 는 그대로 둔다

## 묶는 방법

- 열쇠(fingerprint)는 앱이 쓸 때 계산한다 (main 의 `src/lib/qa/repo.ts`). 오류 이름 + 숫자·id·따옴표 값을 지운 메시지 + 스택 맨 위의 앱 코드 줄
- 같은 `topAppFrame` 이 `analyze.ts` 에도 있다. 고치면 둘 다 고친다
- 화면 쪽 기록이 서버 오류의 digest 를 들고 있으면 그 서버 오류 묶음으로 센다 (서버 컴포넌트 오류는 브라우저에 가려진 메시지만 간다)

## 규칙 (위에서부터 처음 맞는 것)

auth-schema, missing-table, missing-column, db-connection, chunk-load, hydration, null-access, network, external-quota. 어디에도 맞지 않으면 unknown 으로 남겨 사람이 스택을 읽는다. 같은 모양이 또 나오면 규칙을 더한다.

## 계정 `error_agent`

`agent_ro`(15 문서 5-1)처럼 공유 DB 에서 직접 만든다. 0019, 0020 적용 뒤에 돌린다. 비밀번호는 Workflow 서비스의 `ERROR_AGENT_DATABASE_URL` 에만 넣는다.

```sql
CREATE ROLE error_agent LOGIN PASSWORD '<로컬에서 만든 값>';
GRANT CONNECT ON DATABASE <db이름> TO error_agent;
GRANT USAGE ON SCHEMA public TO error_agent;
GRANT SELECT ON app_errors TO error_agent;
GRANT SELECT, INSERT, UPDATE ON app_error_proposals TO error_agent;
```

## 정해진 시각 실행

아직 없다. `moderation.sweep` 의 Cron Job(render-workflows 문서 8단계)과 같은 방식으로 `startTask("<slug>/errorLog.analyze", [7])` 를 하루 한 번 부르면 된다.

## 확인한 것 (2026-11-30)

- `npm run check`, `npm run build` 통과. 묶음에 `errorLog.analyze` 가 들어감
- 규칙 분류를 옮기기 전 `analyze.mjs` 와 같은 입력 7건으로 비교: 결과 같음 (unknown 제안 문장 속 파일 이름만 바뀜)
- 옮기기 전 코드는 버리는 로컬 DB 에서 시험함: 4 묶음, 두 번째 실행에서 새 제안 0

## 아직 확인하지 못한 것

- Render 에서 실제로 돌린 적 없음. `render workflows dev` 가 Windows 에서 응답하지 않았다 (포트는 열림)
- 서버 오류에는 user_id 가 없다. 사람 수는 화면 쪽 기록으로만 센다

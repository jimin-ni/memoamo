# 오류 에이전트 `errorLog.analyze` 개발 메모

- 상태 (2026-12-05): main 을 합침. Render 에서는 아직 돌려 보지 않음. 0019·0020·0021 공유 DB 적용됨. `app_errors` 19건, `app_error_proposals` 0건
  - `error_agent` GRANT 적용 (2026-12-05). 아래 SQL 의 GRANT 줄과 같다
  - 공유 DB 에서 `error_agent` 로 돌리고 되돌림 (2026-12-05, 가짜 LLM): 19건이 4 묶음, 모두 unknown 이라 LLM 4회. 두 번째 실행은 새 제안 0, LLM 0회
  - Render 에서 돌리려면 Workflow 서비스에 `ERROR_AGENT_DATABASE_URL`, `OPENAI_API_KEY_ERROR_AGENT` 가 있어야 한다
- 할 일: 사용자에게 보인 오류(`app_errors`, 0019)를 묶음별로 모아 원인과 제안을 `app_error_proposals`(0020)에 쓴다. 규칙에 맞지 않는 묶음은 OpenAI 가 쓴다
- 앱 쪽 오류 기록(`src/lib/qa/`, `POST /api/qa/errors`, 0019)은 main 에 있다 (#156). 그쪽 문서는 main 의 `docs/dev/error-agent.md`
- 결정 (#152)
  - 에이전트는 이 Workflow 서비스의 task 하나. main 에는 아직 올리지 않는다 (지민). Workflow 서비스가 main 에서 빌드하게 된 뒤(2026-12-05) main 으로 올리는 PR 을 낸다 (Yoon)
  - 쓰기 계정 `error_agent` 를 따로 둔다. `moderation_worker` 는 버블 쓰기 권한이 있어 섞지 않는다 (지민)
  - 제안만 한다. 코드, 설정, 다른 표를 고치지 않는다 (Yoon)
  - LLM 은 OpenAI, 키는 윤 본인 키 `OPENAI_API_KEY_ERROR_AGENT`. 규칙에 맞지 않는 묶음(unknown)만 보낸다. 묶음 하나에 한 번만 부르고(0021), 지운 메시지만 보낸다 (Yoon, 2026-11-30)

## 파일

| 파일 | 하는 일 |
|---|---|
| `workflows/src/error-log/tasks.ts` | task `errorLog.analyze(windowDays=7)`. 1~90일. 연결은 `ERROR_AGENT_DATABASE_URL`. LLM 지시문과 응답 모양 |
| `workflows/src/error-log/analyze.ts` | 묶기, 규칙, LLM 부를지 정하기, upsert. `pg.Pool` 과 LLM 함수를 받으므로 Render 없이도 불러 쓸 수 있다 |
| `workflows/src/common/llm.ts` | `askJson` 에 `provider`, `apiKeyEnv` 를 더함. 없으면 전과 같다 |
| `db/migrations/0020_app_error_proposals.sql` | 제안 표 |
| `db/migrations/0021_app_error_proposal_source.sql` | `text_source` (rule / llm) |

## LLM

- 공급자는 task 에서 `openai` 로 고정한다. 서비스의 `AGENT_LLM_PROVIDER` 가 바뀌어도 따라가지 않는다. 모델은 `gpt-5-mini` (서비스 공급자가 openai 이면 `AGENT_LLM_MODEL`), effort medium
- 보내는 것: 오류 이름, 숫자·id·따옴표 값을 지운 메시지(fingerprint 와 같은 규칙), 맨 위 앱 코드 줄, 주소 5개까지, 횟수, 사람 수, 화면에서 본 횟수. 스택 원문은 보내지 않는다
- 언제 부르나: unknown 묶음이 처음 나왔을 때, 고친(done) 묶음이 다시 열렸을 때, 전에 실패했거나 한도에 걸렸을 때. 이미 `text_source = llm` 인 묶음은 횟수만 고친다
- 한 번 실행에 10회까지. 넘친 묶음은 규칙 문장으로 두고 다음 실행에서 부른다
- 실패(429, 거절 등)해도 task 는 끝까지 간다. 그 묶음은 규칙 문장으로 남아 다음 실행에서 다시 부른다. 결과의 `llmFailed` 와 로그에 남는다
- 키가 없으면 LLM 없이 규칙만으로 돈다
- 비용은 결과의 `llm.costUsd` 와 `[errorLog.analyze]` 로그 줄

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
- LLM 단계는 버리는 로컬 DB(0019~0021)에서 가짜 LLM 함수로 17가지 확인: 처음 한 번만 부름, 다시 돌리면 안 부름, 다시 열리면 다시 부름, 실패하면 규칙 문장 후 다음 실행에서 다시 부름, 한도 0 이면 다음으로 미룸, 키 없이 돌려도 LLM 문장을 지킴, 보낸 내용에 지운 메시지와 맨 위 줄만 있고 스택 원문은 없음

## 아직 확인하지 못한 것

- Render 에서 실제로 돌린 적 없음. `render workflows dev` 가 Windows 에서 응답하지 않았다 (포트는 열림)
- 실제 OpenAI 호출은 아직 안 해 봄 (응답 모양, 한국어 품질, 한 번에 드는 비용)
- 서버 오류에는 user_id 가 없다. 사람 수는 화면 쪽 기록으로만 센다

# 17. Render 활용과 운영 (DevOps)

- 기준: 2026-12-05. 공모전 보너스 항목 "안정적인 DevOps"(확장, CI/CD, 모니터링, 복원력, 유지보수)에 대응합니다.
- 표기: [사실]은 코드나 설정 화면에서 확인한 것, [계획]은 아직 적용하지 않은 것, [미정]은 정하지 않은 것입니다.
- Render 대시보드 설정값은 2026-12-05에 담당자가 화면에서 확인한 내용입니다.

## 1. 구성

| 구성 | 역할 | 상태 |
|---|---|---|
| Web Service (Free 인스턴스) | 화면과 서버 | [사실] 대표 주소 `https://memoamo.xyz`, 같은 서비스에 주소 2개 더 연결 |
| PostgreSQL 16 `cmms-db-01` (Singapore) | 데이터 | [사실] 유료 인스턴스(월 $6)로 업그레이드 |
| 워크스페이스 | 팀 계정 | [사실] Pro |
| Workflow `memoamo-agent` | AI 검사 재판정 | [사실] Branch `main` |
| Cron Job `memoamo-sweep` | 10분마다 놓친 재판정 요청 | [사실] 실행 중, Branch `main` |
| Cron Job `claude-cron-review-alert` | 10분마다 새 검토 거리 메일 | [사실] Branch `main` |
| Cron Job `claude-cron-youtube` | 매일 04:00 KST 영상 점검 | [사실] Branch `main` |

## 2. 배포

- [사실] 웹 서비스의 Auto-Deploy는 `After CI Checks Pass`입니다 (2026-12-05 변경). `main`에 반영하면 CI를 통과한 커밋만 자동으로 빌드하고 배포합니다. 검사가 실패하거나 없으면 배포하지 않습니다.
- [사실] 환경 변수는 Render 대시보드에서 관리하고 저장소에 두지 않습니다. 저장할 때 재빌드 후 배포, 배포만, 저장만 중에서 고릅니다.
- [사실] CI는 GitHub Actions(`.github/workflows/ci.yml`, 2026-12-05 #205)입니다. PR과 `main` push에서 타입 검사, 린트, 테스트, workflows 타입 검사를 실행합니다. 빌드는 포함하지 않고 Render 배포에서 확인합니다.
- [사실] Workflow와 Cron Job은 운영 자동화이며 배포 전 테스트가 아닙니다.

## 3. 모니터링과 알림

| 대상 | 방법 |
|---|---|
| 웹 서비스 상태 | [사실] HTTP 헬스 체크 경로 `/favicon.ico` (2026-12-05 설정). 서버 응답만 확인하며 DB와 로그인 장애는 잡지 못함 |
| 배포, 크론, 서비스 이상 | [사실] Render 알림을 메일로 받음 (`Only failure notifications`) |
| 사람이 검토할 글 | [사실] `claude-cron-review-alert`가 새 검토 거리가 생기면 건수만 메일로 보냄. 글 원문은 보내지 않음 |
| AI 검사에 실패한 글 | [사실] `memoamo-sweep`이 다시 검사를 요청함. 이 경우 메일은 보내지 않음 |
| 서버와 화면 오류 | [사실] `app_errors` 표에 기록 |

- [사실] `/favicon.ico`는 `src/app/favicon.ico`입니다. 파일 이름이나 위치를 바꾸면 헬스 체크 경로도 함께 바꿉니다.

## 4. 복원력

- [사실] OpenAI 호출은 1.5초에서 끊고, 30초 안에 5번 연속 실패하면 60초 동안 부르지 않습니다.
- [사실] 재판정 task는 실행당 60초 제한, 최대 3회 재시도, 누적 5회 실패하면 `failed`로 남깁니다. 글 단위 `idempotencyKey`로 중복 시작을 막습니다.
- [사실] 요청 제한: 채팅은 10초 간격과 10분 15건, 방마다 하루에 쪽지 5장과 방명록 1건입니다.
- [사실] 유튜브 점검은 지울 대상이 `max(10, 전체의 20%)`를 넘으면 지우지 않습니다.
- [사실] 잘못 배포하면 Render에서 이전의 성공한 배포로 되돌립니다. 코드만 돌아가고 DB 변경은 돌아가지 않습니다. 되돌리면 Auto-Deploy가 꺼지므로 수정 뒤 `After CI Checks Pass`로 다시 켭니다.
- [사실] 2026-12-02 로컬에서 검사 실패를 일부러 만든 조건: 즉시 재판정 6.5초, `sweep` 회수 8분 35초.

## 5. 유지보수

- [사실] 장애 대응 담당자: Jimin
- [사실] DB: 유료 인스턴스는 특정 시점 복구(PITR)를 제공합니다. Pro 워크스페이스의 보관 기간은 7일입니다. 복구를 실제로 해 보지는 않았습니다.
- [사실] 스키마 변경은 `db/migrations/`의 번호가 붙은 파일로만 합니다.
- [사실] Workflow는 필요한 표와 열만 허용한 DB 계정 `moderation_worker`를 씁니다.
- [미정] 보안 패치와 의존성 업데이트 주기

장애가 났을 때의 순서

1. 알림 메일과 Render의 Events, Logs를 확인합니다.
2. 배포 직후 생긴 문제면 이전의 성공한 배포로 되돌립니다.
3. 데이터 문제면 쓰기를 멈추고 PITR로 새 DB를 만들어 확인한 뒤 연결을 바꿉니다.
4. 원인을 고쳐 `main`에 반영하고 Auto-Deploy를 `After CI Checks Pass`로 다시 켭니다.

## 6. 확장 [계획]

| 순서 | 할 일 | 이유 |
|---|---|---|
| 1 | 웹 서비스를 유료 인스턴스로 전환 | Free는 15분간 요청이 없으면 멈추고 다시 켜지는 데 약 1분이 걸리며 확장이 안 됨 |
| 2 | 부하 테스트 (k6 등) | 접속이 몰릴 때의 한계 확인 |
| 3 | 자동 확장 설정 | Pro 워크스페이스에서 가능. 유료 인스턴스 필요 |
| 4 | DB까지 확인하는 `/api/health` | 지금 헬스 체크는 서버 응답만 확인 |
| 5 | 사용량에 따라 DB 인스턴스 추가 업그레이드 | 저장 공간과 연결 수 |

## 7. 제출 문구

> `main`에 반영하면 GitHub Actions가 타입 검사, 린트, 테스트를 실행하고, 통과한 코드만 Render가 자동 배포합니다. HTTP 헬스 체크와 실패 알림 메일로 상태를 확인하고, 문제가 생기면 이전 성공 배포로 되돌립니다.

부하 테스트와 자동 확장은 적용하지 않았으므로 문구에 넣지 않습니다.

## 8. 출처

- 공모전 안내: https://extriver.com/event1/
- 확장: https://render.com/docs/scaling
- Free 제한: https://render.com/docs/free
- 헬스 체크: https://render.com/docs/health-checks
- 환경 변수: https://render.com/docs/configure-environment-variables
- 알림: https://render.com/docs/notifications
- 롤백: https://render.com/docs/rollbacks
- DB 백업과 복구: https://render.com/docs/postgresql-backups

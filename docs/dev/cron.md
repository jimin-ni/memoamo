# 정기 작업 (Render Cron Job)과 관리자 알림 메일

- 담당: 윤 (Yoon)
- 상태: 2026-12-03 첫 배포. 브랜치 `yoon-claude/daily-cron`. main에 머지하면 크론의 Branch를 main으로 바꾼다.

## 1. 유튜브 하루 점검 `claude-cron-youtube`

| 항목 | 값 |
|---|---|
| Render 서비스 | `claude-cron-youtube` (`crn-dc84a2h5efls73a996ag`), Memoamo 워크스페이스, Singapore, starter |
| 일정 | `0 19 * * *` (UTC) = 매일 04:00 KST |
| 빌드 / 실행 | `npm ci --omit=dev` / `node scripts/heap-youtube-daily.mjs` |
| 환경 변수 | `DATABASE_URL`, `YOUTUBE_API_KEY`, `ADMIN_MAIL_URL`, `ADMIN_MAIL_SECRET` |
| 쿼터 | 2026-12-03 기준 하루 약 21유닛 (한도 10,000) |

하는 일 (`scripts/heap-youtube-daily.mjs`)

1. 힙의 모든 유튜브 영상을 다시 읽어 제목, 조회수, 올린 채널 이름을 고친다.
2. 더는 힙에 둘 수 없는 영상(지워짐, 비공개, 퍼가기 막힘)의 줄을 지운다. 기준은 가져오기와 같은 `fetchYoutubeVideos`(`src/lib/heap/youtube-api.mjs`)다.
   - 한 번에 지울 수가 `max(10, 전체의 20%)`를 넘으면 지우지 않고 메일로 알린다.
3. 연결된 채널마다 업로드 목록 첫 쪽(최근 50개)을 읽어 힙에 없는 영상을 넣는다. 크리에이터가 빼 둔 영상은 넣지 않는다.
4. 합계 상한(300, 쇼츠·롱폼 한 풀)이 차면 넣지 않는다. 오래된 영상을 밀어내지 않는다. 지난 36시간 안에 올라온 영상을 상한 때문에 못 넣었으면 메일로 알린다.
5. 팬 조각(`heap_pieces`)은 고치지 않고 볼 수 없게 된 수만 로그에 남긴다.

손으로 돌리기: `node --env-file=.env.local scripts/heap-youtube-daily.mjs --dry-run` (DB 쓰기와 메일 없음).

결정 (2026-12-03, 윤)
- 상한은 한 풀 300. 차면 새 영상을 넣지 않고 알린다. 향수 플랫폼이라 오래된 영상을 밀어내지 않는다.
- 볼 수 없게 된 영상은 줄을 지운다.

## 2. 관리자 알림 메일

Google Apps Script 웹 앱이 윤의 Gmail로 보낸다. SMTP 계정이나 비밀번호가 없다.

- 웹 앱 코드: `scripts/apps-script/admin-mail.gs`. script.google.com 프로젝트에 붙여 넣고 웹 앱(실행 계정 나, 액세스 모든 사용자)으로 배포했다.
- 스크립트 속성: `SECRET`(= `ADMIN_MAIL_SECRET`), `RECIPIENTS`(받는 주소, 쉼표로 구분). 받는 주소는 저장소에 두지 않는다.
- 보내는 쪽: `scripts/admin-mail.mjs`의 `sendAdminMail(subject, lines)`. 직접 실행하면 시험 메일 한 통.
- 본문에는 건수, 종류, 방 주소(slug)만 싣는다. 글 원문, 이름, 이메일 주소는 싣지 않는다.
- 개인 Gmail 기준 하루 약 100통(받는 사람마다 1통으로 센다).

## 3. 남은 일

- 검토 대기 알림(자해 보류 글, 검토 대기, 차단 재검토 요청): 메일과 윤 PC 토스트.
- 상한 알림의 윤 PC 토스트.
- main 머지 뒤 크론 Branch를 main으로 바꾸기.

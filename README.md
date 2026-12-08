<img width="1200" height="630" alt="깃허브 썸네일" src="https://github.com/user-attachments/assets/20f79bf4-de14-4545-9bef-6d61a0bb2602" />

# Memoamo

> A Creator's Room Filled Together with Fans

크리에이터 Love Soo의 30-50대 팬들이 그녀의 추억을 공유하고 소속감을 나눌 수 있는 문화를 만들고자 본 웹 프로덕트 Memoamo를 개발했습니다.

Empathy, Belonging, Simplicity 세 가지 키워드를 중심으로 누구나 좋아하는 순간에 공감하고, 함께 쌓아가는 공간 안에서 소속감을 느끼며, 복잡한 사용법 없이 자연스럽게 교류할 수 있는 경험을 만들고자 했습니다.
26-27년도 디자인 트렌드인 Low Fidelity, Collage, Retro 에 영감을 받아 본 프로덕트에 반영했습니다.
Memoamo는 단순히 콘텐츠를 모아두는 아카이브가 아닙니다. AI와 디지털 기술이 완벽함을 쉽게 만들어 내는 시대에, 알고리즘을 탈출하고, 사람의 손길과 취향, 관계가 쌓이며 더욱 특별해지는 공간입니다. 

팬과 크리에이터가 함께 만든 기억이 하나의 방을 채우고, 그 안에서 새로운 추억이 계속 이어지는 경험을 전하고자 합니다.

- 서비스: https://memoamo.xyz
- 데모 영상:  [DEMO VIDEIO](https://youtu.be/0mroDHv5M0c)
- 대상 크리에이터 파트너: Love Soo
- Hack the Audience 해커톤 (Extriver Partners 주최) 출품작

<!-- 화면 캡처 또는 GIF 2~3장: 방 전체, 사진 더미, 쪽지 트리 -->

## 🎮 직접 즐겨 보기

로그인하지 않아도 크리에이터의 방을 둘러볼 수 있습니다. 가입하면 더 많은 기능을 직접 써 볼 수 있어요.

1. **회원가입**: [memoamo.xyz](https://memoamo.xyz)에 들어가 화면 오른쪽 위 내비게이션 바에서 로그인을 누르고 가입합니다. 가입한 계정은 구독자(`public`) 역할로 시작합니다.
2. **방 안의 기능 써 보기**: 구독자 계정으로 글을 쓰고, 읽고, 지우는 기능을 직접 써 볼 수 있습니다.
   - 방명록에 이름 남기기
   - 쪽지를 써서 크리스마스 트리에 걸기, 내가 쓴 쪽지 지우기
   - 오른쪽 아래 채팅 창에서 방 주인과 1:1 대화하기
   - 사진 더미에서 폴라로이드를 집어 뒤집어 보고, 두 번 눌러 영상 보기
3. **내 방 만들기**: 원하면 **마이페이지**의 MY ROOM에서 **내 방 만들기**를 눌러 내 방을 만들 수 있습니다. 방을 꾸민 뒤 주소를 친구에게 공유해 보세요.

## 📑 Table of Contents

- [Memoamo](#memoamo)
- [직접 즐겨 보기](#-직접-즐겨-보기)
- [개발 배경](#-개발-배경)
- [실행 방법](#-실행-방법)
- [폴더 구조](#-폴더-구조)
- [주요 기능](#-주요-기능)
- [동작 방식](#-동작-방식)
- [기술 스택](#-기술-스택)
- [Render 활용](#-render-활용)
  - [적용 상태](#적용-상태)
  - [연결 구조](#연결-구조)
  - [Render 도입 배경](#render-도입-배경)
- [팀](#-팀)
- [라이선스와 출처](#-라이선스와-출처)
<br>

## 📍개발 배경

| 대상 | 풀려는 문제 (가설) |
|---|---|
| 크리에이터 | 지난 콘텐츠가 플랫폼 피드에 묻히고, 팬의 반응이 흩어짐 |
| 팬 | 예전에 본 쇼츠를 다시 찾기 어렵고, 내 흔적이 남지 않음. |


## 📍실행 방법

웹사이트 접속: https://memoamo.xyz

필요 환경: Node.js 24.6.0, PostgreSQL 16

```bash
git clone https://github.com/jimin-ni/memoamo.git
cd memoamo
npm install
cp .env.example .env.local   # 값 채우기
npm run auth:migrate         # 인증 테이블 생성
npm run db:bubble            # db/migrations 적용
npm run dev                  # http://localhost:3000
```

| 환경 변수 | 필수 | 용도 |
|---|---|---|
| `DATABASE_URL` | 필수 | PostgreSQL 연결 |
| `BETTER_AUTH_SECRET` | 필수 | 세션 서명 |
| `BETTER_AUTH_URL` | 필수 | 서비스 주소 |
| `OPENAI_API_KEY` | 선택 | AI Chat Screening |
| `MODERATION_EMAIL_HMAC_KEY` | 선택 | 탈퇴 후 재가입 확인 |
| `YOUTUBE_API_KEY` | 선택 | 채널 가져오기 |
| `PRESENCE_TICKET_SECRET`, `NEXT_PUBLIC_PRESENCE_URL` | 선택 | 함께 있기 |

검사

```bash
npm test
npm run lint
npx tsc --noEmit
```

## 📍폴더 구조

```
src/app          화면과 API
src/components   화면 구성 요소
src/lib          기능별 로직 
db/migrations    SQL 마이그레이션
scripts          DB와 데이터 관리 스크립트
workers/presence 실시간 멀티플레이어 
public           정적 파일과 3D 모델
blender          3D 소품 제작 스크립트
docs             기획 문서와 개발 메모
```


## 📍주요 기능

| 영역 | 내용 |
|---|---|
| 3D 방 | 폴라로이드 사진 더미, 영상 재생, 앨범 책장, 문으로 이동, 시간대 조명 |
| 방 찾기 | 방 목록, 검색, 따라가는 방, 공유 |
| 방 만들기와 꾸미기 | 로그인한 사용자당 1개, 가구와 색, 템플릿 3종, 저장과 되돌리기 |
| 채널 연결 | 유튜브 채널 연결, 링크 추가, 영상 빼기와 되돌리기 |
| 팬의 흔적 | 쪽지 트리(하루 5장, 답장, 공개일), 방명록, TODAY / TOTAL 방문 수 |
| 버블 채팅 | 방 주인과 방문자의 대화, 답장, 5초 간격 갱신 |
| 안전 | 금칙어 사전, 정규식, OpenAI Moderation 검사, 신고, 차단, 재검토 요청 |
| 운영 화면 | 방 주인과 관리자의 검토 화면, 7일·30일 열람 통계, 오류 기록 |
| 함께 있기 | 한 방에 방문자 최대 4명 노출 |
| 결제 | 안내 팝업 구현. PG 미연결 |

## 📍동작 방식

1. 방문자는 로그인 없이 방을 둘러보고 사진 더미에서 영상을 찾아 재생합니다.
2. 쪽지, 방명록, 채팅처럼 흔적을 남길 때 로그인합니다.
3. 남긴 글은 저장 전에 사전, 정규식, OpenAI Moderation 순으로 검사합니다.
4. 방 주인은 방을 꾸미고, 채팅에 답하고, 검토 대기 글을 확인합니다.

```mermaid
flowchart LR
  U[브라우저<br/>Next.js, three.js] -->|HTTPS| W[Render Web Service<br/>Next.js]
  W -->|SQL| DB[(Render PostgreSQL)]
  W -->|글 검사| O[OpenAI Moderation]
  U -.입장 티켓 후 WebSocket.-> P[Cloudflare Durable Objects<br/>함께 있기]
```


## 📍기술 스택

| 구분 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router), React 19, TypeScript |
| 화면 | Tailwind CSS 4, three.js, anime.js |
| 인증 | Better Auth (역할: admin / creator / public) |
| 데이터 | PostgreSQL 16, Drizzle ORM, SQL 마이그레이션 |
| 외부 API | OpenAI Moderation, YouTube Data API v3 |
| 실시간 | 버블은 5초 폴링, 함께 있기는 Cloudflare Workers + Durable Objects |
| 배포 | Render |
| 테스트 | Vitest, ESLint |
| CI | GitHub Actions (타입 검사, 린트, 테스트) |

## 📍Render 활용

### 적용 상태

| Render 기능 | 용도 | 상태 | 코드 위치 |
|---|---|---|---|
| Web Service (Free) | Next.js 화면과 서버 | 배포됨 | `main` |
| PostgreSQL (Singapore, 유료 인스턴스) | 계정, 방, 글, 검토 기록 | 사용 중 | `main` |
| Environment Variables | 비밀값을 저장소 밖에서 관리 | 사용 중 | 대시보드 |
| Auto-Deploy (`After CI Checks Pass`) | CI를 통과한 `main` 커밋만 배포 | 사용 중 | `.github/workflows/ci.yml` |
| Health Check (`/favicon.ico`) | 서버 응답 확인 | 사용 중 | 대시보드 |
| Notifications | 빌드, 배포, 크론 실패를 메일로 알림 | 사용 중 | 대시보드 |
| Workflows (`memoamo-agent`) | AI 검사 실패 글의 재판정 | 배포됨 | `main` |
| Cron Job (`memoamo-sweep`) | 놓친 재판정을 10분마다 요청 | 사용 중 | `main` |
| Cron Job (`claude-cron-youtube`) | 매일 04:00 KST 유튜브 영상 점검 | 사용 중 | `main` |
| Cron Job (`claude-cron-review-alert`) | 10분마다 검토 대기 알림 메일 | 사용 중 | `main` |
| Workflows task `errorLog.analyze` | 오류를 묶어 원인과 제안 작성 | 표(0019~0021) 적용됨, Render 실행 확인 전. 오류 기록 자체는 동작 | `main` |

운영 구성(배포, 모니터링, 복원력, 유지보수, 확장 계획)은 [17. Render 활용과 운영](docs/planning/17-render-devops.md)에 있습니다.

### 연결 구조

```mermaid
flowchart TD
  U[작성자] -->|글 전송| W[Web Service]
  W -->|저장| DB[(PostgreSQL)]
  W -->|검사 실패 시 startTask| R[Workflow<br/>moderation.recheck]
  C[Cron Job<br/>memoamo-sweep] -->|10분마다 startTask| S[Workflow<br/>moderation.sweep]
  S -->|밀린 글마다 실행| R
  R -->|재판정| O[OpenAI Moderation]
  R -->|위반이면 숨김과 기록| DB
  DB -->|다음 폴링에 반영| V[방문자 화면]
  C1[Cron Job<br/>youtube] --> DB
  C2[Cron Job<br/>review-alert] --> DB
  C2 --> M[관리자 메일<br/>Google Apps Script]
  C1 --> M
```

### Render 도입 배경

**Workflows: 검사에 실패한 글을 뒤에서 다시 판정**

- 문제: 사전과 정규식을 통과한 글은 OpenAI 호출이 실패해도 공개됩니다. 장애가 길어지면 AI 검사를 거치지 않은 글이 쌓입니다.
- 해결: 글에 `pending` 표시를 남기고, 전송 응답이 끝난 뒤(`after()`) `moderation.recheck`를 시작합니다. 작성자는 재판정을 기다리지 않습니다.
- 재시도: 실행당 60초 제한과 최대 3회 재시도, 누적 5회 실패하면 `failed`로 남깁니다.
- 중복 방지: `idempotencyKey`(글 단위)와 상태 조건부 UPDATE를 사용합니다.
- 권한 분리: 전용 DB 계정 `moderation_worker`에 필요한 테이블과 열만 허용합니다.
- 규칙 일치: 웹 서비스와 같은 판정 코드(`src/lib/moderation`)를 사용합니다.

**Cron Job: 놓친 작업 회수와 정기 작업**

- Workflows에는 예약 실행 기능이 없어 Cron Job이 task 시작을 요청합니다.
- `memoamo-sweep`: 시작 요청이 누락된 글을 찾아 한 번에 최대 50개(동시 10개)를 처리합니다.
- 유튜브 점검: 제목과 조회수 갱신, 볼 수 없는 영상 정리, 새 영상 추가를 자동으로 합니다.
- 검토 알림: 새 검토 거리가 있을 때만 건수를 메일로 보냅니다. 글 원문은 보내지 않습니다.

**Web Service와 PostgreSQL**

- 화면과 서버를 한 서비스로 배포해 2인 팀의 운영 부담을 줄입니다.
- 웹, Workflow, Cron Job이 같은 DB를 보므로 재판정 결과가 화면에 바로 이어집니다.


## 📍팀

| 이름 | 담당 |
|---|---|
| [김지민](https://www.linkedin.com/in/-jimin-kim-/) | 팀장 |
| [Yoon](https://github.com/yun-gn) | 팀원 |

## 📍라이선스와 출처

- 프로젝트 라이선스: Hack the Audience | Extriver | Creator to CEO Hackathon 제출물
- 3D 모델 일부: Kenney (`public/heap/models/*/License.txt`)
- DB Set: [ProfanityBench](https://huggingface.co/datasets/BibbyResearch/ProfanityBench) (MIT)

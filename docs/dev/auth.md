# 인증(Better Auth) 개발 메모

- 상태: main에 머지됨 (PR #6, #15). 이슈 #3 닫음 (2026-11-12 갱신)
- 기획 근거: `docs/planning/06-auth.md` (Better Auth 확정)
- 버전: `better-auth` 1.7.19 (전체 버전 표는 `docs/planning/03-tech-stack.md` 1-1절)

## 역할 (role)

| 값 | 표시 이름 | 설명 |
|---|---|---|
| `public` | 구독자 | 가입 시 기본 역할 |
| `creator` | 크리에이터 | 가입 화면에서 "예"를 고르면 가입 후 서버 API로 전환. 프로필 사진 등록, 크리에이터 톡 사용. 인증 승인 기능은 추후 추가 |
| `admin` | 관리자 | 사용자 목록 조회 등 관리 API 허용. 가입 화면이나 API로는 설정할 수 없음 |

- 역할 정의: `src/lib/access.ts`
- 관리자 플러그인 설정: `src/lib/auth.ts`

### 가입 시 역할 설정 주의

- Better Auth admin 플러그인이 `role` 필드를 `input: false`로 잠급니다. 가입 요청이나 `additionalFields`로 `role`을 보내면 `FIELD_NOT_ALLOWED`로 실패합니다 (#13).
- 그래서 가입 요청에는 역할을 넣지 않습니다. 가입하면 모두 `public`입니다.
- 크리에이터 전환 (2026-11-30, #151): 방을 만든 `public`이 마이페이지의 "크리에이터로 전환"을 누르면 `POST /api/signup/creator`를 호출합니다. 이 API는 본인 계정만, 방(`heap_rooms`)이 있을 때만 `public`에서 `creator`로 바꿉니다. 방이 없으면 409입니다. 방 만들기 자체는 역할을 바꾸지 않습니다.

## 로컬 실행

팀은 로컬 DB를 쓰지 않고 Render 공유 DB(`cmms-db-01`)를 함께 씁니다.

1. Render 대시보드에서 Postgres의 External Database URL을 복사
2. `.env.example`을 `.env.local`로 복사하고 `DATABASE_URL`에 위 주소를 넣음 (끝에 `?sslmode=verify-full`)
3. `BETTER_AUTH_SECRET`에 긴 임의 문자열을 넣음
4. 테이블 생성(처음 한 번): `npm run auth:migrate`
5. 개발 서버: `npm run dev` → http://localhost:3000

주의: `.env.local`은 Git에 올리지 않습니다. 공유 DB이므로 테스트 계정이 함께 쌓입니다.

## 화면

| 경로 | 상태 | 내용 |
|---|---|---|
| `/` | 로그아웃 | 로그인 안내 |
| `/` | 로그인 | 닉네임, 역할, 이메일, 기능 화면 링크 |
| (팝업) | 공통 | 이메일과 비밀번호 로그인, 가입은 방 안의 로그인 팝업(`onboarding-c/login-popup.tsx`)으로만 한다. `/login`, `/signup` 페이지는 2026-12-09에 없앰 |
| `/features` | 로그인 필요 | 주요 기능 3종 임시 카드 (로그아웃 상태면 `/home?next=/features`로 이동해 로그인 팝업이 뜸) |
| `/creator` | 크리에이터 | 대화방 열기, 프로필 사진, 성격 저장 (`docs/dev/bubble.md`) |
| `/bubble`, `/bubble/[roomId]` | 로그인 필요 | 버블 대화방 목록과 대화 화면. 크리에이터에게는 "구독자"/"크리에이터 톡" 탭 |
| `/bubble/talk`, `/bubble/talk/[chatId]` | 크리에이터 | 크리에이터 톡 목록·검색과 대화 화면. 다른 역할은 `/bubble`로 이동 (PR #27) |

## 확인한 동작

- 가입 시 역할은 `public`. 크리에이터로 가입하면 `/creator`로 이동하고 역할이 `creator`가 됨 (2026-11-11 브라우저 테스트. 가입의 크리에이터 선택은 2026-11-14에 없앰)
- `public` 계정은 `/api/auth/admin/list-users` 호출 시 403
- `admin` 계정은 같은 API 호출 시 사용자 목록 반환
- 로그아웃 상태에서 로그인이 필요한 화면(`/mypage`, `/room/me`, `/bubble/*`, `/creator/*`, `/admin/*`, `/features`, `/plan`) 접근 시 `/home?next=<원래 주소>`로 리다이렉트. 홈 방이 로그인 팝업을 띄우고, 로그인하면 원래 주소로 간다 (`lib/next-path.ts`의 `signInHomeHref`, `room-tour.tsx`)

## 디자인 키 컬러 (로고 이미지 기준, HEX는 추정값)

| 이름 | HEX | 용도 |
|---|---|---|
| key-blue | #8fb0cf | 역할 배지 |
| key-mist | #e6eaec | 배경 |
| key-stone | #9ea09e | 보조 텍스트 |
| key-brown | #6b4e37 | 헤더, 주요 버튼 |

- 이미지에는 PANTONE 로고만 있고 색 번호가 없어서 HEX 값은 눈으로 추정했습니다. 정확한 값은 팬톤 번호를 받은 뒤 바꿔야 합니다.

## 다음 단계

- 크리에이터 인증 승인 화면 (관리자 전용)
- 인증 화면 디자인 다듬기
- 배포 환경 변수: `BETTER_AUTH_URL`과 `BETTER_AUTH_SECRET`은 Render 대시보드의 Environment 탭에 둡니다. 로컬은 `.env.local`에 둡니다 (`docs/planning/03-tech-stack.md` 1-2절)

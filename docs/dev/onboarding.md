# 온보딩 컨셉 B, C 개발 메모

- 상태: 컨셉 C가 첫 화면(`/`)으로 쓰이고 있음 (2026-12-07 기준). 처음 문서는 2026-11-15 시안 비교 단계에서 썼고, 아래 "현재 흐름" 절이 최신입니다. 아래 표와 구조 절의 컨셉 C 설명 중 스크롤 단계 수와 글은 이 절이 우선합니다.
- 브랜치: `jimins-claude/feature-onboarding-c` → `jimins-claude/feature-onboarding-b` (B는 C 위에서 만들었습니다. B 브랜치에 C도 들어 있습니다)
- 머지 순서: C 먼저, 그다음 B
- 기획 근거: `docs/planning/08-design.md` §7-1 (최초 접속자 흐름 A1~A4, B1~B3)

## 현재 흐름 (컨셉 C, 2026-12-07)

1. 대기 화면: 방(힙 엔진)이 `heap:ready`를 보낼 때까지 덮고 스크롤을 막는다 (`loading-screen.tsx`).
2. 스크롤 글 **3단계**: `memories`(01 · MEMORIES), `comfort`, `together`. 단계마다 글 하나와 가구 묶음이 떨어진다 (`story.ts`의 `STEPS`, `TIMELINE`).
3. "Ready to Start?": 보일 때 클릭하거나 키를 누르면 방 안으로 확대된다.
4. 방 안 둘러보기 (`room-tour.tsx`). 오른쪽 위 메뉴에서 함께 있기 팝업(`together-popup.tsx`)을 연다.
5. Esc: 언제든 온보딩을 끝내고 방 안으로 들어간다.
- GA로 보내는 `onboarding_step` 값은 `memories`, `comfort`, `together`, `ready`, `enter`, `skip` (`docs/dev/analytics.md`).

## 화면

| 주소 | 흐름 |
|---|---|
| `/` | 첫 화면. `/onboarding/c`와 같다 |
| `/home` | 홈. 온보딩이 끝난 2번 방 (Esc 로 건너뛴 상태와 같다) |
| `/settings` | 설정 (임시). 컨셉 B 화면, 첫 장 제목만 "setting". 스크롤 연출은 같고, 스크롤 중 노트 바깥을 누르면 `/home` |
| `/onboarding/c` | 대기 화면(큰 대문자 "MEMOAMO" 위에서 덮인 책이 펼쳐지는 로우폴리 아이콘, 방이 뜨면 자동으로 넘어감) → 어두운 화면 "MEMOAMO" → 창문 빛과 빈 2번 방 → 스크롤마다 글과 가구가 번갈아 떨어져 쌓임 → Ready to Start? → 방이 화면 가득 확대 → 방 안 둘러보기 |
| `/onboarding/b` | 책상 위 바인더 노트(링이 아래) → 스크롤하면 아랫장이 링을 지나 위로 넘어와 덮임(3D) → 하드보드 표지가 덮여 앨범 한 권이 되고 책 등이 보이게 세워짐 → 책상이 걷히고 2번 방이 보임 → 카메라가 책장으로 줌인, 앨범이 꽂힌 뒤 줌아웃 → Ready to Start? → 방 안 둘러보기 |
| `/plan` | 나만의 방 결제 안내. 가격이 정해지지 않아 결제 버튼은 비활성 |

방 안 둘러보기(B, C 공통): 종이 안내 팝업("Welcome in.")이 화면 가운데에 떴다가 클릭하거나 3초가 지나면 아래로 내려감, 둘러보기 진행 점(2번 방은 6곳), 3곳을 둘러보면 위에 내비게이션 바(홈, 폴라로이드, 챗, 레터, 로그인, 설정). 왼쪽 위에는 방 이름 대신 Oswald 대문자 "MEMOAMO". 버튼은 큰 픽셀 아이콘(28px)과 한 단어입니다.

| 버튼 | 동작 |
|---|---|
| Home | 처음 들어온 상태: 창과 모드를 닫고 문 앞에 섬 (엔진 `heap:go` `room`) |
| Polaroid | 탁자에 앉아 더미 맨 위 사진을 집음 (`heap:go` `polaroid`) |
| Chat | 탁자에 앉아 휴대폰을 엶 (`heap:go` `phone`). 대화를 누르면 로그인 전에는 로그인 팝업(엔진 `heap:signin`), 로그인 뒤에는 버블 대화 |
| Letter | 아직 없음 |
| Login | 로그인 팝업. 로그인하면 닉네임 |
| Setting | `/settings` |

Esc(컨셉 C): 온보딩 중 언제든 누르면 온보딩을 끝냅니다. 방 안으로 바로 들어가고, 둘러보기를 모두 채운 것으로 보고 내비게이션 바를 엽니다. 첫 화면의 스크롤 안내 아래에 "Press Esc to skip"이 있습니다.

## 구조

| 영역 | 파일 | 내용 |
|---|---|---|
| 페이지 | `src/app/onboarding/[concept]/page.tsx` | B, C는 실제 2번 방(`david`)을 읽어 화면 전체를 덮음 |
| 방 데이터 | `src/lib/heap/room-view.ts` | `loadRoomView`. `/room/[roomId]`에서 옮긴 변환 함수. 동작은 같음 |
| 컨셉 C | `src/components/onboarding-c/concept-c.tsx`, `story.ts` | 스크롤 시간표, 단계별 글, 둘러볼 곳, Esc 건너뛰기 |
| 방 읽기 | `src/components/onboarding-c/onboarding-room.tsx` | `/`와 `/onboarding/[concept]`가 함께 쓰는 서버 컴포넌트 |
| 대기 화면 | `src/components/onboarding-c/loading-screen.tsx`, `.css` | Suspense 대기 화면, 그리고 엔진의 `heap:ready` 전까지 덮는 화면 |
| 컨셉 B | `src/components/onboarding-b/concept-b.tsx`, `pages.tsx`, `doodles.tsx` | 3D 책(CSS 3D), 장 콜라주, 손그림 선 |
| 공통 | `src/components/onboarding-c/room-tour.tsx`, `paper.tsx`, `icons.tsx`, `login-popup.tsx` | 둘러보기, 종이 질감 판과 테이프, Pixelarticons, 로그인 팝업 |
| 엔진 훅 | `src/components/heap/engine/intro.js` | `heap:intro`, `heap:introquery` |
| 엔진 훅 | `src/components/heap/engine/nav.js` | `heap:go`. 보내지 않으면 보통 방은 그대로 |
| 엔진 옵션 | `HeapRoom`의 `signInHere`, 엔진 `opts.askSignIn` | 로그인 전 휴대폰 대화를 누르면 방에 `heap:signin`을 보내 로그인 팝업을 띄움. 모든 방(`/`, `/home`, `/room/[roomId]`)이 켠다. 로그인이 필요한 다른 화면은 `/home?next=...`로 보내 같은 팝업을 띄움 |
| 글꼴 | `src/app/fonts/` | 카페24 PRO Slim(제목·강조: Max·Fit·Air, 자간 -1%, `brand.ts`)과 Pretendard Variable(본문, `onboarding.ts`). "MEMOAMO"와 "Ready to Start?", 방 화면의 단추와 창은 치폴레 디자인 가이드에 따라 Oswald 500(제목, 대문자)과 Nunito(단추, 본문) |

## 변경 사항 (다른 작업자와 AI용 요약)

- 힙 엔진에 `intro.js`를 새로 넣었다.
- `index.js`에 `setupIntro(ctx)` 한 줄을 넣었다.
- `loop.js`의 `roomCam`이 `ctx.introView`(거리 배율, 회전, 책장 줌)를 읽는다.
- `heap:intro`를 보내지 않으면 `introView`는 거리 1, 회전 0, 줌 0이다. 기존 방은 전과 같다.
- `heap:intro` 값: `items`(가구별 0~1), `pile`(사진 더미 0~1), `dist`, `turn`, `focus`(책장 줌 0~1), `album`(책장에 앨범을 꽂을지).
- `heap:intro`에 `null`을 보내면 가구, 사진, 카메라가 제자리로 돌아간다. 꽂은 앨범은 남는다.
- `heap:introquery`는 앨범 자리의 화면 좌표 `{ x, y, h }`를 콜백으로 준다. 책장이 없으면 `null`이다.
- 앨범 자리는 책장 맨 윗칸 왼쪽 끝의 빈칸이다 (책장 지역 좌표 x -0.665).
- 둘러보기 수는 엔진을 읽기만 해서 센다: `heap:mode`(sit, watch, sort)와 창의 `hidden` 속성.
- `/room/[roomId]/page.tsx`의 변환 함수를 `src/lib/heap/room-view.ts`로 옮겼다. 결과는 같다.
- 새 라우트는 `/onboarding/b`, `/onboarding/c`, `/plan`이다.
- DB와 마이그레이션은 바뀌지 않았다. 새 npm 의존성은 없다.

## 로컬에서 보기

```
git fetch origin
git switch jimins-claude/feature-onboarding-b
npm install
npm run dev
```

- `http://localhost:3000/onboarding/b`, `http://localhost:3000/onboarding/c`
- 공유 DB의 2번 방을 읽으므로 `.env.local`의 `DATABASE_URL`이 있어야 합니다. 마이그레이션은 필요 없습니다.
- 로그인은 하지 않아도 됩니다. 로그인 팝업까지 보려면 기존 테스트 계정으로 로그인하세요.

## 알려진 점

- 이 PC에서는 메모리가 부족해 `npm run build`가 빌드 작업 단계에서 실패했습니다. 빌드 작업 수를 2로 줄이면 통과합니다 (`next.config.ts`의 `experimental.cpus`, 커밋하지 않음).
- dev 콘솔의 404 한 건은 2번 방의 유튜브 썸네일입니다. `/room/david`에서도 같습니다.

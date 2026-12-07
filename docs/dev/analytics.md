# GA 이벤트 개발 메모

- 상태: `main`에 있음 (#49 최초, #214 자동화 브라우저 제외, #216 이탈 분석 이벤트). 2026-12-07 작성.
- 코드: `src/lib/analytics.ts`(이벤트 타입과 `trackEvent`), `src/app/layout.tsx`(GTM 스니펫)

## 흐름

화면 코드가 `trackEvent`로 `window.dataLayer`에 넣는다 → 루트 레이아웃의 GTM 컨테이너가 읽는다 → GA4로 넘어간다. GTM은 **맞춤 이벤트 트리거 하나**(이벤트 이름 정규식)와 **GA4 이벤트 태그 하나**로 모든 이벤트를 보낸다.

## 이벤트

| 이벤트 | 매개변수 | 언제 |
|---|---|---|
| `sign_up` | `method`, `user_role` | 가입 성공 (`user_role`은 늘 `public`) |
| `login` | `method`, `user_role` | 로그인 성공 (`/login` 화면과 로그인 팝업) |
| `chat_message_send` | `chat_type` (`bubble_room`, `creator_talk`) | 채팅 전송 |
| `onboarding_step` | `step` (`memories`, `comfort`, `together`, `ready`, `enter`, `skip`) | 온보딩에서 그 단계에 도달 |
| `login_popup_open` | `trigger` (`menu`, `chat`, `guestbook`, `note`, `other`) | 로그인 팝업이 열림 |
| `sign_up_fail` | `reason` | 가입 실패. 화면 검사(`nickname_*`, `age_not_chosen`, `password_mismatch`)와 서버 오류 code(소문자) |
| `login_fail` | `reason` | 로그인 실패. 위와 같음 |

## 지킬 것

- 이메일, 이름, 메시지 내용 같은 개인정보는 보내지 않는다 (Google 정책). `AnalyticsEvent` 타입에 없는 값은 넣지 않는다.
- 이벤트나 매개변수를 추가하면 GTM의 트리거 정규식, 데이터 영역 변수, 태그 매개변수도 함께 고친다. 코드만 고치면 GA에 나타나지 않는다.
- `navigator.webdriver`가 참인 자동화 브라우저(Playwright 등)에서는 GTM을 불러오지 않아 GA에 남지 않는다 (`layout.tsx`).
- GTM 컨테이너 ID는 `layout.tsx`에 있다. 컨테이너 설정 자체는 저장소 밖(GTM 콘솔)에 있다.

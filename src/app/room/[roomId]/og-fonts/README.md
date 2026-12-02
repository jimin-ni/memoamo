# og-fonts

방 공유 카드(`../opengraph-image.tsx`)가 쓰는 글꼴입니다.

- `Cafe24PROSlimMax.woff`, `Cafe24PROSlimFit.woff`: `src/app/fonts/` 의 woff2 를 WOFF 로 바꾼 것입니다. `ImageResponse` 가 woff2 를 읽지 못해서입니다. 글리프와 이름 표는 그대로입니다 (fontTools, 2026-12-02).
- `coverage.json`: 두 글꼴에 모두 있는 글자의 [시작, 끝] 코드포인트 목록입니다. 이름이나 소개에 없는 글자가 있으면 카드가 slug 를 쓰거나 소개를 뺍니다.

## 라이선스

카페24 PRO Slim. Copyright ⓒ Cafe24 Corp. All Rights Reserved. Cafe24 PRO Slim is a trademark of Cafe24.
출처: https://fonts.cafe24.com

카페24 안내 (2026-12-02 확인, 디자인베이스 옮김):
- 개인과 기업 모두 무료이며 상업적으로 쓸 수 있습니다. 글꼴 자체를 유료로 판매하는 것은 금지입니다.
- 웹폰트, 임베드를 포함해 사용 범위 제한 없이 쓸 수 있습니다.
- 수정과 재배포가 가능하며, 수정한 폰트에는 OFL(Open Font License)을 적용해야 합니다.

# 파비콘 모음

지금 쓰는 파비콘은 `src/app/icon.svg`(벡터)와 `src/app/favicon.ico`(SVG를 못 읽는 브라우저용)입니다. 이 폴더에는 바꿔 쓸 수 있는 후보를 둡니다.

| 파일 | 모양 |
|---|---|
| `wave-svg.ico` | 빨간 물결 로고, `icon.svg`에서 만든 것 (지금 쓰는 것) |
| `minimi.ico` | 미니미 얼굴 (바로 전에 쓰던 것) |
| `minimi-source.png` | 미니미 얼굴 원본 그림 (488×405) |
| `wave.ico` | 글자 없는 물결 로고 (이전 버전) |
| `memoamo-logo.ico` | memoamo 글자 로고 |

## 바꾸는 법
원하는 파일을 `src/app/favicon.ico`에 덮어쓰고 `src/app/icon.svg`를 지웁니다. `icon.svg`가 있으면 대부분의 브라우저가 그것을 먼저 씁니다.

```
cp public/favicons/minimi.ico src/app/favicon.ico
rm src/app/icon.svg
```

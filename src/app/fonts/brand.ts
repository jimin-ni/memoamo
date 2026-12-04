import localFont from "next/font/local";
import { Nunito, Oswald } from "next/font/google";

// 사이트 공통 글꼴 (디자인 기준: Chipotle DESIGN.md). 루트 레이아웃의 <html> 에 variable 클래스를 붙인다.
// - 영문 제목: Trade Gothic LT Bold 대체로 Oswald 500, 대문자. 영문 본문: Nunito.
// - 한글 제목: 카페24 PRO Slim. 굵기 세 가지를 따로 묶는다 (Max 굵게, Fit 보통, Air 가늘게). 자간은 -1%(-0.01em).
// - 한글 본문: Pretendard Variable (onboarding.ts 의 --font-oc-body).
// Oswald 와 Nunito 에는 한글 글자가 없으므로, 한 글꼴 목록에 영문 글꼴을 먼저 두면 한글은 다음 글꼴로 넘어간다.
// 묶은 목록은 globals.css 의 --font-display, --font-display-sub, --font-text 이다.
export const oswald = Oswald({
  subsets: ["latin"],
  variable: "--font-oswald",
  display: "swap",
});

export const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

// 카페24 PRO Slim. 파일마다 굵기가 하나뿐이라 글꼴 이름을 따로 둔다.
// weight 를 넓게 잡아 font-weight 가 달라도 브라우저가 가짜 굵게를 만들지 않게 한다.
// Max: 큰 제목(h1, 쪽 제목, 강조 스티커, 카드 제목)
export const titleMax = localFont({
  src: "./Cafe24PROSlimMax.woff2",
  variable: "--font-title-max",
  weight: "100 900",
  display: "swap",
});

// Fit: 부제목(h2, h3, 작은 칸 제목, 사진 설명)
export const titleFit = localFont({
  src: "./Cafe24PROSlimFit.woff2",
  variable: "--font-title-fit",
  weight: "100 900",
  display: "swap",
});

// Air: 손글씨 느낌의 가는 강조 글(.ob-hand)
export const titleAir = localFont({
  src: "./Cafe24PROSlimAir.woff2",
  variable: "--font-title-air",
  weight: "100 900",
  display: "swap",
});

import localFont from "next/font/local";

// 본문 글꼴 Pretendard Variable. 제목과 강조 글꼴(카페24 PRO Slim)은 brand.ts 에 있고 루트 레이아웃에 붙는다.
// CSS 변수로만 내보내고, 쓰는 화면의 바깥 요소에 variable 클래스를 붙인다.
export const pretendard = localFont({
  src: "./PretendardVariable.woff2",
  variable: "--font-oc-body",
  weight: "45 920",
  display: "swap",
});

import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { nunito, oswald, titleAir, titleFit, titleMax } from "@/app/fonts/brand";
import { pretendard } from "@/app/fonts/onboarding";
import { LanguageSync } from "@/components/language-sync";

// 링크 미리보기 기본 그림은 같은 폴더의 opengraph-image.png 이고, 방 링크는 room/[roomId] 의 그림이 덮어쓴다.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: "Memoamo",
  description: "Creator Message Managing System",
  twitter: { card: "summary_large_image" },
};

// Google 태그(GTM 컨테이너). 루트 레이아웃에 두어 모든 페이지에 한 번만 들어갑니다.
const GTM_ID = "GTM-K8CFR6CF";
// 로컬 개발 서버(npm run dev)의 접속은 GA에 남기지 않습니다.
const loadAnalytics = process.env.NODE_ENV === "production";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ko"
      className={`${oswald.variable} ${nunito.variable} ${titleMax.variable} ${titleFit.variable} ${titleAir.variable} ${pretendard.variable} h-full antialiased`}
    >
      <head>
        {loadAnalytics && (
          <>
            <Script
              id="google-tag"
              src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
              strategy="afterInteractive"
            />
            <Script id="google-tag-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
            </Script>
          </>
        )}
      </head>
      <body className="flex min-h-full flex-col">
        <LanguageSync />
        {children}
      </body>
    </html>
  );
}

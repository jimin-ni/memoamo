import "./splash.css";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VARIANTS, Variant } from "./variants";

// 개발 전용: 대기 화면 시안 비교. 지금 대기 화면(책장 넘기기)을 로고 물결로 바꿀 후보 5개. 배포에서는 404.
//   /dev/splash        시안 5개를 카드로 나란히
//   /dev/splash?v=3    시안 3을 실제 대기 화면처럼 전체 화면으로
type Props = { searchParams: Promise<{ v?: string }> };

async function SplashPreview({ searchParams }: Props) {
  const { v } = await searchParams;
  const n = Number(v);
  const picked = VARIANTS.find((x) => x.n === n);

  if (picked) {
    return (
      <div className="sp-full" role="status" aria-label={`시안 ${picked.n} ${picked.name}`}>
        <Variant n={picked.n} k="full" />
        <nav className="sp-nav">
          <Link href="/dev/splash">전체</Link>
          {VARIANTS.map((x) => (
            <Link key={x.n} href={`/dev/splash?v=${x.n}`} aria-current={x.n === picked.n ? "page" : undefined}>
              {x.n}
            </Link>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <main className="sp-page">
      <div className="sp-grid">
        {VARIANTS.map((x) => (
          <Link key={x.n} href={`/dev/splash?v=${x.n}`} className="sp-card">
            <div className="sp-stage">
              <Variant n={x.n} k={`card${x.n}`} />
            </div>
            <div className="sp-caption">
              {x.n}. {x.name}
              <small>{x.note}</small>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function SplashDevPage(props: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={<div className="sp-page" />}>
      <SplashPreview {...props} />
    </Suspense>
  );
}

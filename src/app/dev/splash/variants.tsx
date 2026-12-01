import type React from "react";
import { ICON_PATHS } from "@/components/brand/logo";
import { SplashChannel, SplashDroplets, SplashInk, SplashPulse, SplashWaveLegs } from "./variants-flow";
import { LogoStream } from "@/components/brand/logo-stream";

// 대기 화면 시안: 로고 아이콘(0 0 84 28)으로 물결과 파동을 낸다. 모두 CSS 와 SVG 애니메이션만 쓴다.
// id 는 한 화면에 같은 시안이 둘 이상 그려져도 겹치지 않게 key 로 나눈다.
const ICON = ICON_PATHS[0];

// x 0 부터 width 까지 주기 period, 높이 amp 인 물결 윗선을 가진 채운 도형 (아래는 bottom 까지)
function wavePath(width: number, period: number, amp: number, y: number, bottom: number) {
  const half = period / 2;
  let d = `M0 ${y} q${half / 2} ${-amp} ${half} 0`;
  for (let x = half; x < width; x += half) d += ` t${half} 0`;
  return `${d} V${bottom} H0 Z`;
}

// 물결 줄 하나 (채우지 않는 선)
function waveLine(width: number, period: number, amp: number, y: number) {
  const half = period / 2;
  let d = `M0 ${y} q${half / 2} ${-amp} ${half} 0`;
  for (let x = half; x < width; x += half) d += ` t${half} 0`;
  return d;
}

// 1. 차오르는 물: 흐린 로고 안에 물결 수면이 좌우로 흐르며 차올랐다 빠진다
export function SplashTide({ k }: { k: string }) {
  const clip = `tide-${k}`;
  return (
    <svg className="sp-logo" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={ICON} />
        </clipPath>
      </defs>
      <path d={ICON} className="sp-dim" />
      <g clipPath={`url(#${clip})`}>
        <g className="sp-tide-level">
          <path className="sp-tide-back" d={wavePath(210, 21, 3, 0, 40)} />
          <path className="sp-tide-front" d={wavePath(210, 28, 2.4, 1.5, 40)} />
        </g>
      </g>
    </svg>
  );
}

// 2. 동심 파동: 가운데 로고에서 로고 모양 테두리가 물에 돌 던진 듯 번져 나간다
export function SplashRipple() {
  return (
    <svg className="sp-logo sp-wide" viewBox="-42 -28 168 84" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <path key={i} d={ICON} className="sp-ripple" style={{ animationDelay: `${i * 0.9}s` }} />
      ))}
      <path d={ICON} className="sp-solid sp-ripple-core" />
    </svg>
  );
}

// 3. 출렁이는 띠: 로고를 세로 띠로 잘라 띠마다 시차를 두고 오르내려, 파도가 로고를 지나간다
const STRIPS = 21;
export function SplashSwell({ k }: { k: string }) {
  const w = 84 / STRIPS;
  return (
    <svg className="sp-logo" viewBox="-2 -8 88 44" aria-hidden="true">
      <defs>
        {Array.from({ length: STRIPS }, (_, i) => (
          <clipPath key={i} id={`swell-${k}-${i}`}>
            <rect x={i * w - 0.02} y={-10} width={w + 0.04} height={50} />
          </clipPath>
        ))}
      </defs>
      {Array.from({ length: STRIPS }, (_, i) => (
        <g key={i} clipPath={`url(#swell-${k}-${i})`}>
          <path d={ICON} className="sp-solid sp-swell" style={{ animationDelay: `${(i * -1.8) / STRIPS}s` }} />
        </g>
      ))}
    </svg>
  );
}

// 4. 일렁임: 물 밑에서 보는 것처럼 로고 자체가 일렁인다 (난류 무늬로 모양을 흔든다)
export function SplashShimmer({ k }: { k: string }) {
  const f = `shimmer-${k}`;
  return (
    <svg className="sp-logo" viewBox="-4 -4 92 36" aria-hidden="true">
      <defs>
        <filter id={f} x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.16" numOctaves="2" seed="3" result="n">
            <animate attributeName="baseFrequency" dur="6s" values="0.035 0.16;0.05 0.22;0.035 0.16" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G">
            <animate attributeName="scale" dur="3s" values="1.2;3.2;1.2" repeatCount="indefinite" />
          </feDisplacementMap>
        </filter>
      </defs>
      <path d={ICON} className="sp-solid" filter={`url(#${f})`} />
    </svg>
  );
}

// 5. 수면 반사: 떠 있는 로고 아래로 거꾸로 비친 로고가 물결에 흔들리고, 잔물결 줄이 흐른다
export function SplashReflect({ k }: { k: string }) {
  const f = `reflect-${k}`;
  const fade = `reflect-fade-${k}`;
  const mask = `reflect-mask-${k}`;
  return (
    <svg className="sp-logo sp-tall" viewBox="-4 -6 92 66" aria-hidden="true">
      <defs>
        <filter id={f} x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="turbulence" baseFrequency="0.01 0.3" numOctaves="1" seed="7" result="n">
            <animate attributeName="baseFrequency" dur="5s" values="0.01 0.3;0.012 0.42;0.01 0.3" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={mask} maskUnits="userSpaceOnUse" x="-4" y="30" width="92" height="30">
          <rect x="-4" y="30" width="92" height="30" fill={`url(#${fade})`} />
        </mask>
      </defs>
      <g className="sp-float">
        <path d={ICON} className="sp-solid" />
      </g>
      <g mask={`url(#${mask})`}>
        <g filter={`url(#${f})`}>
          <g className="sp-float-mirror">
            <path d={ICON} className="sp-solid" transform="translate(0 60) scale(1 -1)" />
          </g>
        </g>
      </g>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={waveLine(200, 14 + i * 4, 0.8, 31 + i * 4.5)}
          className="sp-ripple-line"
          style={{ animationDuration: `${3 + i}s`, opacity: 0.35 - i * 0.09, "--shift": `${-(14 + i * 4) * 3}px` } as React.CSSProperties}
        />
      ))}
    </svg>
  );
}

export const VARIANTS = [
  { n: 1, name: "차오르는 물", note: "흐린 로고 안에 물결 수면이 흐르며 차올랐다 빠진다" },
  { n: 2, name: "동심 파동", note: "로고 모양 테두리가 돌 던진 듯 번져 나간다" },
  { n: 3, name: "출렁이는 띠", note: "세로 띠마다 시차를 둬 파도가 로고를 지나간다" },
  { n: 4, name: "일렁임", note: "물 밑에서 보듯 로고 모양이 일렁인다" },
  { n: 5, name: "수면 반사", note: "떠 있는 로고가 물에 비치고 잔물결이 흐른다" },
  { n: 6, name: "물길", note: "왼쪽 아래 끝에서 물이 획을 따라 차올라 오른쪽 아래 끝으로 빠진다" },
  { n: 7, name: "파동 펄스", note: "밝은 물결 띠 세 줄이 시차를 두고 획을 따라 지나간다 (anime.js)" },
  { n: 8, name: "물방울", note: "물방울이 획을 따라 굴러가며 지나간 자리를 적신다 (anime.js)" },
  { n: 9, name: "번지는 물감", note: "테두리 두 줄이 아래 직각 끝에서 일정한 속도로 그려지고 물감이 뒤따른다" },
  { n: 10, name: "출렁 다리", note: "왼쪽 다리부터 차례로 튀어 올라 파도가 로고를 건너간다 (anime.js)" },
  { n: 11, name: "물줄기", note: "6번을 50% 느리게 하고, 획을 마디로 잘라 내려갈 때 빨리 오를 때 천천히 흐른다 (CSS만, JS 없음)" },
] as const;

export function Variant({ n, k }: { n: number; k: string }) {
  if (n === 1) return <SplashTide k={k} />;
  if (n === 2) return <SplashRipple />;
  if (n === 3) return <SplashSwell k={k} />;
  if (n === 4) return <SplashShimmer k={k} />;
  if (n === 5) return <SplashReflect k={k} />;
  if (n === 6) return <SplashChannel k={k} />;
  if (n === 7) return <SplashPulse k={k} />;
  if (n === 8) return <SplashDroplets k={k} />;
  if (n === 9) return <SplashInk k={k} />;
  if (n === 11) return <LogoStream className="sp-logo" />;
  return <SplashWaveLegs k={k} />;
}

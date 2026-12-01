"use client";

import { useEffect, useRef } from "react";
import { animate, stagger, svg } from "animejs";
import { ICON_PATHS } from "@/components/brand/logo";

// 대기 화면 시안 6~10: 로고 왼쪽 아래 직각 끝(0~7.2, y 27.5)에서 출발해 물결 모양 획을 따라
// 오른쪽 아래 직각 끝(76.8~84, y 27.5)까지 흘러간다. 7, 8, 10 은 anime.js 로 움직인다.
const ICON = ICON_PATHS[0];

// 로고 획의 가운데 선. 다리마다 가운데 x 로 오르내리고, 다리 사이 틈의 끝(위 8~9.5, 아래 19.5)에서 반원으로 돈다.
// 양 끝은 로고 아래 끝(27.5)보다 조금 더 내려가 직각 모서리까지 덮는다.
const FLOW =
  "M3.6 29 V8 A3.93 3.93 0 0 1 11.46 8 V19.5 A3.815 3.815 0 0 0 19.09 19.5 V8 A3.82 3.82 0 0 1 26.73 8 " +
  "V19.5 A3.5 3.5 0 0 0 33.73 19.5 V9.5 A2.97 2.97 0 0 1 39.67 9.5 V19.5 A2.83 2.83 0 0 0 45.33 19.5 " +
  "V9.5 A2.745 2.745 0 0 1 50.82 9.5 V19.5 A3.275 3.275 0 0 0 57.37 19.5 V8 A3.805 3.805 0 0 1 64.98 8 " +
  "V19.5 A3.805 3.805 0 0 0 72.59 19.5 V8.5 A3.905 3.905 0 0 1 80.4 8.5 V29";

// 다리 12개의 x 범위 (다리 사이 틈의 가운데에서 자른다). 10번에서 다리마다 따로 움직인다.
const LEG_CUTS = [0, 7.64, 15.27, 22.9, 30.55, 36.9, 42.5, 48.07, 53.57, 61.18, 68.78, 76.39, 84];

function LogoClip({ id }: { id: string }) {
  return (
    <clipPath id={id}>
      <path d={ICON} />
    </clipPath>
  );
}

// 6. 물길: 왼쪽 아래에서 물이 획을 따라 차올라 오른쪽 아래까지 채운 뒤, 같은 방향으로 빠져나간다 (CSS)
export function SplashChannel({ k }: { k: string }) {
  const clip = `channel-${k}`;
  return (
    <svg className="sp-logo" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <LogoClip id={clip} />
      </defs>
      <path d={ICON} className="sp-dim" />
      <g clipPath={`url(#${clip})`}>
        <path d={FLOW} pathLength={1} className="sp-channel" />
      </g>
    </svg>
  );
}

// 7. 파동 펄스: 흐린 로고 속을 밝은 물결 띠 세 줄이 시차를 두고 왼쪽 아래에서 오른쪽 아래로 지나간다 (anime.js)
export function SplashPulse({ k }: { k: string }) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const lines = root.current!.querySelectorAll<SVGPathElement>(".sp-pulse");
    const a = animate(svg.createDrawable(lines), {
      draw: ["0 0", "0 0.16", "0.84 1", "1 1"],
      duration: 2600,
      delay: stagger(420),
      loopDelay: 400,
      ease: "inOutSine",
      loop: true,
    });
    return () => {
      a.revert();
    };
  }, []);
  const clip = `pulse-${k}`;
  const glow = `pulse-glow-${k}`;
  return (
    <svg ref={root} className="sp-logo" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <LogoClip id={clip} />
        <filter id={glow} x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <path d={ICON} className="sp-dim" />
      <g clipPath={`url(#${clip})`}>
        {["#c0744a", "#e3b48f", "#f3eadb"].map((c) => (
          <path key={c} d={FLOW} className="sp-pulse" stroke={c} filter={c === "#c0744a" ? `url(#${glow})` : undefined} />
        ))}
      </g>
    </svg>
  );
}

// 8. 물방울: 물방울 여러 개가 획을 따라 굴러가고, 지나간 자리가 잠깐 밝아졌다 사라진다 (anime.js 모션 패스)
export function SplashDroplets({ k }: { k: string }) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = root.current!;
    const path = el.querySelector<SVGPathElement>(".sp-drop-path")!;
    const drops = el.querySelectorAll<SVGCircleElement>(".sp-drop");
    const trails = el.querySelectorAll<SVGPathElement>(".sp-drop-trail");
    const opts = { duration: 3200, delay: stagger(260), loop: true, ease: "inOutQuad" } as const;
    const a = animate(drops, { ...svg.createMotionPath(path), ...opts });
    const b = animate(drops, { r: [0.6, 2.1, 1.4, 2.1, 0.6], duration: 3200, delay: stagger(260), loop: true, ease: "inOutSine" });
    const c = animate(svg.createDrawable(trails), { draw: ["0 0", "0 0.1", "0.9 1", "1 1"], ...opts });
    return () => {
      a.revert();
      b.revert();
      c.revert();
    };
  }, []);
  const clip = `drops-${k}`;
  return (
    <svg ref={root} className="sp-logo" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <LogoClip id={clip} />
      </defs>
      <path d={ICON} className="sp-dim" />
      <path d={FLOW} className="sp-drop-path" fill="none" stroke="none" />
      <g clipPath={`url(#${clip})`}>
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={FLOW} className="sp-drop-trail" />
        ))}
      </g>
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} className="sp-drop" cx={0} cy={0} r={1.2} />
      ))}
    </svg>
  );
}

// 9. 번지는 물감: 주황에서 크림색으로 물든 물이 획을 따라 흘러가며, 앞뒤 가장자리가 물결처럼 일렁인다 (CSS + SVG 필터)
export function SplashInk({ k }: { k: string }) {
  const clip = `ink-${k}`;
  const f = `ink-edge-${k}`;
  const grad = `ink-grad-${k}`;
  return (
    <svg className="sp-logo" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <LogoClip id={clip} />
        <filter id={f} x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.18 0.25" numOctaves="2" seed="5" result="n">
            <animate attributeName="seed" dur="1.2s" values="5;6;7;8;9" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <linearGradient id={grad} x1="0" y1="0" x2="84" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c0744a" />
          <stop offset="0.5" stopColor="#e3b48f" />
          <stop offset="1" stopColor="#f3eadb" />
        </linearGradient>
      </defs>
      <path d={ICON} className="sp-dim" />
      <g clipPath={`url(#${clip})`}>
        <path d={FLOW} pathLength={1} className="sp-ink" stroke={`url(#${grad})`} filter={`url(#${f})`} />
      </g>
    </svg>
  );
}

// 10. 출렁 다리: 왼쪽 다리부터 오른쪽 다리까지 차례로 튀어 오르며 밝아져, 파도 한 줄이 로고를 건너간다 (anime.js stagger)
export function SplashWaveLegs({ k }: { k: string }) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const legs = root.current!.querySelectorAll<SVGPathElement>(".sp-leg");
    const a = animate(legs, {
      translateY: [0, -4.5, 0],
      opacity: [0.25, 1, 0.25],
      duration: 900,
      delay: stagger(95),
      loopDelay: 700,
      ease: "inOutSine",
      loop: true,
    });
    return () => {
      a.revert();
    };
  }, []);
  return (
    <svg ref={root} className="sp-logo" viewBox="0 -6 84 34" aria-hidden="true">
      <defs>
        {LEG_CUTS.slice(0, -1).map((x, i) => (
          <clipPath key={i} id={`leg-${k}-${i}`}>
            <rect x={x} y={-8} width={LEG_CUTS[i + 1] - x} height={40} />
          </clipPath>
        ))}
      </defs>
      {LEG_CUTS.slice(0, -1).map((_, i) => (
        <g key={i} clipPath={`url(#leg-${k}-${i})`}>
          <path d={ICON} className="sp-solid sp-leg" style={{ opacity: 0.25 }} />
        </g>
      ))}
    </svg>
  );
}

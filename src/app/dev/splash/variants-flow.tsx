"use client";

import { useEffect, useRef } from "react";
import { animate, createTimeline, stagger, svg } from "animejs";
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

// FLOW 를 마디(세로 줄 하나, 반원 하나)로 자른다. 마디마다 시작점과 길이를 재기 위해 끝점을 따라간다.
//   down: 아래로 흐르는 마디(빠름), up: 위로 오르는 마디(느림), turn: 반원
//   x0~x1: 이 마디가 칠할 수 있는 다리 범위(LEG_CUTS 기준). 획 두께(9.5)가 다리 폭보다 넓어
//   옆 다리까지 칠하면, 빠진 자리에 흰 조각이 남는다. 그래서 마디마다 자기 다리만 칠하게 자른다.
//   세로 마디는 위아래로 EXT 만큼 늘려 반원과 겹친다. 맞닿기만 하면 이음매에 검은 실선이 보인다.
//   y0~y1: 칠할 수 있는 높이. 반원은 꺾이는 높이 바깥쪽만 칠하게 자른다.
//   반원은 FLOW 의 반지름(약 3.8)에 두께 9.5 로 그리면 안쪽 획이 중심을 넘어 반대편까지 쐐기처럼 뻗어,
//   물보다 앞에 가는 흰 선이 생긴다. 그래서 반원은 반지름 SECTOR/2, 두께 SECTOR 로 그린다.
//   안쪽 끝이 정확히 중심에 닿아, 중심에서 펼쳐지는 부채꼴이 된다. SECTOR 는 굽이 바깥 끝(중심에서 약 8)보다 크게.
//   len: 속도 계산용 길이. 반원은 원래 반지름 기준(πr)으로 잰다.
type Piece = {
  d: string;
  kind: "down" | "up" | "turn";
  len: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
};
const EXT = 0.6;
const SECTOR = 10;
const legOf = (x: number) => LEG_CUTS.findIndex((c, i) => x >= c && x < LEG_CUTS[i + 1]);
const FLOW_PIECES: Piece[] = (() => {
  const t = FLOW.split(" ");
  const out: Piece[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < t.length; ) {
    const c = t[i][0];
    if (c === "M") {
      x = Number(t[i].slice(1));
      y = Number(t[i + 1]);
      i += 2;
    } else if (c === "V") {
      const ny = Number(t[i].slice(1));
      const s = ny > y ? 1 : -1;
      const leg = legOf(x);
      out.push({
        d: `M${x} ${y - s * EXT} V${ny + s * EXT}`,
        kind: s > 0 ? "down" : "up",
        len: Math.abs(ny - y),
        x0: LEG_CUTS[leg],
        x1: LEG_CUTS[leg + 1],
        y0: -2,
        y1: 30,
      });
      y = ny;
      i += 1;
    } else {
      // "A<rx>" ry rot large sweep x y: 토큰 7개
      const r = Number(t[i].slice(1));
      const sweep = t[i + 4];
      const nx = Number(t[i + 5]);
      const cx = (x + nx) / 2;
      const h = SECTOR / 2;
      // 위쪽 반원(틈 위, y 8~9.5)은 그 높이 위만, 아래쪽 반원(틈 아래, y 19.5)은 그 높이 아래만
      const top = y < 14;
      out.push({
        d: `M${cx - h} ${y} A${h} ${h} 0 0 ${sweep} ${cx + h} ${y}`,
        kind: "turn",
        len: Math.PI * r,
        x0: LEG_CUTS[legOf(x)],
        x1: LEG_CUTS[legOf(nx) + 1],
        y0: top ? -2 : y,
        y1: top ? y : 30,
      });
      x = nx;
      y = Number(t[i + 6]);
      i += 7;
    }
  }
  return out;
})();

// 마디 종류별 속도 배율. 내려갈 때 빨리, 오를 때 천천히 흘러 물처럼 보이게 한다.
const PACE = { down: 0.65, up: 1.35, turn: 1 } as const;

// 11. 물줄기: 6번을 50% 느리게(한 바퀴 5.4초) 하고, 획을 마디로 잘라 마디마다 속도를 달리해
// 내려갈 때는 빨리, 오를 때는 천천히 흐른다. 마디가 끝나는 순간 다음 마디가 이어 받아 끊김 없이 흐른다 (anime.js)
export function SplashStream({ k }: { k: string }) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const els = [...root.current!.querySelectorAll<SVGPathElement>(".sp-stream")];
    const weight = FLOW_PIECES.map((p) => p.len * PACE[p.kind]);
    const total = weight.reduce((a, b) => a + b, 0);
    const FILL = 2500; // 차오르기
    const HOLD = 400; // 가득 찬 채 머무르기
    const tl = createTimeline({ loop: true });
    let at = 0;
    els.forEach((el, i) => {
      const dur = (weight[i] / total) * FILL;
      // svg.createDrawable 은 pathLength="1000" 을 붙이는데, Chromium 은 pathLength 가 붙은 반원 대시를
      // 그릴 때 아직 안 닿은 반원 끝쪽에 얇은 쐐기를 잘못 그린다(물보다 앞서 보이던 흰 선).
      // 그래서 실제 길이로 대시를 직접 움직인다. 대시 L, 틈 L 에서 offset L(빈) 에서 0(가득), -L(빈)
      const L = el.getTotalLength();
      el.setAttribute("stroke-dasharray", `${L} ${L}`);
      el.setAttribute("stroke-dashoffset", `${L}`);
      // 길이 0 대시도 시작점에 가는 선이 남을 수 있어, 차오르기 전과 다 빠진 뒤에는 숨긴다
      tl.set(el, { opacity: 1 }, at);
      tl.add(el, { strokeDashoffset: [L, 0], duration: dur, ease: "linear" }, at);
      tl.add(el, { strokeDashoffset: [0, -L], duration: dur, ease: "linear" }, at + FILL + HOLD);
      tl.set(el, { opacity: 0 }, at + FILL + HOLD + dur);
      at += dur;
    });
    return () => {
      tl.revert();
    };
  }, []);
  const clip = `stream-${k}`;
  return (
    <svg ref={root} className="sp-logo" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <LogoClip id={clip} />
        {FLOW_PIECES.map((p, i) => (
          <clipPath key={i} id={`${clip}-${i}`}>
            <rect x={p.x0} y={p.y0} width={p.x1 - p.x0} height={p.y1 - p.y0} />
          </clipPath>
        ))}
      </defs>
      <path d={ICON} className="sp-dim" />
      <g clipPath={`url(#${clip})`}>
        {FLOW_PIECES.map((p, i) => (
          <g key={i} clipPath={`url(#${clip}-${i})`}>
            <path
              d={p.d}
              className="sp-stream"
              style={{ opacity: 0, strokeWidth: p.kind === "turn" ? SECTOR : undefined }}
            />
          </g>
        ))}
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

// 9. 번지는 물감: 로고 테두리 두 줄이 왼쪽 아래 직각 끝 두 점에서 출발해 일정한 속도로 획을 따라
// 오른쪽 아래 직각 끝 두 점까지 그려지고, 물감이 바로 뒤를 따라 차오른다. 다 차면 같은 방향으로 빠진다 (CSS)
// 두 줄은 디자인 원본의 테두리 선(logo.svg 의 line 판)을 아래 직각 끝에서 나눈 것이다.
//   바깥(위) 줄: (0, 27.5) 에서 (84, 27.5) 까지   안쪽(아래) 줄: (7.2, 27.5) 에서 (76.8, 27.5) 까지
const EDGE_OUTER =
  "M0 27.496 L0 10.055 C0 8.687 0.08 7.311 0.532 6.02 C1.362 3.651 3.338 0 7.636 0 C14 0 14.848 7.5 14.848 8 C14.848 8.5 14.848 19.5 14.848 19.5 C14.848 19.5 14.848 20 15.273 20 C15.697 20 15.697 19.5 15.697 19.5 C15.697 19.5 15.697 8.5 15.697 8 C15.697 7.5 16.545 0 22.909 0 C29.273 0 30.121 8 30.121 8 L30.121 19.5 C30.121 19.5 30.121 20 30.545 20 C30.97 20 30.97 19.5 30.97 19.5 L30.97 8 C30.97 8 30.97 2.5 36.909 2.5 C42 2.5 42 8 42 8 L42 19.5 C42 19.5 42 20 42.5 20 C43 20 43 19.5 43 19.5 L43 8 C43 8 43 2.5 48.072 2.5 C53.144 2.5 53.144 8 53.144 8 L53.144 19.5 C53.144 19.5 53.144 20 53.567 20 C53.99 20 53.99 19.5 53.99 19.5 L53.99 8 C53.99 8 53.99 0 61.175 0 C68.231 0 68.361 7.5 68.361 8 C68.361 8.5 68.361 19.5 68.361 19.5 C68.361 19.5 68.361 20 68.783 20 C69.206 20 69.206 19.5 69.206 19.5 C69.206 19.5 69.206 8.5 69.206 8 C69.206 7.5 70.051 0 76.392 0 C80.678 0 82.646 3.657 83.472 6.026 C83.92 7.313 84 8.685 84 10.048 L84 27.496";
const EDGE_INNER =
  "M7.212 27.496 L7.212 8.5 C7.212 8.5 7.212 8 7.636 8 C8.06 8 8.061 8.5 8.061 8.5 L8.061 19.5 C8.061 19.5 8.061 27.496 15.273 27.496 C22.485 27.496 22.485 19.5 22.485 19.5 L22.485 8.5 C22.485 8.5 22.485 8 22.909 8 C23.333 8 23.333 8.5 23.333 8.5 L23.333 19.5 C23.333 19.5 23.333 27.496 30.545 27.496 C36.485 27.496 36.485 19.5 36.485 19.5 L36.485 10 C36.485 10 36.485 9.5 36.909 9.5 C37.333 9.5 37.333 10 37.333 10 L37.333 17.436 C37.333 18.81 37.117 20.22 37.476 21.546 C37.87 23.007 39.066 24.715 42.5 24.715 C45.901 24.715 47.101 23.039 47.502 21.587 C47.876 20.236 47.649 18.796 47.649 17.394 L47.649 10 C47.649 10 47.649 9.5 48.072 9.5 C48.495 9.5 48.495 10 48.495 10 L48.495 19.5 C48.495 19.5 48.495 27.496 53.99 27.496 C60.753 27.496 60.753 19.5 60.753 19.5 L60.753 8.5 C60.753 8.5 60.753 8 61.175 8 C61.598 8 61.598 8.5 61.598 8.5 L61.598 19.5 C61.598 19.5 61.598 27.496 68.783 27.496 C75.969 27.496 75.969 19.5 75.969 19.5 L75.969 8.5 C75.969 8.5 75.969 8 76.392 8 C76.814 8 76.814 8.5 76.814 8.5 L76.814 27.496";

export function SplashInk({ k }: { k: string }) {
  const clip = `ink-${k}`;
  const grad = `ink-grad-${k}`;
  return (
    <svg className="sp-logo" viewBox="-1 -1 86 30" aria-hidden="true">
      <defs>
        <LogoClip id={clip} />
        <linearGradient id={grad} x1="0" y1="0" x2="84" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c0744a" />
          <stop offset="0.5" stopColor="#e3b48f" />
          <stop offset="1" stopColor="#f3eadb" />
        </linearGradient>
      </defs>
      <path d={ICON} className="sp-dim" />
      <g clipPath={`url(#${clip})`}>
        <path d={FLOW} pathLength={1} className="sp-ink" stroke={`url(#${grad})`} />
      </g>
      <path d={EDGE_OUTER} pathLength={1} className="sp-edge" stroke={`url(#${grad})`} />
      <path d={EDGE_INNER} pathLength={1} className="sp-edge" stroke={`url(#${grad})`} />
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

import "./logo-stream.css";
import type React from "react";
import { useId } from "react";
import { ICON_PATHS } from "./logo";
import { FLOW, LEG_CUTS } from "./logo-flow";

// 물줄기 로고 (대기 화면, /dev/splash 시안 11): 흐린 로고 속을 물이 왼쪽 아래 끝에서 획을 따라 차올라
// 오른쪽 아래 끝까지 채운 뒤, 같은 방향으로 빠진다.
// 획을 마디(세로 줄 하나, 반원 하나)로 잘라 내려갈 때는 빨리, 오를 때는 천천히 흐른다.
// 대기 화면용이라 JS 없이 CSS 만으로 움직인다. 서버가 보낸 HTML 이 뜨는 순간부터 돌고,
// 하이드레이션을 기다리지 않는다. 마디마다 시작 시각이 달라 @keyframes 를 마디별로 만든다.
// 상태가 없어 서버 컴포넌트와 클라이언트 컴포넌트 어디서나 쓸 수 있다.
// 대기 화면에서는 logo-stream-live.tsx 가 이 SVG 를 먼저 띄우고, 하이드레이션 뒤에 같은 그림을 워커 캔버스로 넘겨 받는다.
export const ICON = ICON_PATHS[0];

// 한 바퀴 5.4초: 차오르기 2.5초, 가득 찬 채 0.4초, 빠지기 2.5초
export const FILL = 2500;
export const HOLD = 400;
export const CYCLE = FILL + HOLD + FILL;

// 마디 종류별 속도 배율. 내려갈 때 빨리, 오를 때 천천히 흘러 물처럼 보이게 한다.
const PACE = { down: 0.65, up: 1.35, turn: 1 } as const;

// 마디 그리기 규칙
//   x0~x1: 칠할 수 있는 다리 범위(LEG_CUTS 기준). 획 두께(9.5)가 다리 폭보다 넓어
//   옆 다리까지 칠하면, 빠진 자리에 흰 조각이 남는다. 그래서 마디마다 자기 다리만 칠하게 자른다.
//   세로 마디는 위아래로 EXT 만큼 늘려 반원과 겹친다. 맞닿기만 하면 이음매에 검은 실선이 보인다.
//   y0~y1: 칠할 수 있는 높이. 반원은 꺾이는 높이 바깥쪽만 칠하게 자른다.
//   반원은 FLOW 의 반지름(약 3.8)에 두께 9.5 로 그리면 안쪽 획이 중심을 넘어 반대편까지 쐐기처럼 뻗어,
//   물보다 앞에 가는 흰 선이 생긴다. 그래서 반원은 반지름 SECTOR/2, 두께 SECTOR 로 그린다.
//   안쪽 끝이 정확히 중심에 닿아, 중심에서 펼쳐지는 부채꼴이 된다. SECTOR 는 굽이 바깥 끝(중심에서 약 8)보다 크게.
//   pathLength 는 쓰지 않는다. Chromium 은 pathLength 가 붙은 반원 대시를 그릴 때 아직 안 닿은 반원 끝쪽에
//   얇은 쐐기를 잘못 그린다. 그래서 대시는 실제 길이(L)로 잰다.
//   pace: 속도 계산용 길이. 반원은 원래 반지름 기준(πr)으로 잰다.
export type Piece = { d: string; L: number; pace: number; width?: number; x0: number; x1: number; y0: number; y1: number };
const EXT = 0.6;
const SECTOR = 10;
const legOf = (x: number) => LEG_CUTS.findIndex((c, i) => x >= c && x < LEG_CUTS[i + 1]);

export const PIECES: Piece[] = (() => {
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
        L: Math.abs(ny - y) + 2 * EXT,
        pace: Math.abs(ny - y) * (s > 0 ? PACE.down : PACE.up),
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
        L: Math.PI * h,
        pace: Math.PI * r * PACE.turn,
        width: SECTOR,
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

// 마디마다 한 바퀴(CYCLE) 안에서 차오르기 시작하는 시각(at)과 걸리는 시간(dur). 앞 마디가 끝나는 순간 다음 마디가 이어 받는다.
// 빠지기는 at + FILL + HOLD 에 시작해 같은 dur 동안 빠진다. 워커 캔버스(logo-stream.worker.ts)도 같은 값으로 그린다.
export const TIMING: { at: number; dur: number }[] = (() => {
  const total = PIECES.reduce((a, p) => a + p.pace, 0);
  let at = 0;
  return PIECES.map((p) => {
    const t = { at, dur: (p.pace / total) * FILL };
    at += t.dur;
    return t;
  });
})();

// 차오르기 전과 다 빠진 뒤에는 visibility: hidden 으로 숨긴다. 길이 0 대시도 시작점에 가는 선이 남을 수 있어서다.
// visibility 는 hidden 과 visible 사이 구간 내내 visible 로 보간되어, 칠하는 동안에만 보인다.
const KEYFRAMES = (() => {
  const pct = (ms: number) => `${((ms / CYCLE) * 100).toFixed(4)}%`;
  return PIECES.map((p, i) => {
    const { at, dur } = TIMING[i];
    const drain = at + FILL + HOLD;
    const L = p.L.toFixed(3);
    return (
      `@keyframes logo-stream-${i}{` +
      `0%,${pct(at)}{stroke-dashoffset:${L};visibility:hidden}` +
      `${pct(at + dur)},${pct(drain)}{stroke-dashoffset:0;visibility:visible}` +
      `${pct(drain + dur)},100%{stroke-dashoffset:-${L};visibility:hidden}}`
    );
  }).join("");
})();

export function LogoStream({ className }: { className?: string }) {
  // 한 화면에 여러 개(대기 화면 겹침, 시안 카드)가 떠도 clipPath id 가 겹치지 않게
  const clip = `logo-stream-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg className={className ? `logo-stream ${className}` : "logo-stream"} viewBox="0 0 84 28" aria-hidden="true">
      <style>{KEYFRAMES}</style>
      <defs>
        <clipPath id={clip}>
          <path d={ICON} />
        </clipPath>
        {PIECES.map((p, i) => (
          <clipPath key={i} id={`${clip}-${i}`}>
            <rect x={p.x0} y={p.y0} width={p.x1 - p.x0} height={p.y1 - p.y0} />
          </clipPath>
        ))}
      </defs>
      <path d={ICON} className="logo-stream-dim" />
      <g clipPath={`url(#${clip})`}>
        {PIECES.map((p, i) => (
          <g key={i} clipPath={`url(#${clip}-${i})`}>
            <path
              d={p.d}
              className="logo-stream-piece"
              strokeDasharray={`${p.L.toFixed(3)} ${p.L.toFixed(3)}`}
              style={{ strokeWidth: p.width, "--logo-stream-name": `logo-stream-${i}` } as React.CSSProperties}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

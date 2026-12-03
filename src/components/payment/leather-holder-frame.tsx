// 가죽 전표 홀더 틀: 버건디 가죽 받침 + 흰 종이 + 위쪽을 덮는 말린 갈색 가죽 플랩. 모양은 leather-holder.css.
// 종이 안에는 무엇이든 넣는다 (children). SVG 템플릿은 <img src="/payment/template.svg" className="block h-auto w-full" /> 처럼
// 너비에 맞추면 viewBox 비율 그대로 들어간다. children 이 없으면 시험용 더미 템플릿을 보인다.
// 질감(가죽 입자, 종이 결, 스튜디오 바닥)은 이 파일이 그리는 SVG 필터(feTurbulence + feDiffuseLighting)로 만든다. 외부 그림은 쓰지 않는다.
//
// studio: 둘레에 베이지 스튜디오 바닥을 깐다 (전시용). 팝업에서는 끄고 백드롭을 쓴다.
// sheetClassName: 종이 스크롤 칸의 높이 등 (예: "h-[640px]"). 넘치는 내용은 종이 안에서 스크롤하며 플랩 밑으로 들어간다.
import "./leather-holder.css";
import { useId, type ReactNode } from "react";

export function LeatherHolderFrame({
  children,
  studio = false,
  className = "",
  sheetClassName = "",
  overlay,
}: {
  children?: ReactNode;
  studio?: boolean;
  className?: string;
  sheetClassName?: string;
  // 플랩 위에 얹을 것 (닫기 단추 등). 홀더 기준 absolute 로 놓는다
  overlay?: ReactNode;
}) {
  // 필터 id 는 화면에 여러 개 있어도 겹치지 않게
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const leather = `lh-leather-${uid}`;
  const paper = `lh-paper-${uid}`;

  const frame = (
    <div className={`lh ${studio ? "" : className}`}>
      <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
        <defs>
          {/* 가죽 입자: 잔 노이즈를 빛으로 올려 오돌토돌한 면을 만든다 */}
          <filter id={leather} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="7" result="noise" />
            <feDiffuseLighting in="noise" lightingColor="#ffffff" surfaceScale="1.6" result="lit">
              <feDistantLight azimuth="235" elevation="52" />
            </feDiffuseLighting>
            <feColorMatrix in="lit" type="saturate" values="0" />
          </filter>
          {/* 종이 결: 가로로 늘인 노이즈를 낮은 빛으로 (섬유가 가로로 흐른다) */}
          <filter id={paper} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.55" numOctaves="2" seed="3" result="fiber" />
            <feDiffuseLighting in="fiber" lightingColor="#ffffff" surfaceScale="0.6" result="lit">
              <feDistantLight azimuth="90" elevation="70" />
            </feDiffuseLighting>
            <feColorMatrix in="lit" type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      <div className="lh-holder">
        <Grain filter={leather} />
        <span className="lh-stitch" aria-hidden="true" />
        <div className="lh-sheet">
          <Grain filter={paper} />
          <div className={`lh-scroll ${sheetClassName}`}>{children ?? <DummyTemplate />}</div>
        </div>
      </div>

      <div className="lh-flap" aria-hidden="true">
        <div className="lh-flap-face">
          <Grain filter={leather} />
        </div>
      </div>
      {overlay}
    </div>
  );

  if (!studio) return frame;
  return (
    <div className={`lh-studio ${className}`}>
      <Grain filter={paper} />
      {frame}
    </div>
  );
}

function Grain({ filter }: { filter: string }) {
  return (
    <svg className="lh-grain" aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <rect width="100%" height="100%" filter={`url(#${filter})`} />
    </svg>
  );
}

// 시험용 더미 템플릿 (380 x 560). 실제 템플릿을 넣기 전 자리 잡기용
function DummyTemplate() {
  return (
    <svg viewBox="0 0 380 560" className="block h-auto w-full" role="img" aria-label="Template placeholder">
      <text x="28" y="56" fill="#451400" fontSize="30" fontFamily="var(--font-display)">
        TEMPLATE
      </text>
      {[130, 260].map((y) => (
        <g key={y}>
          <rect x="28" y={y} width="160" height="22" fill="#e8ddd6" />
          <line x1="28" y1={y + 34} x2="352" y2={y + 34} stroke="#451400" strokeWidth="1.5" />
          <rect x="28" y={y + 52} width="120" height="14" fill="#efe8e3" />
          <rect x="200" y={y + 52} width="80" height="14" fill="#efe8e3" />
        </g>
      ))}
      <rect x="24" y="420" width="332" height="41" rx="5" fill="none" stroke="#451400" />
      <rect x="24" y="473" width="332" height="54" rx="5" fill="#ad2118" />
    </svg>
  );
}

"use client";

import "./logo-stream.css";
import { useEffect, useRef, useState } from "react";
import { CYCLE, FILL, HOLD, ICON, LogoStream, PIECES, TIMING } from "./logo-stream";

// 대기 화면의 물줄기 로고. 처음에는 CSS 로 도는 SVG(LogoStream)를 그대로 보여 준다: 서버 HTML 이 뜨는 순간부터 돈다.
// 하이드레이션 뒤에는 같은 그림을 워커의 OffscreenCanvas 로 넘긴다(logo-stream.worker.ts).
// CSS 의 stroke-dashoffset 애니메이션은 메인 스레드에서 돌아, 방 엔진이 뜨는 동안 물줄기가 멈칫했다.
// 워커는 메인 스레드가 바빠도 제 박자로 그린다. 캔버스가 첫 장을 그리면 SVG 를 숨긴다.
// OffscreenCanvas 를 못 쓰거나 움직임 줄이기를 켠 브라우저는 SVG 를 그대로 둔다.
// active: false 가 되면(대기 화면이 사라지는 중) 페이드가 끝날 즈음 워커를 멈춘다.
const STOP_AFTER_MS = 1000;

export function LogoStreamLive({ className, active = true }: { className?: string; active?: boolean }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [handoff, setHandoff] = useState(false);
  // 처음부터 사라지는 중이면 워커를 띄우지 않는다. 그 뒤로 active 가 바뀌어도 워커를 다시 띄우지 않는다.
  const startActive = useRef(active);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !startActive.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof OffscreenCanvas === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return;

    // 캔버스는 effect 안에서 만든다. transferControlToOffscreen 은 캔버스마다 한 번뿐이라,
    // 개발 모드에서 effect 가 두 번 돌아도 매번 새 캔버스를 쓴다.
    const canvas = document.createElement("canvas");
    canvas.className = "logo-stream-canvas";
    canvas.setAttribute("aria-hidden", "true");
    wrap.appendChild(canvas);

    // CSS 애니메이션이 지금 한 바퀴의 어디쯤인지 읽어, 캔버스가 같은 자리에서 이어 그리게 한다
    const anim = wrap.querySelector(".logo-stream-piece")?.getAnimations()[0];
    const elapsed = typeof anim?.currentTime === "number" ? anim.currentTime : 0;
    const epoch = performance.timeOrigin + performance.now() - elapsed;

    let worker: Worker;
    try {
      worker = new Worker(new URL("./logo-stream.worker.ts", import.meta.url));
    } catch {
      canvas.remove();
      return;
    }
    workerRef.current = worker;
    worker.onmessage = (e: MessageEvent<{ type: string }>) => {
      if (e.data.type === "drawn") setHandoff(true);
    };
    const offscreen = canvas.transferControlToOffscreen();
    const size = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      worker.postMessage({ type: "size", width: r.width * dpr, height: r.height * dpr });
    };
    worker.postMessage(
      {
        type: "init",
        canvas: offscreen,
        icon: ICON,
        pieces: PIECES.map(({ d, L, width, x0, x1, y0, y1 }) => ({ d, L, width, x0, x1, y0, y1 })),
        timing: TIMING,
        fill: FILL,
        hold: HOLD,
        cycle: CYCLE,
        epoch,
      },
      [offscreen],
    );
    size();
    const ro = new ResizeObserver(size);
    ro.observe(wrap);

    return () => {
      ro.disconnect();
      worker.terminate();
      workerRef.current = null;
      canvas.remove();
      setHandoff(false);
    };
  }, []);

  // 사라지는 중: 페이드가 끝날 때까지는 계속 그리고, 그 뒤에 멈춘다.
  useEffect(() => {
    if (active) return;
    const id = setTimeout(() => workerRef.current?.postMessage({ type: "stop" }), STOP_AFTER_MS);
    return () => clearTimeout(id);
  }, [active]);

  return (
    <span ref={wrapRef} className={className ? `logo-stream-live ${className}` : "logo-stream-live"}>
      <LogoStream className={handoff ? "logo-stream-handed" : undefined} />
    </span>
  );
}

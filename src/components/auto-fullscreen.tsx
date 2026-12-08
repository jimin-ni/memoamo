"use client";

import { useEffect } from "react";

// 사이트에 들어온 뒤 첫 클릭이나 키 입력에서 화면 전체를 전체화면으로 바꾼다. 탭마다 한 번만 시도한다.
// 브라우저는 사용자 입력 없이 전체화면을 허락하지 않고, Esc 로 나온 사람을 다시 가두지 않으려고 sessionStorage 에 남긴다.
const TRIED_KEY = "memoamo-fullscreen-tried";

export function AutoFullscreen() {
  useEffect(() => {
    if (!document.fullscreenEnabled) return;
    try {
      if (sessionStorage.getItem(TRIED_KEY)) return;
    } catch {
      return;
    }
    const enter = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === "Escape") return;
      stop();
      try {
        sessionStorage.setItem(TRIED_KEY, "1");
      } catch {}
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    };
    const stop = () => {
      window.removeEventListener("click", enter, true);
      window.removeEventListener("keydown", enter, true);
    };
    window.addEventListener("click", enter, true);
    window.addEventListener("keydown", enter, true);
    return stop;
  }, []);
  return null;
}

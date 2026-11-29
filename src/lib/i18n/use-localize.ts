"use client";

// 서버가 준 안내 글을 고른 언어로 바꾸는 함수 (server-text.ts 의 localize). 화면 컴포넌트에서 쓴다.
// 두 함수 모두 언어가 바뀔 때만 새로 만든다 (useCallback 의 의존성에 넣어도 된다).
import { useCallback } from "react";
import { useLanguage } from "@/lib/settings/prefs";
import { localize } from "./server-text";

export function useLocalize(): (text: string | null | undefined) => string {
  const lang = useLanguage();
  return useCallback((text: string | null | undefined) => localize(text, lang), [lang]);
}

// 두 언어를 같이 적고 고른 언어를 쓰는 함수: const tx = useTx(); tx("저장", "Save")
export function useTx(): (ko: string, en: string) => string {
  const lang = useLanguage();
  return useCallback((ko: string, en: string) => (lang === "en" ? en : ko), [lang]);
}

"use client";

// 서버가 준 안내 글을 고른 언어로 바꾸는 함수 (server-text.ts 의 localize). 화면 컴포넌트에서 쓴다.
import { useLanguage } from "@/lib/settings/prefs";
import { localize } from "./server-text";

export function useLocalize(): (text: string | null | undefined) => string {
  const lang = useLanguage();
  return (text) => localize(text, lang);
}

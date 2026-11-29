"use client";

// 고른 언어의 글 한 토막. 서버 컴포넌트에서도 쓸 수 있다: <T ko="방 둘러보기" en="Browse rooms" />
// 서버 렌더는 기본 언어(ko)로 그리고, 영어를 고른 사람은 뜬 뒤 바뀐다 (설정이 localStorage 에 있어서).
import type { ComponentProps } from "react";
import { useLanguage } from "@/lib/settings/prefs";
import { localize } from "@/lib/i18n/server-text";

export function T({ ko, en }: { ko: string; en: string }) {
  return useLanguage() === "en" ? en : ko;
}

// 서버가 만든 안내 글(한국어 원문)을 고른 언어로 보인다 (src/lib/i18n/server-text.ts). 예: <L text="나만 남은 대화" />
export function L({ text }: { text: string }) {
  return localize(text, useLanguage());
}

// 안내 글(placeholder)이 고른 언어를 따르는 입력칸. 서버 컴포넌트의 폼에서 쓴다.
export function TInput({ ko, en, ...props }: { ko: string; en: string } & Omit<ComponentProps<"input">, "placeholder">) {
  return <input {...props} placeholder={useLanguage() === "en" ? en : ko} />;
}

"use client";

// 고른 언어의 글 한 토막. 서버 컴포넌트에서도 쓸 수 있다: <T ko="방 둘러보기" en="Browse rooms" />
// 서버 렌더는 기본 언어(ko)로 그리고, 영어를 고른 사람은 뜬 뒤 바뀐다 (설정이 localStorage 에 있어서).
import { useLanguage } from "@/lib/settings/prefs";

export function T({ ko, en }: { ko: string; en: string }) {
  return useLanguage() === "en" ? en : ko;
}

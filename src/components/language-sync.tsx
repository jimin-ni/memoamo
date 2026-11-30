"use client";

// 고른 언어를 <html lang> 과 쿠키(서버 액션이 읽는다)에 맞춘다. 루트 레이아웃에 한 번 둔다.
import { useEffect } from "react";
import { useLanguage } from "@/lib/settings/prefs";
import { LANGUAGE_COOKIE } from "@/lib/i18n";

export function LanguageSync() {
  const language = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
    document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
  }, [language]);
  return null;
}

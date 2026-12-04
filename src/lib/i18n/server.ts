// 서버에서 보는 사람의 언어를 읽는다 (쿠키). 서버 액션과 API 처럼 요청마다 도는 곳에서만 부른다.
// 페이지 렌더에서 부르면 동적 렌더가 되므로, 페이지의 글은 <T ko en /> 로 브라우저에서 고른다.
import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE, isLanguage, type Language } from "./index";

export async function getLanguage(): Promise<Language> {
  try {
    const v = (await cookies()).get(LANGUAGE_COOKIE)?.value;
    return isLanguage(v) ? v : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

// 고른 언어의 글. 예: (await tr())("로그인이 필요해요.", "Please log in.")
export async function tr(): Promise<(ko: string, en: string) => string> {
  const lang = await getLanguage();
  return (ko, en) => (lang === "en" ? en : ko);
}

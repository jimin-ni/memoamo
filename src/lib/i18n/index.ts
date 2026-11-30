// 화면 글의 언어 (ko 한국어, en 영어). 서버와 브라우저가 함께 쓴다.
// - 고른 언어는 브라우저 localStorage(설정 prefs.ts)에 남고, 서버가 읽을 수 있게 쿠키(LANGUAGE_COOKIE)에도 똑같이 적는다.
// - 브라우저 화면: useLanguage() (src/lib/settings/prefs.ts) 또는 <T ko en /> (src/components/t.tsx)
// - 서버 액션·API 의 안내 글: getLanguage() (src/lib/i18n/server.ts)
// - 방 엔진(heap/engine): tr(ko, en) (src/components/heap/engine/lang.js)
// 사람이 쓴 글(채팅, 방명록, 편지의 내용과 이름)은 바꾸지 않는다. 안내 글, 단추, 제목만 바꾼다.
export const LANGUAGES = ["ko", "en"] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = "ko";

export const LANGUAGE_COOKIE = "cmms-lang";

export const isLanguage = (v: unknown): v is Language => LANGUAGES.includes(v as Language);

// 숫자, 날짜를 쓸 때의 지역 이름
export const LOCALES: Record<Language, string> = { ko: "ko-KR", en: "en-US" };

// 두 언어 글 한 쌍
export type Bi = { ko: string; en: string };

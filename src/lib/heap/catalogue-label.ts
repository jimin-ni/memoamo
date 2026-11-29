// 가구 카탈로그(public/heap/models/catalogue.json)의 이름을 고른 언어로.
// 카탈로그 이름은 한국어(직접 고른 가구)와 영어(Kenney 원래 이름)가 섞여 있다. 영어 화면에서 한국어 이름은 id 를 풀어 쓴다
// (예: bedDouble -> "Bed Double"). 한국어 화면은 카탈로그 이름 그대로다.
import type { Language } from "@/lib/i18n";

const HANGUL = /[가-힣]/;

export function catalogueLabel(entry: { id: string; label?: string }, lang: Language): string {
  const label = entry.label ?? entry.id;
  if (lang === "ko" || !HANGUL.test(label)) return label;
  return entry.id
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

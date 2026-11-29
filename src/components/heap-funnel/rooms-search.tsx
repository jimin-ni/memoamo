"use client";

// /rooms 의 검색 줄. 안내 글이 고른 언어를 따르도록 브라우저 컴포넌트로 둔다 (폼은 GET 으로 /rooms?q= 에 보낸다).
import { useTx } from "@/lib/i18n/use-localize";

export function RoomsSearch({ query, maxLength }: { query: string; maxLength: number }) {
  const tx = useTx();
  return (
    <form action="/rooms" method="get" role="search" className="mt-6 flex gap-2">
      <input
        name="q"
        type="search"
        defaultValue={query}
        maxLength={maxLength}
        placeholder={tx("크리에이터 이름이나 방 이름으로 찾기", "Search by creator or room name")}
        aria-label={tx("미니홈 검색", "Search rooms")}
        autoComplete="off"
        className="min-w-0 flex-1 h-10 rounded-sm border border-ash bg-white px-4 text-sm"
      />
      <button type="submit" className="inline-flex h-[35px] items-center justify-center rounded-sm border border-black bg-ink px-3 text-sm font-bold uppercase text-white hover:bg-ink-soft">
        {tx("검색", "Search")}
      </button>
    </form>
  );
}

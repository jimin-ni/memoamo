"use client";

// 화면 하나가 그리다 멈췄을 때의 오류 화면. 오류는 app_errors 에 기록한다 (lib/errors/report.ts).
import { useEffect } from "react";
import { reportVisibleError } from "@/lib/errors/report";
import { useTx } from "@/lib/i18n/use-localize";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const tx = useTx();
  useEffect(() => reportVisibleError(error), [error]);
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center text-ink">
      <h2 className="text-lg font-bold">{tx("화면을 불러오지 못했어요", "Something went wrong")}</h2>
      <p className="text-sm text-ink-soft">{tx("잠시 뒤 다시 시도해 주세요.", "Please try again in a moment.")}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="inline-flex h-[35px] items-center justify-center rounded-sm border border-black bg-ink px-3 text-sm font-bold uppercase text-white hover:bg-ink-soft"
      >
        {tx("다시 시도", "Try again")}
      </button>
    </main>
  );
}

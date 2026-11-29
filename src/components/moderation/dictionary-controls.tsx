"use client";

// 판정 사전 관리 화면의 허용 목록 입력과 삭제 버튼. 결과는 서버에서 다시 그린다.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addAllowAction, removeAllowAction } from "@/lib/moderation/dictionary-actions";
import type { DictWriteResult } from "@/lib/moderation/dictionary-repo";
import { useLocalize, useTx } from "@/lib/i18n/use-localize";

const BTN = "rounded-sm border border-ink px-2 py-0.5 text-xs font-bold hover:bg-cream disabled:opacity-50";
const INPUT = "rounded-sm border border-hairline bg-white px-2 py-1 text-sm";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const localize = useLocalize();
  const run = (action: () => Promise<DictWriteResult>, onOk?: () => void) =>
    start(async () => {
      const r = await action();
      if (r.ok) {
        setError(null);
        onOk?.();
        router.refresh();
      } else setError(r.error);
    });
  return { pending, error: error && localize(error), run };
}

export function AddAllowForm() {
  const { pending, error, run } = useRun();
  const tx = useTx();
  const [term, setTerm] = useState("");
  const [note, setNote] = useState("");
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addAllowAction(term, note), () => {
          setTerm("");
          setNote("");
        });
      }}
    >
      <input
        className={`${INPUT} w-40`}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder={tx("허용할 단어", "Word to allow")}
        maxLength={40}
        aria-label={tx("허용할 단어", "Word to allow")}
      />
      <input
        className={`${INPUT} min-w-0 flex-1`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={tx("메모 (어떤 오탐을 막는지)", "Note (which false positive it prevents)")}
        maxLength={200}
        aria-label={tx("메모", "Note")}
      />
      <button type="submit" disabled={pending || !term.trim()} className={BTN}>
        {tx("추가", "Add")}
      </button>
      {error && <span className="w-full text-xs text-red-700">{error}</span>}
    </form>
  );
}

export function RemoveAllowButton({ id, term }: { id: number; term: string }) {
  const { pending, error, run } = useRun();
  const tx = useTx();
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        className={BTN}
        onClick={() => {
          if (window.confirm(tx(`허용 목록에서 "${term}"을(를) 뺄까요? 5분 안에 판정에 반영돼요.`, `Remove "${term}" from the allow list? It takes effect within 5 minutes.`))) {
            run(() => removeAllowAction(id));
          }
        }}
      >
        {tx("빼기", "Remove")}
      </button>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </span>
  );
}

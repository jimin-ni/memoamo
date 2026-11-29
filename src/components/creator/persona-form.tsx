"use client";

import { useActionState } from "react";
import { savePersonaAction } from "@/lib/creator/actions";
import { useLocalize, useTx } from "@/lib/i18n/use-localize";

export function PersonaForm({ initialPersona, maxChars }: { initialPersona: string; maxChars: number }) {
  const [state, formAction, pending] = useActionState(savePersonaAction, null);
  const tx = useTx();
  const localize = useLocalize();

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">
        {tx("내 성격", "My persona")}
        <textarea
          name="persona"
          defaultValue={initialPersona}
          maxLength={maxChars}
          rows={3}
          placeholder={tx("예: 어떤 메시지에도 밝고 다정하게 반응하는 ENFP", "e.g. an ENFP who reacts warmly and cheerfully to any message")}
          className="resize-none rounded-sm border border-ash px-3 py-2"
        />
      </label>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-[35px] items-center justify-center rounded-sm border border-black bg-ink px-3 text-sm font-bold uppercase text-white hover:bg-ink-soft disabled:opacity-60"
        >
          {pending ? tx("저장 중...", "Saving…") : tx("저장", "Save")}
        </button>
        {state?.ok && <span className="text-sm text-ash">{tx("저장했어요.", "Saved.")}</span>}
        {state && !state.ok && <span className="text-sm text-red-700">{localize(state.error)}</span>}
      </div>
    </form>
  );
}

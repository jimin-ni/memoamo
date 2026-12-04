"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { joinRoomAction, openRoomAction, type ActionResult } from "@/lib/bubble/actions";
import { useLocalize, useTx } from "@/lib/i18n/use-localize";

export function OpenRoomForm() {
  const router = useRouter();
  const tx = useTx();
  const localize = useLocalize();

  // 방이 열리면 그 자리에서 한 번만 이동한다. effect로 이동하면 이전 화면 상태가 보존되어
  // 이 화면으로 돌아올 때 같은 방으로 다시 이동할 수 있다.
  async function submitAction(prev: ActionResult | null, formData: FormData) {
    const result = await openRoomAction(prev, formData);
    if (result.ok && result.roomId) router.push(`/bubble/${result.roomId}`);
    return result;
  }
  const [state, formAction, pending] = useActionState(submitAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">
        {tx("대화방 이름", "Chat room name")}
        <input
          name="title"
          required
          maxLength={50}
          placeholder={tx("구독자에게 보일 대화방 이름", "Name subscribers will see")}
          className="rounded-sm border border-ash px-3 py-2"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="self-start inline-flex h-[35px] items-center justify-center rounded-sm border border-black bg-ink px-3 text-sm font-bold uppercase text-white hover:bg-ink-soft disabled:opacity-60"
      >
        {pending ? tx("여는 중...", "Opening…") : tx("대화방 열기", "Open chat room")}
      </button>
      {state && !state.ok && <p className="text-sm text-red-700">{localize(state.error)}</p>}
    </form>
  );
}

export function JoinRoomButton({ roomId }: { roomId: string }) {
  const router = useRouter();
  const tx = useTx();
  const localize = useLocalize();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-red-700">{localize(error)}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await joinRoomAction(roomId);
            if (result.ok) router.push(`/bubble/${roomId}`);
            else setError(result.error);
          })
        }
        className="rounded-sm border border-black bg-ink px-3 py-1 text-xs font-bold uppercase text-white hover:bg-ink-soft disabled:opacity-60"
      >
        {pending ? tx("참여 중...", "Joining…") : tx("참여", "Join")}
      </button>
    </span>
  );
}

"use client";

import { useState, useTransition } from "react";
import { claimRoomAction, type ClaimRoomFail } from "@/lib/heap/funnel-actions";
import { HEAP_FUNNEL_POLICY } from "@/lib/heap/policy";
import { charCount, checkRoomName, checkSlug, SLUG_MESSAGES } from "@/lib/heap/slug";
import { HEAP_MESSAGES } from "@/lib/heap/messages";
import { useLanguage } from "@/lib/settings/prefs";
import { useLocalize, useTx } from "@/lib/i18n/use-localize";

type TemplateOption = { id: string; label: string; blurb: string; labelEn: string; blurbEn: string; image: string };

// 방이 없는 크리에이터가 /room/me에서 보는 화면. 어둡게 한 템플릿 방 그림이 배경이고, 버튼을 누르면 짧은 폼이 열린다.
// 폼 검사는 보기 좋게 하려는 것이고, 서버 액션이 같은 규칙으로 다시 검사한다.
export function ClaimRoom({
  nickname,
  suggestedSlug,
  templates,
}: {
  nickname: string;
  suggestedSlug: string;
  templates: TemplateOption[];
}) {
  const lang = useLanguage();
  const tx = useTx();
  const localize = useLocalize();
  const [open, setOpen] = useState(false);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [slug, setSlug] = useState(suggestedSlug);
  const [name, setName] = useState(Array.from(nickname).slice(0, HEAP_FUNNEL_POLICY.roomNameMaxChars).join(""));
  const [failure, setFailure] = useState<ClaimRoomFail | null>(null);
  const [pending, startTransition] = useTransition();

  const slugCheck = checkSlug(slug);
  const nameCheck = checkRoomName(name);
  const slugProblem = slug.length > 0 && !slugCheck.ok ? localize(SLUG_MESSAGES[slugCheck.reason]) : null;
  const canSubmit = !pending && slugCheck.ok && nameCheck.ok;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setFailure(null);
    startTransition(async () => {
      // 성공하면 서버가 /room/<주소>로 보낸다. 여기로 돌아오는 것은 실패 결과뿐이다.
      const result = await claimRoomAction({ template: templateId, slug, name });
      if (result) setFailure(result);
    });
  }

  return (
    <section className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#2f2c24] px-6 py-12">
      {/* 템플릿 방 그림. 고른 템플릿이 배경으로 바뀐다. */}
      {templates.map((template) => (
        <div
          key={template.id}
          aria-hidden
          className={`absolute inset-0 bg-cover bg-center transition-opacity duration-500 ${
            template.id === templateId ? "opacity-100" : "opacity-0"
          }`}
          style={{ backgroundImage: `url(${template.image})` }}
        />
      ))}
      <div aria-hidden className="absolute inset-0 bg-black/60" />

      {!open ? (
        <div className="relative max-w-md text-center text-white">
          <h1 className="text-3xl font-medium">{tx("아직 내 미니홈이 없어요", "You don’t have a room yet")}</h1>
          <p className="mt-3 text-white/80">
            {tx("템플릿을 고르고 주소를 정하면 바로 내 방이 열려요. 영상은 나중에 채널을 연결하면 쌓여요.", "Pick a template and an address and your room opens right away. Videos pile up once you connect a channel.")}
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-8 inline-flex h-10 items-center justify-center rounded-sm border border-ink bg-ink px-4 text-base font-bold uppercase text-white hover:bg-ink-soft"
          >
            {tx("내 미니홈 만들기", "Create my room")}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="relative flex w-full max-w-lg flex-col gap-5 rounded-sm border border-hairline bg-white p-8">
          <h1 className="text-[32px] leading-[1.2] font-medium text-ink">{tx("내 미니홈 만들기", "Create my room")}</h1>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm text-ink">{tx("템플릿", "Template")}</legend>
            {templates.map((template) => (
              <label
                key={template.id}
                className={`flex cursor-(--cur-pointer) flex-col rounded-sm border px-4 py-3 text-sm transition ${
                  template.id === templateId ? "border-ink bg-cream" : "border-ash hover:bg-cream"
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-ink">
                  <input
                    type="radio"
                    name="template"
                    value={template.id}
                    checked={template.id === templateId}
                    onChange={() => setTemplateId(template.id)}
                  />
                  {lang === "en" ? template.labelEn : template.label}
                </span>
                <span className="mt-1 text-xs text-ash">{lang === "en" ? template.blurbEn : template.blurb}</span>
              </label>
            ))}
          </fieldset>

          <label className="flex flex-col gap-1 text-sm">
            {tx("방 이름", "Room name")}
            <input
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              autoComplete="off"
              className="rounded-sm border border-ash px-3 py-2"
            />
            <span className="text-xs text-ash">
              {charCount(name.trim())} / {HEAP_FUNNEL_POLICY.roomNameMaxChars}
              {tx("자 · 나중에 바꿀 수 있어요.", " chars · you can change it later.")}
            </span>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            {tx("방 주소", "Room address")}
            <span className="flex items-center gap-1 rounded-sm border border-ash px-3 py-2">
              <span className="text-ash">/room/</span>
              <input
                name="slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                required
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="none"
                className="min-w-0 flex-1 outline-none"
              />
            </span>
            {slugProblem ? (
              <span className="text-xs text-red-700">{slugProblem}</span>
            ) : (
              <span className="text-xs text-ash">
                {tx(
                  `영문 소문자, 숫자, 하이픈. ${HEAP_FUNNEL_POLICY.slugMinChars}~${HEAP_FUNNEL_POLICY.slugMaxChars}자. 만든 뒤에는 바꿀 수 없어요.`,
                  `Lowercase letters, numbers and hyphens. ${HEAP_FUNNEL_POLICY.slugMinChars}–${HEAP_FUNNEL_POLICY.slugMaxChars} characters. Can’t be changed later.`,
                )}
              </span>
            )}
          </label>

          {failure && (
            <p className="text-sm text-red-700" role="alert">
              {localize(failure.reason === "invalid-slug" ? failure.message : HEAP_MESSAGES[failure.reason])}
              {failure.reason === "slug-taken" && failure.suggestion && (
                <>
                  {" "}
                  <button
                    type="button"
                    onClick={() => {
                      setSlug(failure.suggestion ?? slug);
                      setFailure(null);
                    }}
                    className="font-medium underline"
                  >
                    {tx(`${failure.suggestion} 쓰기`, `Use ${failure.suggestion}`)}
                  </button>
                </>
              )}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-[35px] items-center justify-center rounded-sm border border-black bg-ink px-3 text-sm font-bold uppercase text-white hover:bg-ink-soft disabled:opacity-60"
            >
              {pending ? tx("만드는 중...", "Creating…") : tx("방 만들기", "Create room")}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className="inline-flex h-[35px] items-center justify-center rounded-sm border border-ink bg-white px-3 text-sm font-bold uppercase text-ink hover:bg-cream disabled:opacity-60"
            >
              {tx("닫기", "Close")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

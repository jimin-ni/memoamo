"use client";

// 오른쪽 위 메뉴의 함께 있기 단추가 띄우는 팝업 (room-tour.tsx). 로그인 팝업과 같은 메모 종이 모양으로 화면 가운데에 뜬다.
// 켜고 끄는 것은 두 가지: 나 숨기기, 다른 사람 숨기기. 값은 이 브라우저의 설정에 남고(settings/prefs.ts) 방이 바로 읽는다 (heap-room.tsx).
// 방문자에게는 아래에 이름 공개 규칙을 더 보인다 (방 주인은 늘 이름과 함께 보인다). 이름 규칙을 바꾸면 방이 새 입장권으로 다시 들어온다.
import { useEffect } from "react";
import { NAME_SHOWS, setPrefs, useLanguage, usePrefs, type NameShow, type PresencePrefs } from "@/lib/settings/prefs";
import { Paper } from "./paper";
import { PixelIcon } from "./icons";

type Key = "hideMe" | "hideOthers";

const TEXT = {
  ko: {
    title: "함께 있기",
    close: "닫기",
    on: "켬",
    off: "끔",
    hideMe: { name: "나 숨기기", note: "다른 사람에게 내가 보이지 않아요. 나도 다른 사람이 보이지 않아요." },
    hideOthers: { name: "다른 사람 숨기기", note: "연결이 느릴 때 다른 사람을 감춰요." },
    seenHidden: "지금은 아무에게도 보이지 않아요.",
    seenOwner: "방 주인으로, 이름과 함께 보여요.",
    seenFollowers: "이 방의 다른 방문자에게 이름이 보여요.",
    seenCreators: "방 주인에게만 이름이 보이고, 다른 방문자에게는 '방문자'로 보여요.",
    seenAnon: "다른 방문자에게 '방문자'로 보여요.",
    myName: "내 이름",
    show: { hidden: "가리기", creators: "방 주인만", followers: "팔로워" } as Record<NameShow, string>,
  },
  en: {
    title: "Together",
    close: "Close",
    on: "On",
    off: "Off",
    hideMe: { name: "Hide me", note: "No one can see you, and you can’t see others." },
    hideOthers: { name: "Hide others", note: "Hide other people when the connection is slow." },
    seenHidden: "No one can see you right now.",
    seenOwner: "You appear as the room owner, with your name.",
    seenFollowers: "Other visitors in this room see your name.",
    seenCreators: "Only the room owner sees your name; others see you as 'Visitor'.",
    seenAnon: "Other visitors see you as 'Visitor'.",
    myName: "My name",
    show: { hidden: "Hidden", creators: "Owner only", followers: "Followers" } as Record<NameShow, string>,
  },
};

export function TogetherPopup({ isOwner, onClose }: { isOwner: boolean; onClose: () => void }) {
  const t = TEXT[useLanguage()];
  const pref = usePrefs().presence;
  const patch = (p: Partial<PresencePrefs>) => setPrefs({ presence: { ...pref, ...p } });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const rows: { key: Key; disabled: boolean }[] = [
    { key: "hideMe", disabled: false },
    // 나를 숨기면 다른 사람도 보이지 않으므로 이 칸은 잠근다
    { key: "hideOthers", disabled: pref.hideMe },
  ];

  return (
    <div className="oc-modal" onClick={onClose}>
      <div className="oc-modal-card oc-together" role="dialog" aria-modal="true" aria-labelledby="oc-together-title" onClick={(e) => e.stopPropagation()}>
        <Paper tape={["tl", "tr"]}>
          <button type="button" className="oc-close" onClick={onClose} aria-label={t.close}>
            <PixelIcon name="close" size={20} />
          </button>
          <h3 id="oc-together-title" className="oc-rounded">
            {t.title}
          </h3>
          <p className="oc-sub">
            {pref.hideMe
              ? t.seenHidden
              : isOwner
                ? t.seenOwner
                : pref.show === "followers"
                  ? t.seenFollowers
                  : pref.show === "creators"
                    ? t.seenCreators
                    : t.seenAnon}
          </p>
          {rows.map(({ key, disabled }) => {
            const on = pref[key];
            return (
              <div key={key} className="oc-switch-row" aria-disabled={disabled || undefined}>
                <div className="oc-switch-text">
                  <span id={`oc-together-${key}`} className="oc-switch-name">
                    {t[key].name}
                  </span>
                  <small>{t[key].note}</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-labelledby={`oc-together-${key}`}
                  className="oc-switch"
                  disabled={disabled}
                  onClick={() => patch({ [key]: !on })}
                  autoFocus={key === "hideMe"}
                >
                  {on ? t.on : t.off}
                </button>
              </div>
            );
          })}
          {!isOwner && (
            <fieldset className="oc-field oc-age oc-name-rule" disabled={pref.hideMe}>
              <legend>{t.myName}</legend>
              <div className="oc-toggle">
                {NAME_SHOWS.map((v) => (
                  <button key={v} type="button" aria-pressed={pref.show === v} onClick={() => patch({ show: v })}>
                    {t.show[v]}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </Paper>
      </div>
    </div>
  );
}

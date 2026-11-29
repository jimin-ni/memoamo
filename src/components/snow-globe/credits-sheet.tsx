"use client";

// 스노우 글로브를 한 번 누르면 뜨는 출처 표기 창 (heap-room.tsx, engine/globe.js 의 heap:credits).
// 글 양식은 설정 클립보드(settings/clipboard.css 의 cb-title, cb-head)를 따르고, 배경 그림 없이 흰 종이 한 장이다.
// 화면 가운데에 뜬다. 창 바깥을 누르거나 Esc 를 누르면 닫힌다 (글로브 모드는 그대로).
import "./credits-sheet.css";
import { useEffect } from "react";
import { Section } from "@/components/settings/clipboard";
import { CREDITS, type Text } from "./credits";
import { useLanguage } from "@/lib/settings/prefs";

export function CreditsSheet({ onClose, className = "" }: { onClose: () => void; className?: string }) {
  const lang = useLanguage();
  const pick = (t: Text) => (typeof t === "string" ? t : t[lang === "en" ? 1 : 0]);
  // 방 엔진은 window 에서 Esc 를 받아 글로브에서 물러나므로, 창이 떠 있는 동안은 먼저 잡아 창만 닫는다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [onClose]);

  return (
    <div
      className={`cr-root ${className}`}
      role="dialog"
      aria-modal="true"
      aria-label={lang === "en" ? "Credits" : "출처"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="cr-sheet">
        <h1 className="cb-title">{lang === "en" ? "Credits" : "출처"}</h1>
        {CREDITS.map((g) => (
          <Section key={pick(g.title)} head={pick(g.title)}>
            <ul className="cr-list">
              {g.items.map((c) => (
                <li key={pick(c.name)} className="cr-item">
                  <span className="cr-name">
                    {c.url ? (
                      <a href={c.url} target="_blank" rel="noopener noreferrer">
                        {pick(c.name)}
                      </a>
                    ) : (
                      pick(c.name)
                    )}
                    {c.by && <span className="cr-by"> · {c.by}</span>}
                  </span>
                  <span className="cr-lic">{pick(c.license)}</span>
                  {c.note && <small className="cr-note">{pick(c.note)}</small>}
                </li>
              ))}
            </ul>
          </Section>
        ))}
        <button type="button" className="cb-close" onClick={onClose}>
          {lang === "en" ? "Close" : "닫기"}
        </button>
      </section>
    </div>
  );
}

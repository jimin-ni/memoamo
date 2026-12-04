"use client";

// 꾸미기 색·무늬 탭 (design/editor.md 의 B10, 색 묶음 C1).
//   팔레트 카드: 내 색(브랜드 색으로 만든 팔레트)과 프리셋. 카드 위에 올리면(또는 초점) 방에 미리 칠하고, 떠나면 되돌린다. 누르면 한 걸음으로 칠한다.
//   내 색: 브랜드 색 1~3개 (색 고르기 + #RRGGBB 입력). 고친 색은 내 색 카드를 누를 때 팔레트와 함께 저장된다 (layout.brand).
//   직접: 벽, 바닥, 포인트, 나무, 창틀·문틀 다섯 칸.
//   배경: 시간 따라(기본) 또는 고른 색 한 가지나 위아래 두 가지 (layout.backdrop). 브랜드 색은 칩으로 바로 고른다.
// 팔레트와 배경은 엔진이 그 자리에서 다시 칠한다 (engine/recolour.js, time.js). 다시 마운트하지 않는다.
import { useEffect, useRef, useState } from "react";
import { brandPalette, cleanBrand, BRAND_MAX } from "./brand-palette";
import { PRESETS, WELLS, effectivePalette, samePalette, swatches, wellValue, withWell, type Palette, type Well } from "./palettes";
import { useLanguage } from "@/lib/settings/prefs";
import { useTx } from "@/lib/i18n/use-localize";

const HEX = /^#[0-9a-fA-F]{6}$/;
// 상대 휘도로 밝은 색인지 (색 칸 위 글자 색을 고른다)
function isLight(hex: string): boolean {
  if (!HEX.test(hex)) return true;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}
export type Backdrop = { mode: "colour"; top: string; bottom?: string } | null;

// 직접 고르는 색 한 칸. 고르는 동안은 칸만 바뀌고, 고르기를 마치면(change) onCommit 한다.
function ColorWell({ label, value, onCommit, disabled }: { label: string; value: string; onCommit: (v: string) => void; disabled: boolean }) {
  const tx = useTx();
  const ref = useRef<HTMLInputElement>(null);
  const [v, setV] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h = () => onCommit(el.value);
    el.addEventListener("change", h);
    return () => el.removeEventListener("change", h);
  }, [onCommit]);
  // 칸 전체가 그 색이다. 글자는 밝은 색 위에서 진하게, 어두운 색 위에서 밝게 (시안의 WALL, ACCENT 칸)
  return (
    <label className={isLight(v) ? "ed-well" : "ed-well dark"} style={{ background: v }}>
      <span>{label}</span>
      <input ref={ref} type="color" value={v} disabled={disabled} onChange={(e) => setV(e.target.value)} aria-label={tx(`${label} 색`, `${label} colour`)} />
    </label>
  );
}

// 브랜드 색 한 줄: 색 고르기와 #RRGGBB 글자. 둘 중 어느 쪽을 고쳐도 같은 값이다.
function BrandRow({ value, index, onChange, onRemove, disabled }: { value: string; index: number; onChange: (v: string) => void; onRemove: (() => void) | null; disabled: boolean }) {
  // 바깥 값이 바뀌면(다른 칸, 되돌리기) 글자를 맞춘다. 렌더 중에 맞추는 React 의 방식 (effect 로 맞추지 않는다)
  const tx = useTx();
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }
  return (
    <div className="ed-brandrow">
      <input type="color" value={HEX.test(value) ? value.toLowerCase() : "#000000"} disabled={disabled} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={tx(`브랜드 색 ${index + 1}`, `Brand colour ${index + 1}`)} />
      <input
        type="text"
        value={text}
        maxLength={7}
        spellCheck={false}
        disabled={disabled}
        aria-label={tx(`브랜드 색 ${index + 1} 값`, `Brand colour ${index + 1} value`)}
        onChange={(e) => {
          const t = e.target.value.trim();
          const v = t.startsWith("#") ? t : `#${t}`;
          setText(t);
          if (HEX.test(v)) onChange(v.toUpperCase());
        }}
        onBlur={() => setText(value)}
      />
      {onRemove && (
        <button type="button" className="ed-x" onClick={onRemove} disabled={disabled} aria-label={tx(`브랜드 색 ${index + 1} 빼기`, `Remove brand colour ${index + 1}`)}>
          ×
        </button>
      )}
    </div>
  );
}

export function ColourPane({
  palette,
  brand,
  backdrop,
  busy,
  cmd,
}: {
  palette: Record<string, unknown> | null;
  brand: string[] | null;
  backdrop: Backdrop;
  busy: boolean;
  cmd: (detail: Record<string, unknown>) => void;
}) {
  const lang = useLanguage();
  const tx = useTx();
  const pal = effectivePalette(palette);
  const activePreset = PRESETS.find((p) => samePalette(p.palette, pal))?.id ?? null;

  // 브랜드 색: 저장된 값(되돌리기로 바뀔 수 있다)에서 시작하고, 고치는 동안은 이 화면에만 있다
  const savedBrand = cleanBrand(brand);
  const savedKey = savedBrand.join(",");
  const [draft, setDraft] = useState<string[]>(savedBrand.length ? savedBrand : ["#565344"]);
  const [seenKey, setSeenKey] = useState(savedKey);
  if (seenKey !== savedKey) {
    setSeenKey(savedKey);
    if (savedKey) setDraft(savedKey.split(","));
  }
  const mine = brandPalette(draft);
  const mineActive = !!mine && samePalette(mine.palette, pal) && savedKey === cleanBrand(draft).join(",");

  const hover = (p: Palette | null) => cmd({ op: "palhover", palette: p });
  const apply = (p: Palette, withBrand?: string[]) => {
    if (samePalette(p, pal) && (!withBrand || withBrand.join(",") === savedKey)) return;
    cmd({ op: "palette", palette: p, ...(withBrand ? { brand: withBrand } : {}) });
  };
  const commitWell = (key: Well) => (v: string) => {
    if (HEX.test(v)) apply(effectivePalette(withWell(pal, key, v)));
  };
  // 카드 하나의 미리보기 핸들러: 올리거나 초점을 받으면 칠하고, 떠나면 되돌린다
  const previewProps = (p: Palette) => ({
    onPointerEnter: () => !busy && hover(p),
    onPointerLeave: () => hover(null),
    onFocus: () => !busy && hover(p),
    onBlur: () => hover(null),
  });

  // 배경
  const setBackdrop = (b: Backdrop) => cmd({ op: "backdrop", value: b });
  const bdTop = backdrop?.top ?? "#565344";
  const chips = cleanBrand(draft);
  // 자세히를 연 카드 ("mine" 또는 프리셋 id)
  const [open, setOpen] = useState<string | null>(null);

  // 카드 하나를 누르면 칠하고 그 카드만 남긴 채 아래에 자세히(내 색, 직접, 배경)를 연다. 같은 카드를 다시 누르면 모든 카드로 돌아간다
  const cards: { id: string; name: string; palette: Palette | null; mine: boolean; active: boolean; title?: string }[] = [
    {
      id: "mine",
      name: tx("내 색", "My colors"),
      palette: mine?.palette ?? null,
      mine: true,
      active: mineActive,
      title: mine?.adjusted.length ? tx("바닥과 구분되도록 색을 조금 조정했어요", "Colours were adjusted a little to stand out from the floor") : tx("넣은 브랜드 색으로 만든 팔레트", "A palette made from your brand colours"),
    },
    ...PRESETS.map((p) => ({ id: p.id, name: lang === "en" ? p.nameEn : p.name, palette: p.palette, mine: false, active: activePreset === p.id })),
  ];
  const pick = (c: (typeof cards)[number]) => {
    if (open === c.id) {
      setOpen(null);
      return;
    }
    setOpen(c.id);
    if (c.palette) apply(c.palette, c.mine ? cleanBrand(draft) : undefined);
  };

  return (
    <div className="ed-colors">
      <div className="ed-grid ed-palgrid">
        {cards
          .filter((c) => !open || c.id === open)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              className="ed-palcard"
              aria-pressed={c.active}
              aria-expanded={open === c.id}
              disabled={busy || (c.mine && !mine && open !== c.id)}
              onClick={() => pick(c)}
              {...(c.palette ? previewProps(c.palette) : {})}
              title={c.title}
            >
              <span className="ed-sw" aria-hidden="true">
                {(c.palette ? swatches(c.palette) : []).map((s, i) => (
                  <i key={i} style={{ background: s }} />
                ))}
              </span>
              <span className="ed-palname">{c.name}</span>
            </button>
          ))}
      </div>
      {open && (
        <div className="ed-coldetail">
          {open === "mine" && (
            <div className="ed-sub" aria-label={tx("내 색", "My colours")}>
              <h4 className="ed-h4">{tx("내 색", "My colors")}</h4>
              <div className="ed-brand">
                {draft.map((c, i) => (
                  <BrandRow
                    key={i}
                    index={i}
                    value={c}
                    disabled={busy}
                    onChange={(v) => setDraft((d) => d.map((x, j) => (j === i ? v : x)))}
                    onRemove={draft.length > 1 ? () => setDraft((d) => d.filter((_, j) => j !== i)) : null}
                  />
                ))}
              </div>
              <div className="ed-row2">
                {draft.length < BRAND_MAX ? (
                  <button type="button" className="ed-btn" disabled={busy} onClick={() => setDraft((d) => [...d, d[d.length - 1]])}>
                    {tx("색 더하기", "Add color")}
                  </button>
                ) : (
                  <span />
                )}
                <button type="button" className="ed-btn" disabled={busy || !mine || mineActive} onClick={() => mine && apply(mine.palette, cleanBrand(draft))}>
                  {tx("내 색 칠하기", "Apply")}
                </button>
              </div>
              {mine?.adjusted.length ? <p className="note">{tx("바닥과 구분되도록 색을 조금 조정했어요", "Colours were adjusted a little to stand out from the floor")}</p> : null}
            </div>
          )}
          <div className="ed-sub" aria-label={tx("직접 고르기", "Pick yourself")}>
            <h4 className="ed-h4">{tx("직접", "Custom")}</h4>
            <div className="ed-wells">
              {WELLS.map((w) => (
                <ColorWell key={`${w.key}:${wellValue(pal, w.key)}`} label={lang === "en" ? w.labelEn : w.label} value={wellValue(pal, w.key)} disabled={busy} onCommit={commitWell(w.key)} />
              ))}
            </div>
          </div>
          <div className="ed-sub" aria-label={tx("배경", "Background")}>
            <h4 className="ed-h4">{tx("배경", "Background")}</h4>
            <div className="ed-row2">
              <button type="button" className="ed-btn" aria-pressed={!backdrop} disabled={busy} onClick={() => setBackdrop(null)}>
                {tx("시간 따라", "By time")}
              </button>
              <button type="button" className="ed-btn" aria-pressed={!!backdrop} disabled={busy} onClick={() => !backdrop && setBackdrop({ mode: "colour", top: chips[0] ?? pal.olive })}>
                {tx("색", "Color")}
              </button>
            </div>
            {backdrop && (
              <>
                <div className="ed-wells">
                  <ColorWell key={`top:${bdTop}`} label={tx("위", "Top")} value={bdTop.toLowerCase()} disabled={busy} onCommit={(v) => HEX.test(v) && setBackdrop({ ...backdrop, top: v.toUpperCase() })} />
                  {backdrop.bottom ? (
                    <ColorWell key={`bottom:${backdrop.bottom}`} label={tx("아래", "Bottom")} value={backdrop.bottom.toLowerCase()} disabled={busy} onCommit={(v) => HEX.test(v) && setBackdrop({ ...backdrop, bottom: v.toUpperCase() })} />
                  ) : null}
                </div>
                <div className="ed-bdrow">
                  {chips.map((c) => (
                    <button key={c} type="button" className="ed-dot" style={{ background: c }} disabled={busy} title={tx(`${c} 한 색으로`, `Solid ${c}`)} aria-label={tx(`배경을 ${c} 한 색으로`, `Make the background solid ${c}`)} onClick={() => setBackdrop({ mode: "colour", top: c })} />
                  ))}
                  <button
                    type="button"
                    className="ed-link"
                    disabled={busy}
                    onClick={() => setBackdrop(backdrop.bottom ? { mode: "colour", top: backdrop.top } : { mode: "colour", top: backdrop.top, bottom: chips.find((c) => c !== backdrop.top) ?? pal.paper.toUpperCase() })}
                  >
                    {backdrop.bottom ? tx("한 색으로", "One colour") : tx("두 색으로", "Two colours")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

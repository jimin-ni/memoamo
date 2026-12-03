"use client";

import { useEffect, useRef, useState } from "react";
import { setNoteRevealAction } from "@/lib/heap/actions";
import { HEAP_POLICY } from "@/lib/heap/policy";
import { parseMusicUrl, slotKindsFor, slotLabel, type CalendarEntry, type PcLink, type SlotFn, type SlotKind } from "@/lib/heap/slots";
import { useLanguage, type Language } from "@/lib/settings/prefs";
import { useLocalize, useTx } from "@/lib/i18n/use-localize";

// 꾸미기의 기능 칸. 고른 가구에 기능(item.fn)을 달고 내용을 적는다 (종류와 허용 가구: catalogue.json의 slots, 검사: slots.ts).
// room-editor.tsx의 기능 말풍선(가구 아래에 붙는다)이 그린다. 예전 평면도 패널에 있던 칸을 그대로 옮겨 왔다.
// 칸은 고칠 때마다 onChange 로 새 값을 올린다. 그 값을 저장할지(올바를 때만)는 말풍선이 slots.ts 의 checkFn 으로 정한다.

export type Item = {
  type: string;
  x: number;
  z: number;
  rot?: number;
  size?: number;
  model?: string;
  tint?: boolean;
  y?: number;
  fn?: SlotFn;
  // 조명 스위치. 없으면 켜진 것(밤에 불이 들어온다), false면 늘 꺼져 있다.
  lit?: boolean;
  // 작은 빛(glow)의 세기 1..5 (없으면 3)
  level?: number;
  // 가구 하나만 따로 칠한 색 { 부분: "#RRGGBB" } (색 묶음 C2, src/lib/heap/parts.ts). Kenney 모델만
  colors?: Record<string, string>;
  // 모양: 앨범 책장 "low" | "tall", 사진 더미 "box", 방명록 "stand" (layout.ts)
  style?: string;
  // 좌식 탁자(lowTable)의 러그 크기 · 창(window)의 폭과 높이 (방 v2, docs/dev/heap-room-v2.md)
  rug?: { w: number; d: number };
  w?: number;
  h?: number;
};
// mount: 벽에 거는 것, 천장에 다는 것, 벽 조각 ("wall" | "ceiling" | "structure"). 벽 조각은 꾸미기 독에 나오지 않는다 (room-editor.tsx).
// parts: 따로 칠할 수 있는 부분 (catalogue.json, 색 묶음 C2)
// premium: 유료 가구 (catalogue.json 의 가구마다 붙인다). 꾸미기에서 프리미엄 스티커가 붙고, 누르면 결제 팝업이 뜬다
export type Model = { id: string; label: string; category: string; w?: number; d?: number; mount?: string; parts?: string[]; premium?: boolean };

// 엔진이 직접 만드는 가구의 이름 (engine/edit.js의 HAND_LABEL과 같다).
export const HAND_LABEL: Record<string, string> = {
  bed: "침대",
  shelf: "앨범 책장",
  plant: "화분",
  snake: "산세베리아",
  lamp: "조명",
  books: "책 더미",
  frame: "벽 액자",
  calendar: "탁상 달력",
  heap: "사진 더미",
  lowTable: "좌식 탁자",
  phone: "휴대폰",
  guestbook: "방명록",
  screen: "스크린",
  poster: "포스터",
  window: "창문",
  projector: "영사기",
  glow: "작은 빛",
  globe: "스노우 글로브",
};
// 같은 이름의 영어
const HAND_LABEL_EN: Record<string, string> = {
  bed: "Bed",
  shelf: "Album shelf",
  plant: "Plant",
  snake: "Snake plant",
  lamp: "Lamp",
  books: "Book stack",
  frame: "Wall frame",
  calendar: "Desk calendar",
  heap: "Photo pile",
  lowTable: "Low table",
  phone: "Phone",
  guestbook: "Guestbook",
  screen: "Screen",
  poster: "Poster",
  window: "Window",
  projector: "Projector",
  glow: "Small light",
  globe: "Snow globe",
};
// 기능 종류의 이름 (한국어는 catalogue.json 의 slots 이름)
const SLOT_EN: Record<SlotKind, string> = { music: "Music", latest: "Latest video", pc: "PC links", keepsake: "Keepsake", calendar: "Calendar", tree: "Letter tree" };
const slotName = (kind: SlotKind, lang: Language) => (lang === "en" ? SLOT_EN[kind] : slotLabel(kind));
// models 의 이름은 부르는 쪽(room-editor.tsx)이 이미 고른 언어로 바꿔 둔다
export const itemLabel = (it: Item, models: Model[], lang: Language = "ko") =>
  (it.type === "model" ? models.find((m) => m.id === it.model)?.label : (lang === "en" ? HAND_LABEL_EN : HAND_LABEL)[it.type]) ?? it.model ?? it.type;
export const isLamp = (it: Item, models: Model[]) =>
  it.type === "lamp" || (it.type === "model" && models.find((m) => m.id === it.model)?.category === "lamp");
// 기능(음악, 최신 영상, PC 링크, 기념품, 달력)을 달 수 있는 가구인지. 조명 스위치는 가구 위 막대에 따로 있다.
export const canCarryFn = (it: Pick<Item, "type" | "model">) => slotKindsFor(it.type, it.model).length > 0;

const chars = (v: string) => [...v].length;

// 고른 가구의 기능 칸. 달 수 있는 종류가 없으면 아무것도 그리지 않는다.
// 쪽지 트리의 공개일 칸이 쓰는 값. 공개일은 레이아웃이 아니라 방(heap_rooms.note_reveal_at)에 바로 저장된다.
export type RevealProps = { roomUuid: string; revealAt: string | null; onSaved: (iso: string | null) => void };

export function FnForm({
  item,
  models,
  prefill,
  onChange,
  reveal,
}: {
  item: Item;
  models: Model[];
  prefill: () => PcLink[];
  onChange: (fn: SlotFn | undefined) => void;
  reveal?: RevealProps;
}) {
  const lang = useLanguage();
  const tx = useTx();
  const kinds = slotKindsFor(item.type, item.model);
  if (kinds.length === 0) return null;
  const fn = item.fn;
  const name = itemLabel(item, models, lang);

  if (!fn) {
    return (
      <div className="ed-fn">
        <b>{tx(`${name}에 기능 달기`, `Add a function to the ${name}`)}</b>
        <div className="row">
          {kinds.map((kind: SlotKind) => (
            <button
              key={kind}
              type="button"
              className="btn small"
              onClick={() => onChange(newFn(kind, prefill))}
            >
              {slotName(kind, lang)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 기능 빼기는 칸들 위, 제목 줄에 둔다: 아래 칸의 오류 줄이 나타나고 사라져도 이 버튼은 움직이지 않는다. 한 번 더 눌러야 빠진다.
  return (
    <div className="ed-fn">
      <div className="ed-fn-head">
        <b>
          {name} · {slotName(fn.kind, lang)}
        </b>
        <RemoveFn onConfirm={() => onChange(undefined)} />
      </div>
      {fn.kind === "pc" && <PcFields fn={fn} prefill={prefill} onChange={onChange} />}
      {fn.kind === "keepsake" && <KeepsakeFields fn={fn} onChange={onChange} />}
      {fn.kind === "music" && <MusicFields fn={fn} onChange={onChange} />}
      {fn.kind === "latest" && <p className="note">{tx("TV 화면에 가장 최근 영상이 나와요. TV를 누르면 그 영상이 영사기로 가요.", "The TV shows your latest video. Tap the TV to send it to the projector.")}</p>}
      {fn.kind === "calendar" && <CalendarFields fn={fn} onChange={onChange} />}
      {fn.kind === "tree" && <TreeFields fn={fn} onChange={onChange} reveal={reveal} />}
    </div>
  );
}

// 새로 다는 기능의 처음 값. 비워 둔 칸이 있으면 올바르지 않은 값이라 말풍선이 저장하지 않고 들고 있는다.
export function newFn(kind: SlotKind, prefill: () => PcLink[]): SlotFn {
  if (kind === "pc") return { kind: "pc", links: prefill() };
  if (kind === "music") return { kind: "music", url: "" };
  if (kind === "latest") return { kind: "latest" };
  if (kind === "tree") return { kind: "tree" };
  if (kind === "calendar") return { kind: "calendar", entries: [] };
  return { kind: "keepsake", name: "" };
}

// 두 번 눌러야 하는 버튼: 처음 누르면 확인 문구로 바뀌고, 4초 안에 다시 누르면 실행한다.
function RemoveFn({ onConfirm }: { onConfirm: () => void }) {
  const tx = useTx();
  const [armed, setArmed] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className="btn ghost small"
      onClick={() => {
        window.clearTimeout(timer.current);
        if (armed) return onConfirm();
        setArmed(true);
        timer.current = window.setTimeout(() => setArmed(false), 4000);
      }}
    >
      {armed ? tx("정말 뺄까요?", "Really remove?") : tx("기능 빼기", "Remove function")}
    </button>
  );
}

// 오류 줄: 자리는 늘 잡아 두고 글만 바뀐다 (칸이 밀리지 않게).
function ErrorLine({ text }: { text: string | null }) {
  return (
    <span className="note ed-bad ed-slot" aria-live="polite">
      {text ?? " "}
    </span>
  );
}

// 쪽지 공개일: 한국 날짜 하나. 그날 0시에 쪽지가 열린다. 비우면 늘 열려 있다. 고르는 즉시 서버에 저장한다 (setNoteRevealAction).
const seoulDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const seoulDateOf = (iso: string | null) => {
  if (!iso) return "";
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? "" : seoulDateFormat.format(t);
};

function TreeFields({
  fn,
  onChange,
  reveal,
}: {
  fn: Extract<SlotFn, { kind: "tree" }>;
  onChange: (fn: SlotFn | undefined) => void;
  reveal?: RevealProps;
}) {
  const tx = useTx();
  const localize = useLocalize();
  const early = fn.earlyModeration !== false;
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; bad: boolean } | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const day = seoulDateOf(reveal?.revealAt ?? null);
  const saveReveal = async (value: string) => {
    if (!reveal || busy) return;
    // 비우면 봉인을 푼다. 날짜를 고르면 그날 한국 시간 0시부터 열린다.
    const iso = value === "" ? null : new Date(`${value}T00:00:00+09:00`).toISOString();
    if (value !== "" && iso === null) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await setNoteRevealAction(reveal.roomUuid, iso);
      if (!alive.current) return;
      if (result.ok) {
        reveal.onSaved(result.noteRevealAt);
        setStatus({ text: tx("저장했어요", "Saved"), bad: false });
      } else setStatus({ text: localize(result.message), bad: true });
    } catch {
      if (alive.current) setStatus({ text: tx("지금은 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.", "Couldn’t save right now. Please try again in a moment."), bad: true });
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  return (
    <>
      <p className="note">{tx("팬들이 이 트리에 쪽지를 걸어요.", "Fans hang letters on this tree.")}</p>
      {reveal && (
        <>
          <label className="ed-field">
            <span>{tx("쪽지 공개일 (한국 날짜, 비우면 늘 열려 있어요)", "Letter reveal date (Korea time; leave blank to keep letters open)")}</span>
            <input type="date" value={day} disabled={busy} onChange={(e) => void saveReveal(e.target.value)} />
          </label>
          <div className="row">
            <button type="button" className="btn ghost small" disabled={busy || day === ""} onClick={() => void saveReveal("")}>
              {tx("공개일 없애기", "Clear reveal date")}
            </button>
          </div>
          <span className={status?.bad ? "note ed-bad ed-slot" : "note ed-ok ed-slot"} role="status" aria-live="polite">
            {status?.text ?? " "}
          </span>
          <p className="note">
            {tx("공개일은 고르는 즉시 저장돼요. 아래 꾸미기 저장과는 따로예요. 공개일 전에는 팬이 쪽지를 열 수 없어요.", "The reveal date saves as soon as you pick it, separately from saving the room. Fans can’t open letters before it.")}
          </p>
        </>
      )}
      <label className="ed-field ed-check">
        <input
          type="checkbox"
          checked={early}
          onChange={(e) => onChange(e.target.checked ? { kind: "tree" } : { kind: "tree", earlyModeration: false })}
        />
        <span>{tx("공개일 전에 쪽지를 미리 읽고 숨길 수 있어요", "Let me read and hide letters before the reveal date")}</span>
      </label>
      <p className="note">{tx("끄면 공개일까지 나도 쪽지를 열 수 없어요. 꾸미기를 저장하면 적용돼요.", "If off, you can’t open letters until the reveal date either. Applies when you save the room.")}</p>
    </>
  );
}

function MusicFields({ fn, onChange }: { fn: Extract<SlotFn, { kind: "music" }>; onChange: (fn: SlotFn | undefined) => void }) {
  const tx = useTx();
  const bad = fn.url.trim() !== "" && !parseMusicUrl(fn.url);
  return (
    <>
      <label className="ed-field">
        <span>{tx("유튜브 영상 또는 재생목록 주소", "YouTube video or playlist address")}</span>
        <input
          value={fn.url}
          maxLength={HEAP_POLICY.linkUrlMaxChars}
          placeholder="https://www.youtube.com/watch?v=…"
          onChange={(e) => onChange({ kind: "music", url: e.target.value.trim() })}
        />
      </label>
      <ErrorLine
        text={
          fn.url === ""
            ? tx("주소를 적어야 저장할 수 있어요.", "Enter an address to save.")
            : bad
              ? tx("유튜브 영상(watch?v=, youtu.be) 또는 재생목록(playlist?list=) 주소여야 해요.", "Must be a YouTube video (watch?v=, youtu.be) or playlist (playlist?list=) address.")
              : null
        }
      />
      <p className="note">{tx("누르면 방 오른쪽 위에 플레이어가 열려요. 소리는 누른 뒤에만 나요.", "Tapping opens a player at the top right of the room. Sound plays only after a tap.")}</p>
    </>
  );
}

function CalendarFields({ fn, onChange }: { fn: Extract<SlotFn, { kind: "calendar" }>; onChange: (fn: SlotFn | undefined) => void }) {
  const tx = useTx();
  const entries = fn.entries ?? [];
  const set = (next: CalendarEntry[]) => onChange({ kind: "calendar", entries: next });
  const incomplete = entries.some((e) => e.date === "" || e.label.trim() === "");
  return (
    <>
      {entries.map((e, i) => (
        <div className="ed-calrow" key={i}>
          <input
            type="date"
            aria-label={tx(`날짜 ${i + 1}`, `Date ${i + 1}`)}
            value={e.date}
            onChange={(ev) => set(entries.map((o, j) => (j === i ? { ...o, date: ev.target.value } : o)))}
          />
          <input
            aria-label={tx(`날짜 ${i + 1} 설명`, `Date ${i + 1} description`)}
            placeholder={tx(`설명 (${HEAP_POLICY.calendarLabelMaxChars}자까지)`, `Description (up to ${HEAP_POLICY.calendarLabelMaxChars} chars)`)}
            value={e.label}
            maxLength={HEAP_POLICY.calendarLabelMaxChars}
            onChange={(ev) => set(entries.map((o, j) => (j === i ? { ...o, label: ev.target.value } : o)))}
          />
          <div className="row">
            <button type="button" className="btn ghost small" onClick={() => set(entries.filter((_, j) => j !== i))}>
              {tx("줄 지우기", "Remove row")}
            </button>
          </div>
        </div>
      ))}
      <ErrorLine text={incomplete ? tx("날짜와 설명을 모두 채워야 저장할 수 있어요.", "Fill in both the date and description to save.") : null} />
      <div className="row">
        <button
          type="button"
          className="btn small"
          disabled={entries.length >= HEAP_POLICY.calendarEntriesMax}
          onClick={() => set([...entries, { date: "", label: "" }])}
        >
          {tx("날짜 추가", "Add date")} ({entries.length}/{HEAP_POLICY.calendarEntriesMax})
        </button>
      </div>
      <p className="note">{tx("오늘부터 앞으로의 날짜만 팬에게 보여요.", "Fans only see dates from today onward.")}</p>
    </>
  );
}

// 링크 한 줄의 주소 칸: http(s)·mailto 주소는 url로, 그 밖의 글은 이메일 주소로 본다.
const addressOf = (L: PcLink) => ("url" in L ? L.url : L.email);
const linkFrom = (title: string, address: string): PcLink =>
  /^(https?:\/\/|mailto:)/i.test(address) ? { title, url: address } : { title, email: address };
const addressBad = (address: string) =>
  address.trim() !== "" && !/^(https?:\/\/\S+|mailto:\S+|[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(address.trim());

function PcFields({
  fn,
  prefill,
  onChange,
}: {
  fn: Extract<SlotFn, { kind: "pc" }>;
  prefill: () => PcLink[];
  onChange: (fn: SlotFn | undefined) => void;
}) {
  const tx = useTx();
  const links = fn.links;
  if (!links) {
    return (
      <>
        <p className="note">{tx("링크를 따로 정하지 않았어요. 방에 걸려 있던 기존 링크 목록이 그대로 보여요.", "No links set here. The room’s existing link list is shown as is.")}</p>
        <div className="row">
          <button type="button" className="btn small" onClick={() => onChange({ kind: "pc", links: prefill() })}>
            {tx("링크 직접 고치기", "Edit links")}
          </button>
        </div>
      </>
    );
  }
  const set = (next: PcLink[]) => onChange({ kind: "pc", links: next });
  return (
    <>
      {links.map((L, i) => (
        <div className="ed-linkrow" key={i}>
          <input
            aria-label={tx(`링크 ${i + 1} 제목`, `Link ${i + 1} title`)}
            placeholder={tx(`제목 (${HEAP_POLICY.linkTitleMaxChars}자까지)`, `Title (up to ${HEAP_POLICY.linkTitleMaxChars} chars)`)}
            value={L.title}
            maxLength={HEAP_POLICY.linkTitleMaxChars}
            onChange={(e) => set(links.map((o, j) => (j === i ? linkFrom(e.target.value, addressOf(o)) : o)))}
          />
          <input
            aria-label={tx(`링크 ${i + 1} 주소`, `Link ${i + 1} address`)}
            placeholder={tx("https://… 또는 이메일 주소", "https://… or an email address")}
            value={addressOf(L)}
            maxLength={HEAP_POLICY.linkUrlMaxChars}
            onChange={(e) => set(links.map((o, j) => (j === i ? linkFrom(o.title, e.target.value.trim()) : o)))}
          />
          <ErrorLine text={addressBad(addressOf(L)) ? tx("http(s) 주소나 이메일 주소여야 해요.", "Must be an http(s) address or an email address.") : null} />
          <div className="row">
            <button type="button" className="btn ghost small" onClick={() => set(links.filter((_, j) => j !== i))}>
              {tx("줄 지우기", "Remove row")}
            </button>
          </div>
        </div>
      ))}
      <div className="row">
        <button
          type="button"
          className="btn small"
          disabled={links.length >= HEAP_POLICY.pcLinksMax}
          onClick={() => set([...links, { title: "", url: "" }])}
        >
          {tx("링크 추가", "Add link")} ({links.length}/{HEAP_POLICY.pcLinksMax})
        </button>
        <button type="button" className="btn ghost small" onClick={() => onChange({ kind: "pc" })}>
          {tx("기존 링크 목록으로", "Use the existing list")}
        </button>
      </div>
    </>
  );
}

function KeepsakeFields({
  fn,
  onChange,
}: {
  fn: Extract<SlotFn, { kind: "keepsake" }>;
  onChange: (fn: SlotFn | undefined) => void;
}) {
  // 비운 칸은 값에서 뺀다 (서버는 빈 글자를 받지 않는다). 이름만 비어도 남겨 두고, 저장할 때 서버가 알려 준다.
  const tx = useTx();
  const set = (field: "name" | "date" | "caption" | "link", value: string) => {
    const next: Extract<SlotFn, { kind: "keepsake" }> = { ...fn, [field]: value };
    if (field !== "name" && value === "") delete next[field];
    onChange(next);
  };
  return (
    <>
      <label className="ed-field">
        <span>{tx(`이름 (꼭 필요해요, ${HEAP_POLICY.keepsakeNameMaxChars}자까지)`, `Name (required, up to ${HEAP_POLICY.keepsakeNameMaxChars} chars)`)}</span>
        <input value={fn.name} maxLength={HEAP_POLICY.keepsakeNameMaxChars} onChange={(e) => set("name", e.target.value)} />
      </label>
      <ErrorLine text={chars(fn.name) === 0 ? tx("이름을 적어야 저장할 수 있어요.", "Enter a name to save.") : null} />
      <label className="ed-field">
        <span>{tx("날짜", "Date")}</span>
        <input type="date" value={fn.date ?? ""} onChange={(e) => set("date", e.target.value)} />
      </label>
      <label className="ed-field">
        <span>{tx(`설명 (${HEAP_POLICY.keepsakeCaptionMaxChars}자까지)`, `Description (up to ${HEAP_POLICY.keepsakeCaptionMaxChars} chars)`)}</span>
        <textarea value={fn.caption ?? ""} maxLength={HEAP_POLICY.keepsakeCaptionMaxChars} onChange={(e) => set("caption", e.target.value)} />
      </label>
      <label className="ed-field">
        <span>{tx("링크 (http(s) 주소. 유튜브 게시물이면 썸네일이 나와요)", "Link (http(s) address; YouTube posts show a thumbnail)")}</span>
        <input
          value={fn.link ?? ""}
          maxLength={HEAP_POLICY.linkUrlMaxChars}
          placeholder="https://…"
          onChange={(e) => set("link", e.target.value.trim())}
        />
      </label>
      <ErrorLine text={fn.link && !/^https?:\/\/\S+$/i.test(fn.link) ? tx("http(s) 주소여야 해요.", "Must be an http(s) address.") : null} />
    </>
  );
}

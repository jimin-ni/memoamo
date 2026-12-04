"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { saveLayoutAction } from "@/lib/heap/actions";
import { HEAP_FUNNEL_POLICY, HEAP_POLICY } from "@/lib/heap/policy";
import { HAND_FOOTPRINT } from "@/lib/heap/layout";
import { HAND_PARTS } from "@/lib/heap/parts";
import { checkFn, slotKindsFor, type PcLink, type SlotFn, type SlotKind } from "@/lib/heap/slots";
import { charCount, checkRoomName } from "@/lib/heap/slug";
import { HEAP_TEMPLATES, type HeapTemplate } from "@/lib/heap/templates";
import { moveFunctions, shellOf, SHELL_KEYS, type MoveItem } from "@/lib/heap/template-move";
import type { HeapOwnerData, SavedRoom } from "./heap-room";
import { BATH_ICON, PIXEL_ICONS } from "./cat-icons";
import { ChannelTab } from "./channel-tab";
import { StatsTab } from "./stats-tab";
import type { ChecklistAction } from "./setup-checklist";
import { FnForm, canCarryFn, isLamp, itemLabel, newFn, type Item, type Model } from "./fn-form";
import { ColourPane, type Backdrop } from "./colour-pane";
import { PieceColour } from "./piece-colour";
import { useLanguage, type Language } from "@/lib/settings/prefs";
import { catalogueLabel } from "@/lib/heap/catalogue-label";
import { useLocalize } from "@/lib/i18n/use-localize";
import { CheckoutModal } from "@/components/payment/checkout-modal";
import { ASSET_PRICE } from "@/components/payment/offers";

// 꾸미기 화면. 방 주인이 방 안에서 가구를 놓고 옮긴 뒤 저장한다 (design/editor.md, B1~B9).
// B8: 방 이름 고치기(체크리스트의 방 이름 단추가 위 막대에 이름 칸을 연다, 저장 한 번에 레이아웃과 함께 간다), 팔로워로 보기(V, 왼쪽 판 VIEW 의 단추), 저장 안 된 채 창을 닫을 때의 브라우저 경고,
//     저장 전으로(이번 방문에서 저장하기 바로 전의 모습을 다시 깐다, 되돌릴 수 있다). B9: 템플릿 탭, 체크리스트(setup-checklist.tsx)의 단추.
// 가구를 집고 끌고 돌리는 일, 팔레트, 모양 바꾸기, 되돌리기 기록은 엔진(engine/edit.js)이 한다. 이 컴포넌트는 그 위의 단추들이다:
// 위 막대(되돌리기, 맞추기, ⋯ 메뉴(시간, 처음으로, 저장 전으로), 저장, 나가기), 왼쪽 DECORATE 판(보기, 가구), 오른쪽 CREATOR TOOLS 판(기능 · 색 · 템플릿 · 채널 · 통계),
// 고른 가구 위의 막대, 가구 아래의 기능 말풍선, 기능 표, 알림.
// 엔진과는 방 루트 요소의 이벤트로만 이야기한다: heap:get 으로 한 번 읽고, heap:editcmd 로 시키고, heap:editstate 로 듣고,
// heap:thumb 으로 가구 그림을 받는다 (engine/dock-thumbs.js). 말풍선과 기능 표의 자리는 엔진이 프레임마다 정한다.

type TimeChoice = string | number;
// heap:get 이 돌려주는 값 중 여기서 쓰는 것 (engine/editor-bridge.js)
type RoomState = {
  room: { w: number; d: number };
  // DB에 저장된 layout 전체. 저장할 때 여기에 items, time, room, palette를 덮어 쓴다.
  layout: Record<string, unknown>;
  catalogue: { models: Model[] } | null;
  // creator.json의 링크 목록과 링크트리 주소. PC를 처음 만들 때 채워 넣는 데 쓴다.
  creatorLinks: { title: string; url?: string; email?: string }[];
  linktree: string | null;
};
// heap:editstate (engine/edit.js)
type EditState = {
  on: boolean;
  items: Item[];
  sel: number | null;
  time: TimeChoice;
  moving: { isNew: boolean; label: string } | null;
  canUndo: boolean;
  canRedo: boolean;
  dirty: boolean;
  notice: { text: string; undo: boolean; seq: number } | null;
  // layout.palette (null이면 기본 올리브 오후) · look: 이 마운트가 칠한 색 (그림 캐시의 열쇠) · mount: 엔진 마운트 번호
  palette: Record<string, unknown> | null;
  // layout.backdrop (null이면 시간 따라) · layout.brand (주인이 넣은 브랜드 색, null이면 없음)
  backdrop: Backdrop;
  brand: string[] | null;
  look: string;
  mount: number;
  // 방금 내려놓은 새 가구. 기능을 달 수 있으면 말풍선을 연다.
  placed: { index: number; seq: number } | null;
  // 방의 틀(템플릿)을 바꾸느라 방을 다시 띄우는 중. 팔레트와 배경은 다시 띄우지 않고 칠한다
  busy: boolean;
  // 카메라 (engine/edit-camera.js): plan 은 위에서 보기, fitted 는 확대나 이동 없이 맞춘 구도인지
  view: { plan: boolean; fitted: boolean };
  // 방의 틀(방 크기, 창문, 문 …) · 꾸미는 중인 방 이름 · 저장된 방 이름 · 팔로워로 보기 중
  shell: Record<string, unknown>;
  name: string;
  savedName: string;
  preview: boolean;
  // 고른 가구의 부분마다 지금 보이는 색 (색 묶음 C2, engine/furniture.js 의 partColours). 고른 것이 없으면 null
  partColours: Record<string, string> | null;
};

const HAND_PREFIX = "hand:";
const byHand = (m: Model) => m.id.startsWith(HAND_PREFIX);
const RECENT_KEY = "heap-editor-recent";
const RECENT_MAX = 12;

// [시간 이름, 한국어, 영어]
const TIMES: [string, string, string][] = [
  ["auto", "자동", "Auto"],
  ["dawn", "새벽", "Dawn"],
  ["morning", "아침", "Morning"],
  ["noon", "낮", "Noon"],
  ["golden", "노을", "Golden hour"],
  ["dusk", "해질녘", "Dusk"],
  ["night", "밤", "Night"],
];

// 왼쪽 DECORATE 판의 가구 분류: 큰 분류(MAIN CATEGORY) → 작은 분류(SUBCATEGORY) → 가구(DETAILS).
// 작은 분류가 하나뿐인 큰 분류는 작은 분류 줄 없이 바로 가구를 보인다. 모델이 없는 분류는 나오지 않는다.
// 카탈로그 category 로 나누고, 주방 category 의 욕실 가구와 소품 category 의 세탁기·쿠션은 이름(id)으로 갈라낸다.
type Sub = { key: string; ko: string; en: string; has: (m: Model) => boolean };
type Cat = { key: string; ko: string; en: string; subs: Sub[] };
const isBath = (m: Model) => /^(bathroom|bathtub|shower|toilet|washer|dryer)/.test(m.id);
const isPillow = (m: Model) => m.id.startsWith("pillow");
const ofCat = (c: string) => (m: Model) => m.category === c;
const KNOWN = ["bed", "table", "chair", "sofa", "shelf", "kitchen", "screen", "audio", "lamp", "plant", "rug", "decor", "크리스마스", "food", "hand"];
const CATS: Cat[] = [
  {
    key: "furniture",
    ko: "가구",
    en: "Furniture",
    subs: [
      { key: "beds", ko: "침대", en: "Beds", has: ofCat("bed") },
      { key: "tables", ko: "책상·탁자", en: "Tables", has: ofCat("table") },
      { key: "chairs", ko: "의자", en: "Chairs", has: ofCat("chair") },
      { key: "sofas", ko: "소파", en: "Sofas", has: ofCat("sofa") },
      { key: "storage", ko: "수납", en: "Storage", has: ofCat("shelf") },
    ],
  },
  { key: "bath", ko: "욕실", en: "Bath", subs: [{ key: "bath", ko: "욕실", en: "Bath", has: (m) => isBath(m) && (m.category === "kitchen" || m.category === "decor") }] },
  { key: "kitchen", ko: "주방", en: "Kitchen", subs: [{ key: "kitchen", ko: "주방", en: "Kitchen", has: (m) => m.category === "kitchen" && !isBath(m) }] },
  {
    key: "electronics",
    ko: "전자기기",
    en: "Electronics",
    subs: [
      { key: "screens", ko: "화면", en: "Screens", has: ofCat("screen") },
      { key: "audio", ko: "음향", en: "Audio", has: ofCat("audio") },
    ],
  },
  { key: "lighting", ko: "조명", en: "Lighting", subs: [{ key: "lighting", ko: "조명", en: "Lighting", has: ofCat("lamp") }] },
  { key: "plants", ko: "식물", en: "Plants", subs: [{ key: "plants", ko: "식물", en: "Plants", has: ofCat("plant") }] },
  {
    key: "textiles",
    ko: "패브릭",
    en: "Textiles",
    subs: [
      { key: "rugs", ko: "러그", en: "Rugs", has: ofCat("rug") },
      { key: "pillows", ko: "쿠션", en: "Pillows", has: isPillow },
    ],
  },
  // 방 소품(손 가구): 사진 더미, 방명록, 액자, 달력 …
  { key: "memories", ko: "추억", en: "Memories", subs: [{ key: "memories", ko: "추억", en: "Memories", has: ofCat("hand") }] },
  // 여기 없는 category 도 소품으로 간다
  { key: "decors", ko: "소품", en: "Decors", subs: [{ key: "decors", ko: "소품", en: "Decors", has: (m) => (m.category === "decor" || !KNOWN.includes(m.category)) && !isBath(m) && !isPillow(m) }] },
  { key: "seasonal", ko: "크리스마스", en: "Seasonal", subs: [{ key: "seasonal", ko: "크리스마스", en: "Seasonal", has: ofCat("크리스마스") }] },
  // 이야기 소품 (catalogue.json 의 _story)
  { key: "food", ko: "먹방", en: "Food", subs: [{ key: "food", ko: "먹방", en: "Food", has: ofCat("food") }] },
];
const catName = (c: { ko: string; en: string }, lang: Language) => (lang === "en" ? c.en : c.ko);
// 가구 하나가 들어가는 큰 분류와 작은 분류 (찾기에 이름을 보탠다)
const placeOf = (m: Model): [Cat, Sub] | null => {
  for (const c of CATS) for (const s of c.subs) if (s.has(m)) return [c, s];
  return null;
};
// 분류 칸의 그림: 시안의 회색 동그라미 위에 잉크색 픽셀 아이콘 (cat-icons.ts, Pixelarticons). 열쇠는 큰 분류와 작은 분류의 key
function CatIcon({ k }: { k: string }) {
  return (
    <svg className="ed-caticon" viewBox="0 0 108 108" aria-hidden="true">
      <circle cx="54" cy="54" r="54" fill="#D4CBC7" />
      {k === "bath" ? (
        <svg x="22" y="22" width="64" height="64" viewBox="0 0 90 90">
          <path d={BATH_ICON} fill="#451400" />
        </svg>
      ) : PIXEL_ICONS[k] ? (
        <svg x="27" y="27" width="54" height="54" viewBox="0 0 24 24">
          <path d={PIXEL_ICONS[k]} fill="#451400" />
        </svg>
      ) : null}
    </svg>
  );
}
// 엔진이 직접 만드는 가구(벽 액자, 책상 달력, 방 v2 의 방 소품)는 카탈로그에 없어서 한 묶음으로 따로 낸다. 그림은 없고 이름만 보인다
// (사진 더미는 일반 폴라로이드 그림, HAND_PIC). 방 v2: 사진 더미, 탁자, 휴대폰, 방명록, 스크린, 포스터, 창은 모두 가구다 (docs/dev/heap-room-v2.md).
const HAND_MODELS: Model[] = [
  { id: `${HAND_PREFIX}heap`, label: "사진 더미", category: "hand" },
  { id: `${HAND_PREFIX}heapBox`, label: "신발상자 더미", category: "hand" },
  { id: `${HAND_PREFIX}lowTable`, label: "좌식 탁자", category: "hand" },
  { id: `${HAND_PREFIX}phone`, label: "휴대폰", category: "hand" },
  { id: `${HAND_PREFIX}guestbook`, label: "방명록", category: "hand" },
  { id: `${HAND_PREFIX}guestbookStand`, label: "방명록 받침대", category: "hand" },
  { id: `${HAND_PREFIX}screen`, label: "스크린", category: "hand" },
  { id: `${HAND_PREFIX}poster`, label: "포스터", category: "hand" },
  { id: `${HAND_PREFIX}window`, label: "창문", category: "hand" },
  { id: `${HAND_PREFIX}projector`, label: "영사기", category: "hand" },
  { id: `${HAND_PREFIX}frame`, label: "벽 액자", category: "hand" },
  { id: `${HAND_PREFIX}calendar`, label: "탁상 달력", category: "hand" },
  { id: `${HAND_PREFIX}glow`, label: "작은 빛", category: "hand" },
];
// 소품 묶음(GROUPS 의 "소품")에 카탈로그 모델과 함께 내는 손 가구. 방 소품 묶음에는 나오지 않는다
const DECOR_HANDS: Model[] = [{ id: `${HAND_PREFIX}globe`, label: "스노우 글로브", category: "decor" }];
// 러그 묶음에 카탈로그 러그와 함께 내는 손 가구: 크기(가로·세로)를 바꾸고 바탕·테두리를 칠하는 네모 러그 (engine/low-table.js 의 buildRug)
// 따로 선 러그의 기본 크기 (rug 가 없을 때. layout.ts 의 HAND_FOOTPRINT.rug = 엔진의 RUG_DEFAULT)
const RUG_DEFAULT = HAND_FOOTPRINT.rug;
const RUG_HANDS: Model[] = [{ id: `${HAND_PREFIX}rug`, label: "크기 조절 러그", category: "rug" }];
// 독의 손 가구 id → 커서에 붙일 항목 (x, z, rot 는 엔진이 정한다). 없는 id 는 { type: id } 다.
// 벽에 거는 스크린, 포스터, 창의 높이는 엔진이 정한다 (edit.js 의 handDefaultY). 액자는 HEAP_POLICY.frameY 에 건다.
const HAND_TEMPLATE: Record<string, Partial<Item>> = {
  heapBox: { type: "heap", style: "box" },
  guestbookStand: { type: "guestbook", style: "stand" },
  window: { type: "window", w: 1.3, h: 1.2 },
  frame: { type: "frame", y: HEAP_POLICY.frameY },
  calendar: { type: "calendar", fn: { kind: "calendar", entries: [] } },
  glow: { type: "glow", level: 3 },
};
const HEAP_IDS = new Set([`${HAND_PREFIX}heap`, `${HAND_PREFIX}heapBox`]);
// 벽을 따라 움직이고 높이를 바꾸는 손 가구 (벽 가구 모델처럼 ▲▼ 단추를 보인다)
const WALL_HANDS = new Set(["screen", "poster", "window"]);
// 사진 더미는 방에 놓였을 때만 더미나 상자 모양이다. 메뉴에서는 일반 폴라로이드 그림이다.
const POLAROID_PIC =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-8 32 32)"><rect x="14" y="8" width="36" height="44" rx="1.5" fill="#F3EADB" stroke="#565344" stroke-width="2"/><rect x="18" y="12" width="28" height="26" fill="#A6613C"/><circle cx="38" cy="19" r="4" fill="#F3EADB" opacity="0.8"/><path d="M18 38 L27 27 L34 34 L39 29 L46 38 Z" fill="#565344"/></g></svg>',
  );
// 창문은 벽 구멍과 틀을 방의 틀(shell.js)이 짓고 가구 묶음은 비어 있어 엔진이 찍을 것이 없다. 그래서 그림을 그려 둔다.
const WINDOW_PIC =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="12" y="8" width="40" height="46" fill="#E9DCC4" stroke="#565344" stroke-width="3"/><rect x="16" y="12" width="14" height="18" fill="#F6D9A8"/><rect x="34" y="12" width="14" height="18" fill="#F6D9A8"/><rect x="16" y="34" width="14" height="16" fill="#EFC98F"/><rect x="34" y="34" width="14" height="16" fill="#EFC98F"/><rect x="9" y="52" width="46" height="4" fill="#A6613C"/></svg>',
  );
// 엔진이 찍지 않고 그림을 쓰는 방 소품. 나머지 방 소품은 엔진이 방과 같은 BUILD 로 지어 찍는다 (dock-thumbs.js)
const HAND_PIC: Record<string, string> = {
  [`${HAND_PREFIX}heap`]: POLAROID_PIC,
  [`${HAND_PREFIX}heapBox`]: POLAROID_PIC,
  [`${HAND_PREFIX}window`]: WINDOW_PIC,
};
// 독의 손 가구 id → 엔진이 지을 항목 모양 (자리는 원점)
const handItemOf = (id: string): Partial<Item> => {
  const key = id.slice(HAND_PREFIX.length);
  return { ...(HAND_TEMPLATE[key] ?? { type: key }), x: 0, z: 0 } as Partial<Item>;
};
// 카탈로그 이름을 바꿔 부르는 모델 (방 v2: 받침 하나의 원탁을 카페 탁자로)
const LABEL_OVERRIDE: Record<string, [string, string]> = { tableRound: ["카페 탁자", "Café table"] };
// 방 소품(손 가구)의 영어 이름
const HAND_EN: Record<string, string> = {
  [`${HAND_PREFIX}heap`]: "Photo pile",
  [`${HAND_PREFIX}heapBox`]: "Shoebox pile",
  [`${HAND_PREFIX}lowTable`]: "Low table",
  [`${HAND_PREFIX}phone`]: "Phone",
  [`${HAND_PREFIX}guestbook`]: "Guestbook",
  [`${HAND_PREFIX}guestbookStand`]: "Guestbook stand",
  [`${HAND_PREFIX}screen`]: "Screen",
  [`${HAND_PREFIX}poster`]: "Poster",
  [`${HAND_PREFIX}window`]: "Window",
  [`${HAND_PREFIX}projector`]: "Projector",
  [`${HAND_PREFIX}frame`]: "Wall frame",
  [`${HAND_PREFIX}calendar`]: "Desk calendar",
  [`${HAND_PREFIX}glow`]: "Small light",
  [`${HAND_PREFIX}globe`]: "Snow globe",
  [`${HAND_PREFIX}rug`]: "Sizable rug",
  [`${HAND_PREFIX}shelf`]: "Album shelf",
};
// 독에 보이는 가구 이름을 고른 언어로
const localModel = (m: Model, lang: Language): Model => {
  if (LABEL_OVERRIDE[m.id]) return { ...m, label: LABEL_OVERRIDE[m.id][lang === "en" ? 1 : 0] };
  if (lang === "ko") return { ...m, label: catalogueLabel(m, lang) };
  return { ...m, label: HAND_EN[m.id] ?? catalogueLabel(m, lang) };
};

// 여섯 기능: CREATOR TOOLS 의 FEATURES 순서, 짧은 이름, 칸의 표시, 기본 모양 (붙일 가구가 없을 때 커서에 올린다)
const FN_ORDER: SlotKind[] = ["music", "latest", "pc", "keepsake", "calendar", "tree"];
const FN_NAME: Record<SlotKind, [string, string]> = {
  music: ["음악", "Music"],
  latest: ["최신 영상", "Recent video"],
  pc: ["PC 링크", "PC link"],
  keepsake: ["기념품", "Keepsake"],
  calendar: ["달력", "Calendar"],
  tree: ["쪽지 트리", "Letter"],
};
const fnName = (k: SlotKind, lang: Language) => FN_NAME[k][lang === "en" ? 1 : 0];
const FN_GLYPH: Record<SlotKind, string> = { music: "♪", latest: "▶", pc: "↗", keepsake: "★", calendar: "▦", tree: "✦" };
const FN_DEFAULT: Record<SlotKind, string> = { music: "radio", latest: "televisionModern", pc: "laptop", keepsake: `${HAND_PREFIX}frame`, calendar: `${HAND_PREFIX}calendar`, tree: "holidayTreeDecorated" };

const NOTICE_MS = 6000;

const kindsOfId = (id: string): SlotKind[] =>
  id.startsWith(HAND_PREFIX) ? slotKindsFor(id.slice(HAND_PREFIX.length)) : slotKindsFor("model", id);
const fnKey = (fn: SlotFn | undefined) => JSON.stringify(fn ?? null);

// 최근에 꺼낸 가구 (이 브라우저에만 남는다). 저장소를 못 쓰면 빈 목록으로 시작한다.
function readRecent(): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
function writeRecent(ids: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch {
    /* 저장소를 못 쓰는 창: 최근 목록은 이 화면에서만 산다 */
  }
}

// 가구 그림. 엔진에 heap:thumb 으로 부탁하고, 이 마운트가 칠한 색(look)과 모델 id 로 기억한다.
// 마운트가 바뀌면(팔레트를 칠하면) 그리던 부탁은 버려지므로, 기다리는 표는 마운트 번호로 나눈다.
// 그림은 지금 마운트의 것만 둔다: 마운트(팔레트)가 바뀌면 옛 그림과 기다리던 표를 버린다.
// 부탁마다 token 을 넘기고, 이 effect 가 정리되면 token.live 를 끈다: 엔진은 꺼진 부탁을 그리지 않고, 늦게 온 그림은 받지 않는다.
function useThumbs(rootRef: RefObject<HTMLDivElement | null>, look: string, mount: number, ids: string[]) {
  const scope = `${mount}|${look}`;
  const [pics, setPics] = useState<{ scope: string; map: Record<string, string | null> }>({ scope, map: {} });
  const pending = useRef<{ scope: string; ids: Set<string> }>({ scope, ids: new Set() });
  // 그림이 따로 있는 방 소품(HAND_PIC)은 부탁하지 않는다. 나머지 방 소품은 항목 모양(item)을 함께 보내 엔진이 지어 찍는다
  const want = ids.filter((id) => !(id in HAND_PIC)).join(",");
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !look || !want) return;
    if (pending.current.scope !== scope) pending.current = { scope, ids: new Set() };
    const mine = pending.current, token = { live: true }, asked: string[] = [];
    for (const id of want.split(",")) {
      if (mine.ids.has(id)) continue;
      mine.ids.add(id);
      asked.push(id);
      root.dispatchEvent(
        new CustomEvent("heap:thumb", {
          detail: {
            id,
            token,
            item: id.startsWith(HAND_PREFIX) ? handItemOf(id) : undefined,
            cb: (url: string | null) => {
              if (!token.live) return;
              asked.splice(asked.indexOf(id), 1);
              setPics((prev) => {
                const map = prev.scope === scope ? prev.map : {};
                return id in map ? (prev.scope === scope ? prev : { scope, map }) : { scope, map: { ...map, [id]: url } };
              });
            },
          },
        }),
      );
    }
    return () => {
      token.live = false;
      for (const id of asked) mine.ids.delete(id); // 끝나지 않은 부탁은 다음에 다시 할 수 있게
    };
  }, [rootRef, look, scope, want]);
  return (id: string): string | null | undefined => (pics.scope === scope ? pics.map[id] : undefined);
}

// 가구 칸 하나: 그림(오기 전에는 빈 자리), 이름, 달 수 있는 기능의 표시.
function Tile({ m, pic, pressed, disabled, onPick }: { m: Model; pic: string | null | undefined; pressed: boolean; disabled: boolean; onPick: () => void }) {
  const lang = useLanguage();
  const kinds = kindsOfId(m.id);
  const fnText = kinds.map((k) => fnName(k, lang)).join(", ");
  const fnWord = lang === "en" ? "Functions" : "기능";
  return (
    <button type="button" className="ed-tile" aria-pressed={pressed} disabled={disabled} onClick={onPick} title={kinds.length ? `${m.label} · ${fnWord}: ${fnText}` : m.label}>
      {/* 그림은 엔진이 그린 data: 주소라 next/image 가 할 일이 없다 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {pic ? <img src={pic} alt="" draggable={false} /> : <span className="ed-pic" aria-hidden="true" />}
      <span className="ed-name">{m.label}</span>
      {kinds.length > 0 && (
        <span className="ed-tag" aria-label={`${fnWord}: ${fnText}`}>
          {kinds.map((k) => FN_GLYPH[k]).join(" ")}
        </span>
      )}
    </button>
  );
}

export function RoomEditor({
  rootRef,
  roomUuid,
  roomName,
  onClose,
  preview,
  setPreview,
  action,
  beforeSave,
  onSaved,
  owner,
  noteRevealAt,
  onRevealSaved,
}: {
  rootRef: RefObject<HTMLDivElement | null>;
  roomUuid: string;
  // 저장된 방 이름. 엔진의 상태가 오기 전에만 보인다.
  roomName: string;
  onClose: () => void;
  preview: boolean;
  setPreview: (v: boolean) => void;
  // 체크리스트가 시킨 일 (heap-room.tsx). seq 가 바뀔 때마다 한 번 한다.
  action: { kind: ChecklistAction; seq: number } | null;
  // 이번 방문에서 마지막으로 저장하기 바로 전의 모습 (저장 전으로). 없으면 null.
  beforeSave: SavedRoom | null;
  onSaved: (prev: SavedRoom, next: SavedRoom) => void;
  // 방 주인의 채널과 영상 (채널 탭)
  owner: HeapOwnerData | null;
  // 쪽지 공개 시각(ISO, 없으면 null)과 공개일 칸이 저장한 뒤의 알림. 공개일은 꾸미기 저장과 따로 바로 저장된다 (fn-form.tsx).
  noteRevealAt: string | null;
  onRevealSaved: (iso: string | null) => void;
}) {
  const lang = useLanguage();
  const tx = useCallback((ko: string, en: string) => (lang === "en" ? en : ko), [lang]);
  const localize = useLocalize();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [st, setSt] = useState<EditState | null>(null);
  // 왼쪽 DECORATE 판(.ed-side)은 가구, 오른쪽 CREATOR TOOLS 판(.ed-tools)은 기능 · 색 · 템플릿 · 채널 · 통계다. 둘 다 늘 열려 있다.
  // 오른쪽 판의 섹션 (체크리스트 단추가 그 섹션으로 넘긴다)
  const sections = useRef<Partial<Record<"fn" | "pal" | "tpl" | "ch" | "st", HTMLElement | null>>>({});
  const goSection = (k: "fn" | "pal" | "ch") => sections.current[k]?.scrollIntoView({ block: "start", behavior: "smooth" });
  // FEATURES 섹션 위에 있는 동안은 기능을 달 수 있는 빈 가구에도 점선 + 표를 보인다
  const [fnHint, setFnHint] = useState(false);
  // 위 막대의 ⋯ 메뉴 (시간, 처음으로, 저장 전으로). left 는 메뉴를 펼칠 자리(방 루트 기준 px)
  const [menu, setMenu] = useState<{ left: number } | null>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  // 위 막대에서 고치는 중인 방 이름 (null 이면 고치지 않는다)과 그 이름이 왜 안 되는지
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [nameErr, setNameErr] = useState("");
  // 이 화면이 띄우는 알림 (템플릿, 저장 전으로). 엔진의 알림은 방을 다시 띄우면 지워져서 따로 둔다. undo 면 되돌리기 단추가 붙는다.
  const [note, setNote] = useState<{ text: string; undo: boolean; seq: number } | null>(null);
  const noteSeq = useRef(0);
  const [recent, setRecent] = useState<string[]>(readRecent);
  // 고른 큰 분류("recent" 는 최근)와 작은 분류. null 이면 고르지 않았다
  const [cat, setCat] = useState<string | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [armedId, setArmedId] = useState<string | null>(null);
  // 유료 가구를 누르면 결제 팝업을 띄운다 (paidIds). 아직 결제는 붙이지 않아 보여 주기만 한다
  const [paying, setPaying] = useState<Model | null>(null);
  // 열린 기능 말풍선 (가구 번호). 고른 가구가 바뀌면 닫힌다.
  const [bubbleFor, setBubbleFor] = useState<number | null>(null);
  // 올바르지 않아 아직 저장하지 않은 기능 값. base 는 그때의 가구 기능이다: 되돌리기 등으로 가구 쪽이 바뀌면 이 값은 버린다.
  const [draft, setDraft] = useState<{ index: number; fn: SlotFn; base: string; error: string } | null>(null);
  const [swapOpen, setSwapOpen] = useState(false);
  // 고른 가구 위 막대의 「색」 창 (piece-colour.tsx)
  const [paintOpen, setPaintOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [goneSeq, setGoneSeq] = useState(0);
  // 기능 탭에서 "놓기"로 꺼낸 가구에 내려놓자마자 달 기능
  const pendingKind = useRef<SlotKind | null>(null);
  const placedSeq = useRef(0);
  const onPlaced = useRef<(index: number, items: Item[]) => void>(() => {});
  // 이 편집기가 살아 있는지. 닫히거나 다른 방으로 바뀐 뒤 늦게 끝난 저장은 아무것도 바꾸지 않는다.
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const send = useCallback(
    (type: string, detail: unknown) => rootRef.current?.dispatchEvent(new CustomEvent(type, { detail })),
    [rootRef],
  );
  const cmd = useCallback((detail: Record<string, unknown>) => send("heap:editcmd", detail), [send]);

  // 엔진의 편집 상태를 듣는다. heap-room.tsx의 effect가 heap:edit 을 보내기 전에 붙는다 (자식 effect가 먼저 돈다).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onState = (e: Event) => {
      const next = (e as CustomEvent<EditState>).detail;
      setSt(next);
      if (!next.moving) setArmedId(null);
      if (next.dirty) setSaveNote("");
      if (next.placed && next.placed.seq !== placedSeq.current) {
        placedSeq.current = next.placed.seq;
        const { index } = next.placed, items = next.items;
        queueMicrotask(() => onPlaced.current(index, items));
      }
    };
    root.addEventListener("heap:editstate", onState);
    let alive = true;
    root.dispatchEvent(
      new CustomEvent("heap:get", {
        detail: (state: RoomState) => {
          if (alive) setRoom(state);
        },
      }),
    );
    return () => {
      alive = false;
      root.removeEventListener("heap:editstate", onState);
    };
  }, [rootRef]);

  // 알림은 새 것이 올 때 보이고 6초 뒤(또는 되돌리기를 누르면) 사라진다. 사라진 알림의 번호를 기억한다.
  const noticeSeq = st?.notice?.seq ?? 0;
  useEffect(() => {
    if (!noticeSeq) return;
    const t = window.setTimeout(() => setGoneSeq(noticeSeq), NOTICE_MS);
    return () => window.clearTimeout(t);
  }, [noticeSeq]);
  const [goneNote, setGoneNote] = useState(0);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setGoneNote(note.seq), NOTICE_MS + 2000);
    return () => window.clearTimeout(t);
  }, [note]);
  // 엔진의 알림이 이 화면의 알림보다 새것이면 그것을 보여 준다 (번호는 엔진과 이 화면이 따로 센다)
  const engineNotice = st?.notice && st.notice.seq !== goneSeq ? st.notice : null;
  const localNote = note && note.seq !== goneNote ? note : null;
  const shownNotice = engineNotice ?? localNote;

  const models = useMemo(
    () => (room?.catalogue?.models ?? []).map((m) => localModel(m, lang)),
    [room?.catalogue?.models, lang],
  );
  // 독에 내놓는 모델: 벽 조각(catalogue.json 의 mount "structure")은 뺀다. 벽에 거는 것("wall")과 천장에 다는 것("ceiling")은 엔진이 벽과 천장에 붙인다.
  // 이미 방에 놓인 것은 그대로 그려지고 고르고 옮기고 넣을 수 있다 (이름은 models 전체에서 찾는다).
  const placeable = models.filter((m) => m.mount !== "structure");
  const items = useMemo(() => st?.items ?? [], [st?.items]);
  const sel = st?.sel ?? null;
  const selItem = sel != null ? items[sel] : undefined;
  // 고른 가구가 어디에 거는 것인지 ("wall" | "ceiling" | undefined). 벽 가구는 돌리지 않고 높이를 바꾼다.
  const mountOf = (it: Item | undefined) => (it?.type === "model" ? models.find((m) => m.id === it.model)?.mount : undefined);
  const selMount = mountOf(selItem);
  // 벽을 따라 움직이고 높이를 바꾸는 것: 벽 가구 모델과 방 v2 의 스크린, 포스터, 창
  const selWall = selMount === "wall" || (!!selItem && WALL_HANDS.has(selItem.type));
  // 사진 더미는 방에 하나까지 (layout.ts). 있으면 독의 더미는 고를 수 없다
  const heapTaken = items.some((it) => it.type === "heap");
  const busy = !!st?.busy;
  // 위에서 보기 중 (engine/edit-camera.js)
  const plan = !!st?.view?.plan;
  const bubbleOpen = bubbleFor != null && bubbleFor === sel && !!selItem && !st?.moving && !busy && canCarryFn(selItem);
  // 고른 가구가 바뀌면 모양 바꾸기 목록도 닫는다 (렌더 중에 앞의 값과 견준다)
  const [swapSel, setSwapSel] = useState<number | null>(null);
  if (swapSel !== sel) {
    setSwapSel(sel);
    setSwapOpen(false);
    setPaintOpen(false);
  }
  // 고른 가구가 칠할 수 있는 부분 (카탈로그의 parts). Kenney 모델과 따로 선 러그(parts.ts 의 HAND_PARTS)만 갖는다
  const selParts = selItem?.type === "model" ? (models.find((m) => m.id === selItem.model)?.parts ?? []) : selItem ? [...(HAND_PARTS[selItem.type] ?? [])] : [];
  const paintShown = paintOpen && !!selItem && selParts.length > 0 && !st?.moving && !busy;

  // PC를 처음 만들 때 채우는 링크: creator.json의 목록 + 링크트리. 칸 수와 글자 수 한도에 맞춰 자른다.
  const prefill = useCallback((): PcLink[] => {
    const links: PcLink[] = [];
    for (const L of room?.creatorLinks ?? []) {
      const title = [...L.title].slice(0, HEAP_POLICY.linkTitleMaxChars).join("");
      if (L.email) links.push({ title, email: L.email });
      else if (L.url) links.push({ title, url: L.url });
    }
    if (room?.linktree) links.push({ title: "Linktree", url: room.linktree });
    return links.slice(0, HEAP_POLICY.pcLinksMax);
  }, [room]);

  // 기능 값 하나를 받는다. 서버와 같은 검사(checkFn)를 통과한 값만 엔진에 넣고, 아니면 말풍선이 들고 있는다.
  const applyFn = useCallback(
    (index: number, item: Item, fn: SlotFn | undefined) => {
      if (fn === undefined) {
        cmd({ op: "fn", index, fn: undefined });
        setDraft(null);
        return;
      }
      const r = checkFn(fn, item.type, item.model, "fn");
      const treeTaken = fn.kind === "tree" && items.some((o, i) => i !== index && o.fn?.kind === "tree");
      if (treeTaken) setDraft({ index, fn, base: fnKey(item.fn), error: tx(`쪽지 트리는 방에 ${HEAP_POLICY.treesPerRoom}개까지예요.`, `Up to ${HEAP_POLICY.treesPerRoom} letter tree(s) per room.`) });
      else if ("error" in r) setDraft({ index, fn, base: fnKey(item.fn), error: r.error.replace(/^fn[^:]*:\s*/, "") });
      else {
        cmd({ op: "fn", index, fn: r.fn });
        setDraft(null);
      }
    },
    [cmd, items, tx],
  );

  // 가구를 고르고 말풍선을 연다. kind 를 주면 기능이 없는 가구에 그 기능을 바로 단다 (값이 비어 있으면 말풍선이 들고 있는다).
  const openBubble = useCallback(
    (index: number, item: Item, kind?: SlotKind) => {
      cmd({ op: "select", index });
      setBubbleFor(index);
      setDraft(null);
      if (kind && !item.fn && slotKindsFor(item.type, item.model).includes(kind)) applyFn(index, item, newFn(kind, prefill));
    },
    [cmd, applyFn, prefill],
  );

  // 새 가구를 내려놓으면: 기능 탭에서 꺼낸 것은 그 기능을 달고, 기능을 달 수 있는 가구면 말풍선을 연다.
  useEffect(() => {
    onPlaced.current = (index, list) => {
      const it = list[index];
      const kind = pendingKind.current;
      pendingKind.current = null;
      if (!it || !canCarryFn(it)) return;
      openBubble(index, it, kind ?? undefined);
    };
  });

  // 서버에는 layout 전체를 보낸다. DB의 기존 layout에 편집한 items, time, palette 와 방의 틀(방 크기, 창문, 문 …)을 덮어 쓴다.
  // 힙에서 뺀 영상 목록(excludedReels)은 보내지 않는다: 채널 탭이 이 방문 중에 바꿨을 수 있고, 서버(saveRoomLayout)가 DB의 목록을 그대로 남긴다.
  // 방 이름을 고쳤으면 같은 저장에 이름을 실어 보낸다: 서버는 레이아웃과 이름을 한 번에 저장하거나 둘 다 저장하지 않는다.
  const save = useCallback(async (): Promise<boolean> => {
    if (saving || !room || !st || st.busy) return false;
    setSaving(true);
    setSaveNote("");
    // links 가 없는 PC 는 엔진이 정적 creator.json 링크를 대신 보여 준다. 서버가 검증하지 못하는 링크라 열람 집계가 버려지므로, 저장할 때 그 링크를 PC 의 links 로 옮겨 적는다.
    const fallback = prefill();
    const items = fallback.length ? st.items.map((it) => (it.fn?.kind === "pc" && it.fn.links === undefined ? { ...it, fn: { ...it.fn, links: fallback } } : it)) : st.items;
    const layout: Record<string, unknown> = { ...room.layout, items, time: st.time };
    delete layout.excludedReels;
    for (const key of SHELL_KEYS) delete layout[key];
    Object.assign(layout, st.shell);
    if (!layout.room) layout.room = { w: room.room.w, d: room.room.d };
    if (st.palette) layout.palette = st.palette;
    else delete layout.palette;
    if (st.backdrop) layout.backdrop = st.backdrop;
    else delete layout.backdrop;
    if (st.brand) layout.brand = st.brand;
    else delete layout.brand;
    const name = st.name !== st.savedName ? st.name : undefined;
    const prev: SavedRoom = { layout: room.layout, name: st.savedName };
    try {
      const result = await saveLayoutAction(roomUuid, layout, name);
      if (!alive.current) return false;
      if (result.ok) {
        // 엔진의 기준(버리고 나가기의 목표)을 방금 저장한 상태로 옮긴다. 엔진은 다른 방의 roomUuid 면 버린다.
        send("heap:saved", { roomUuid, layout, name: st.name });
        setRoom({ ...room, layout });
        onSaved(prev, { layout, name: st.name });
        setSaveNote(tx("저장했어요", "Saved"));
        return true;
      }
      // 서버가 돌려주는 detail은 "items[26].fn.links[6]: 이메일 주소가 …" 꼴이다. 크리에이터에게는 가구 번호를 뺀 말만 보여 주고 전체는 콘솔에 남긴다.
      if ("detail" in result) console.warn("[heap-room] 저장 거절", result.detail);
      setSaveNote("detail" in result ? `${localize(result.message)} (${localize(result.detail.replace(/^items\[\d+\][^:]*:\s*/, ""))})` : localize(result.message));
    } catch {
      if (alive.current) setSaveNote(tx("저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.", "Couldn’t save. Please try again in a moment."));
    } finally {
      if (alive.current) setSaving(false);
    }
    return false;
  }, [saving, room, st, roomUuid, send, onSaved, prefill, tx, localize]);

  // Ctrl+S 는 저장. 브라우저의 페이지 저장은 막는다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        // 기능 양식에 입력하는 중에는 저장하지 않는다 (덜 쓴 값은 아직 엔진에 없다)
        const t = e.target as HTMLElement | null;
        if (t && t.closest("input, textarea, select, [contenteditable]")) return;
        if (st?.dirty) void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, st?.dirty]);

  // 저장 안 된 변경이 있는 동안 창을 닫거나 새로 고치면 브라우저가 묻는다 (판정 J9). 앱 안의 나가기는 아래 대화창이 묻는다.
  const dirty = !!st?.dirty;
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  // 팔로워로 보기: 켜고 끄는 것을 엔진에 알린다. 보는 동안 아무 키나 누르면 돌아온다 (그 키는 다른 데로 가지 않는다).
  // V 는 꾸미기에서 팔로워로 보기를 켠다 (글자를 쓰는 칸에서는 아니다).
  useEffect(() => {
    if (st) cmd({ op: "preview", value: preview });
  }, [cmd, preview, st?.mount]); // eslint-disable-line react-hooks/exhaustive-deps -- 다시 마운트한 엔진에도 다시 알린다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (preview) {
        if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        setPreview(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== "v") return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest("input, textarea, select, [contenteditable], .ed-bubble")) return;
      if (st?.busy) return;
      e.preventDefault();
      setPreview(true);
    };
    window.addEventListener("keydown", onKey, { capture: preview });
    return () => window.removeEventListener("keydown", onKey, { capture: preview });
  }, [preview, setPreview, st?.busy]);

  // ⋯ 메뉴는 바깥을 누르거나 Esc, 창 크기가 바뀌면 닫는다
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest(".ed-menu") || t.closest(".ed-more"))) return;
      setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    const onResize = () => setMenu(null);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [menu]);

  const leave = () => {
    if (st?.dirty) setLeaving(true);
    else onClose();
  };
  const discardAndLeave = () => {
    cmd({ op: "discard" });
    onClose();
  };
  const saveAndLeave = async () => {
    if (await save()) onClose();
    else setLeaving(false);
  };

  // 카탈로그 항목(또는 손으로 만드는 가구)을 커서에 올린다. fn 이 있으면 그 기능을 단 채로 놓인다.
  // 높이(y)는 주지 않는다: 작은 가구는 엔진(edit.js)이 커서 아래 가구의 윗면을 재어 올리고, 벽·천장 가구는 모델의 키로 정한다.
  const arm = (m: Model, fn?: SlotFn) => {
    if (armedId === m.id && !fn) {
      cmd({ op: "cancel" });
      setArmedId(null);
      return;
    }
    const hand = m.id.startsWith(HAND_PREFIX) ? m.id.slice(HAND_PREFIX.length) : null;
    const template: Item = hand
      ? { type: hand, ...HAND_TEMPLATE[hand], x: 0, z: 0, rot: 0 }
      : { type: "model", model: m.id, x: 0, z: 0, rot: 0, ...(fn ? { fn } : {}) };
    setArmedId(m.id);
    setBubbleFor(null);
    setDraft(null);
    const next = [m.id, ...recent.filter((id) => id !== m.id)].slice(0, RECENT_MAX);
    setRecent(next);
    writeRecent(next);
    cmd({ op: "arm", template });
  };

  // ---------- 방 이름 ----------
  // 방 만들기 화면과 같은 규칙(checkRoomName). 맞으면 한 걸음으로 엔진에 넣고, 틀리면 칸을 열어 둔 채 까닭을 보여 준다.
  const shownName = st?.name ?? roomName;
  const startName = () => {
    setNameDraft(shownName);
    setNameErr("");
  };
  const commitName = (value: string, keepOpen: boolean) => {
    const r = checkRoomName(value);
    if (!r.ok) {
      if (keepOpen) setNameErr(tx(`방 이름은 1자 이상 ${HEAP_FUNNEL_POLICY.roomNameMaxChars}자 이하로, 줄바꿈 없이 적어 주세요.`, `Room names must be 1–${HEAP_FUNNEL_POLICY.roomNameMaxChars} characters, on one line.`));
      else setNameDraft(null); // 칸을 떠나면 틀린 값은 버리고 원래 이름으로 둔다
      return;
    }
    if (r.name !== shownName) cmd({ op: "name", value: r.name });
    setNameDraft(null);
    setNameErr("");
  };

  // ---------- 가구 목록: 분류, 찾기, 최근 ----------
  const handModels = HAND_MODELS.map((m) => localModel(m, lang));
  const decorHands = DECOR_HANDS.map((m) => localModel(m, lang));
  const rugHands = RUG_HANDS.map((m) => localModel(m, lang));
  const allModels = [...placeable, ...handModels, ...decorHands, ...rugHands];
  const byId = new Map(allModels.map((m) => [m.id, m]));
  // 모델이 있는 분류만
  const cats = CATS.map((c) => ({ ...c, subs: c.subs.filter((s) => allModels.some(s.has)) })).filter((c) => c.subs.length > 0);
  const catObj = cats.find((c) => c.key === cat) ?? null;
  const subObj = catObj?.subs.find((s) => s.key === sub) ?? null;
  const q = query.trim().toLowerCase();
  // 찾기: 이름(한국어 또는 영어), 모델 id 의 낱말, 분류 이름. 낱말마다 모두 맞아야 한다 ("의자" 는 의자 분류 전체를 찾는다).
  const hay = (m: Model) => {
    const p = placeOf(m);
    const names = p ? `${p[0].ko} ${p[0].en} ${p[1].ko} ${p[1].en}` : "";
    return `${m.label} ${m.id.replace(HAND_PREFIX, "").replace(/([a-z])([A-Z0-9])/g, "$1 $2")} ${names}`.toLowerCase();
  };
  const shownModels: Model[] = q
    ? allModels.filter((m) => q.split(/\s+/).every((w) => hay(m).includes(w)))
    : cat === "recent"
      ? recent.flatMap((id) => byId.get(id) ?? [])
      : subObj
        ? allModels.filter(subObj.has)
        : [];
  const showDetails = !!q || cat === "recent" || !!subObj;
  // 유료 가구: 작은 분류마다 목록의 두 번째, 네 번째, ... 칸 (절반). 찾기와 최근에서도 같은 가구가 유료다.
  // 엔진이 만드는 방 소품(손 가구: 방명록, 사진 더미, 액자 …)은 방의 기능이 걸려 있어 늘 무료다.
  const paidIds = new Set(
    cats.flatMap((c) => c.subs.flatMap((s) => allModels.filter((m) => s.has(m) && !byHand(m)).filter((_, i) => i % 2 === 1).map((m) => m.id))),
  );
  // 큰 분류를 누르면 그것만 남고 작은 분류가 열린다 (작은 분류가 하나면 바로 가구). 고른 것을 다시 누르면 모두 보인다
  const pickCat = (key: string) => {
    if (cat === key) {
      setCat(null);
      setSub(null);
      return;
    }
    const c = cats.find((x) => x.key === key);
    setCat(key);
    setSub(c && c.subs.length === 1 ? c.subs[0].key : null);
  };
  const pickSub = (key: string) => setSub(sub === key ? null : key);

  // ---------- 모양 바꾸기 ----------
  // 같은 기능을 달 수 있는 다른 모양. 기능이 달려 있으면 그 기능, 없으면 이 가구가 달 수 있는 기능 중 하나라도 같은 것.
  const swapChoices: Model[] = (() => {
    if (!selItem || selItem.type === "frame" || selItem.type === "calendar") return [];
    const need = selItem.fn ? [selItem.fn.kind] : slotKindsFor(selItem.type, selItem.model);
    if (!need.length) return [];
    const fits = (kinds: SlotKind[]) => kinds.some((k) => need.includes(k));
    // 벽·천장 가구는 같은 자리에 거는 것끼리만 바꾼다 (엔진의 swap 도 막는다)
    const list = placeable.filter((m) => m.id !== selItem.model && m.mount === selMount && fits(slotKindsFor("model", m.id)));
    if (selItem.type !== "shelf" && !selMount && fits(slotKindsFor("shelf"))) list.push({ id: `${HAND_PREFIX}shelf`, label: tx("앨범 책장", "Album shelf"), category: "shelf" });
    return list;
  })();

  // 기능 하나를 시작한다 (기능 탭의 단추, 체크리스트의 링크 놓기·기념품 놓기): 붙어 있으면 그 가구를 고르고 말풍선을 연다.
  // 없으면 달 수 있는 빈 가구에 달고, 그것도 없으면 기본 모양(dfltId)을 그 기능을 단 채 커서에 올린다.
  const fnAct = (k: SlotKind, dfltId: string = FN_DEFAULT[k]) => {
    const have = items.findIndex((it) => it.fn?.kind === k);
    const can = items.findIndex((it) => !it.fn && slotKindsFor(it.type, it.model).includes(k));
    const dflt = byId.get(dfltId);
    if (have >= 0) openBubble(have, items[have]);
    else if (can >= 0) openBubble(can, items[can], k);
    else if (dflt) {
      pendingKind.current = k === "latest" || k === "calendar" || k === "tree" ? null : k;
      arm(dflt, k === "latest" ? { kind: "latest" } : k === "tree" ? { kind: "tree" } : undefined);
    }
  };

  // ---------- 템플릿 (판정 J8) ----------
  // 가구, 팔레트, 방의 틀을 템플릿의 것으로 바꾸는 한 걸음. 지금 달린 기능은 템플릿의 맞는 가구로 옮기고, 갈 곳이 없으면 버린다 (되돌리기로 살아난다).
  const applyTemplate = (t: HeapTemplate) => {
    const target = Array.isArray(t.layout.items) ? (t.layout.items as MoveItem[]) : [];
    const { items: next, moved, dropped } = moveFunctions(items as MoveItem[], target);
    const nextItems = next as Item[];
    const movedText = moved.map((m) => `${fnName(m.kind, lang)} → ${itemLabel(nextItems[m.to], models, lang)}`).join(", ");
    const droppedText = dropped.map((d) => fnName(d.kind, lang)).join(", ");
    cmd({ op: "load", layout: { items: next, palette: t.layout.palette ?? null, shell: shellOf(t.layout) } });
    setBubbleFor(null);
    setDraft(null);
    setNote({
      text: [
        tx(`「${t.label}」 템플릿을 깔았어요`, `Applied the “${t.labelEn}” template`),
        movedText && `${tx("옮긴 기능", "Moved")}: ${movedText}`,
        droppedText && `${tx("놓을 곳이 없어 뺀 기능", "Removed (no place to put them)")}: ${droppedText}`,
      ]
        .filter(Boolean)
        .join(" · "),
      undo: true,
      seq: ++noteSeq.current,
    });
  };

  // ---------- 저장 전으로 (판정 J10) ----------
  const loadBeforeSave = () => {
    if (!beforeSave) return;
    const l = beforeSave.layout;
    cmd({
      op: "load",
      layout: {
        items: Array.isArray(l.items) ? l.items : [],
        palette: l.palette ?? null,
        shell: shellOf(l),
        time: l.time ?? "auto",
        backdrop: l.backdrop ?? null,
        brand: l.brand ?? null,
      },
      name: beforeSave.name,
    });
    setBubbleFor(null);
    setDraft(null);
    setNote({ text: tx("저장하기 전 모습을 불러왔어요 · 저장하면 팔로워에게 보여요", "Restored the version before saving · followers see it once you save"), undo: true, seq: ++noteSeq.current });
  };

  // ---------- 체크리스트의 단추 (setup-checklist.tsx) ----------
  // 꾸미기를 막 연 경우에는 엔진의 상태와 가구 목록이 온 뒤에 한다. 같은 일(seq)은 한 번만.
  const doneAction = useRef(0);
  const ready = !!st && !!room?.catalogue && !busy;
  const runAction = useRef<(k: ChecklistAction) => void>(() => {});
  useEffect(() => {
    runAction.current = (k) => {
      if (k === "name") startName();
      else if (k === "palette") goSection("pal");
      else if (k === "channel") goSection("ch");
      else if (k === "pc") {
        goSection("fn");
        fnAct("pc", "desk"); // 판정 J4: PC 기능을 단 책상
      } else if (k === "keepsake") {
        goSection("fn");
        fnAct("keepsake");
      }
    };
  });
  useEffect(() => {
    if (!action || !ready || action.seq === doneAction.current) return;
    doneAction.current = action.seq;
    runAction.current(action.kind);
  }, [action, ready]);

  const look = st?.look ?? "";
  const thumbIds = [
    ...shownModels.map((m) => m.id),
    ...(swapOpen ? swapChoices.map((m) => m.id) : []),
  ];
  const thumb = useThumbs(rootRef, look, st?.mount ?? 0, thumbIds);

  const time = st?.time ?? "auto";
  const timeRow = TIMES.find(([key]) => key === time);
  const timeLabel = timeRow ? (lang === "en" ? timeRow[2] : timeRow[1]) : tx(`${time}시`, `${time}:00`);
  const nextTime = () => cmd({ op: "time", value: TIMES[(TIMES.findIndex(([key]) => key === time) + 1) % TIMES.length][0] });
  const saveState = busy
    ? tx("방을 다시 짓는 중…", "Rebuilding the room…")
    : saving
      ? tx("저장하는 중…", "Saving…")
      : saveNote
        ? saveNote
        : st?.dirty
          ? tx("저장 안 된 변경이 있어요", "Unsaved changes")
          : tx("저장됨", "Saved");

  const hint = st?.moving
    ? st.moving.isNew
      ? tx("눌러서 놓기 · Shift+클릭 계속 놓기 · R 돌리기 · Alt 스냅 끄기 · Esc 취소", "Click to place · Shift+click to keep placing · R rotate · Alt no snap · Esc cancel")
      : tx("놓을 곳에서 떼기 · R 돌리기 · Alt 스냅 끄기 · 가구 목록에 놓으면 넣기", "Release where you want it · R rotate · Alt no snap · drop on the furniture list to store")
    : selItem
      ? selWall
        ? tx("벽을 따라 끌기 · 다른 벽으로 끌면 그 벽에 걸려요 · PageUp/PageDown 높이 · Del 넣기 · Esc 고르기 취소", "Drag along the wall · drag to another wall to hang it there · PageUp/PageDown height · Del store · Esc deselect")
        : tx("끌어서 옮기기 · R 돌리기 · Del 넣기 · Ctrl+D 복제 · Esc 고르기 취소", "Drag to move · R rotate · Del store · Ctrl+D duplicate · Esc deselect")
      : tx("가구를 눌러 고르고 끌어서 옮겨요 · 휠 확대 · 오른쪽 끌기 이동 · T 탑 뷰 · 0 맞추기", "Click furniture to select, drag to move · wheel zoom · right-drag pan · T top view · 0 fit");

  // 말풍선에 보이는 기능: 들고 있는 값(올바르지 않은 것)이 있으면 그것, 아니면 가구에 달린 것
  const liveDraft = draft && bubbleOpen && draft.index === sel && selItem && draft.base === fnKey(selItem.fn) ? draft : null;
  const shownItem: Item | undefined = selItem && (liveDraft ? { ...selItem, fn: liveDraft.fn } : selItem);
  const selKinds = selItem ? slotKindsFor(selItem.type, selItem.model) : [];
  const closeBubble = () => {
    setBubbleFor(null);
    setDraft(null);
  };

  // 팔로워로 보기: 꾸미기 화면을 모두 숨기고 돌아가기 단추 하나만 둔다 (heap-room.css 의 .previewing)
  if (preview) {
    return (
      <div className="ed-preview" role="status">
        <span>{tx("팔로워에게 보이는 모습이에요 · 저장하지 않은 변경도 보여요 · 아무 키나 누르면 돌아가요", "This is what followers see · unsaved changes are shown too · press any key to go back")}</span>
        <button className="btn small" type="button" onClick={() => setPreview(false)}>
          {tx("돌아가기", "Back")}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="ed-top" role="toolbar" aria-label={tx("꾸미기", "Decorate")}>
        {/* 위 막대에는 꾸미기 제목과 방 이름을 두지 않는다. 체크리스트의 「방 이름」 단추를 누를 때만 이름 칸이 열린다 */}
        {nameDraft !== null && (
          <span className="ed-name">
            <input
              autoFocus
              value={nameDraft}
              aria-label={tx("방 이름", "Room name")}
              aria-invalid={!!nameErr}
              onChange={(e) => {
                setNameDraft(e.target.value);
                setNameErr("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitName(nameDraft, true);
                else if (e.key === "Escape") {
                  setNameDraft(null);
                  setNameErr("");
                }
              }}
              onBlur={() => commitName(nameDraft, false)}
            />
            <small className={charCount(nameDraft.trim()) > HEAP_FUNNEL_POLICY.roomNameMaxChars ? "ed-bad" : undefined}>
              {charCount(nameDraft.trim())}/{HEAP_FUNNEL_POLICY.roomNameMaxChars}
            </small>
            {nameErr && (
              <span className="ed-name-err" role="alert">
                {nameErr}
              </span>
            )}
          </span>
        )}
        <button className="btn ghost small" type="button" disabled={!st?.canUndo || busy} onClick={() => cmd({ op: "undo" })} title="Ctrl+Z">
          {tx("되돌리기", "Undo")}
        </button>
        <button className="btn ghost small" type="button" disabled={!st?.canRedo || busy} onClick={() => cmd({ op: "redo" })} title="Ctrl+Shift+Z">
          {tx("다시 하기", "Redo")}
        </button>
        {/* 확대하거나 옮긴 뒤에만 보인다: 좁은 창에서 위 막대가 넘치지 않게 */}
        {st?.view?.fitted === false && (
          <button className="btn ghost small" type="button" disabled={busy} onClick={() => cmd({ op: "fit" })} title={tx("방 전체 보기 (Home 또는 0)", "Fit the whole room (Home or 0)")}>
            {tx("맞추기", "Fit")}
          </button>
        )}
        <button
          ref={menuBtn}
          className="btn ghost small ed-more"
          type="button"
          aria-haspopup="menu"
          aria-expanded={!!menu}
          disabled={busy}
          onClick={() => {
            if (menu) return setMenu(null);
            const b = menuBtn.current?.getBoundingClientRect();
            const r = rootRef.current?.getBoundingClientRect();
            setMenu({ left: b && r ? Math.max(8, Math.min(b.left - r.left, r.width - 228)) : 8 });
          }}
          title={tx("시간, 처음으로, 저장 전으로", "Time, reset, before save")}
          aria-label={tx("더 보기", "More")}
        >
          ⋯
        </button>
        <span className="ed-sp" />
        <span className={st?.dirty && !saveNote ? "ed-save dirty" : "ed-save"} role="status">
          {saveState}
        </span>
        <button className="btn small" type="button" disabled={saving || busy || !st?.dirty} onClick={() => void save()} title="Ctrl+S">
          {tx("저장", "Save")}
        </button>
        <button className="btn ghost small" type="button" disabled={busy} onClick={leave}>
          {tx("나가기", "Exit")}
        </button>
      </div>

      {menu && (
        <div className="ed-menu" role="menu" aria-label={tx("더 보기", "More")} style={{ left: menu.left }}>
          {/* 시간은 누를 때마다 다음 시간으로 간다. 메뉴는 열어 둔다 */}
          <button type="button" role="menuitem" disabled={busy} onClick={nextTime}>
            {tx("시간", "Time")} · {timeLabel}
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!st?.dirty || busy}
            onClick={() => {
              cmd({ op: "reset" });
              setMenu(null);
            }}
            title={tx("마지막으로 저장한 모습으로", "Back to the last saved version")}
          >
            {tx("처음으로", "Reset")}
          </button>
          {beforeSave && (
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                loadBeforeSave();
                setMenu(null);
              }}
              title={tx("이번에 저장하기 바로 전의 모습을 다시 깔아요 · 되돌릴 수 있어요", "Restore the version from just before your last save · can be undone")}
            >
              {tx("저장 전으로", "Before save")}
            </button>
          )}
        </div>
      )}

      {leaving && (
        <div className="ed-leave panel" role="dialog" aria-label={tx("저장하지 않은 변경", "Unsaved changes")}>
          <div className="panel-body">
            <p className="note">{tx("저장하지 않은 변경이 있어요. 저장하지 않으면 팔로워에게는 지난번 모습이 보여요.", "You have unsaved changes. If you don’t save, followers will see the previous version.")}</p>
            <div className="row">
              <button className="btn small" type="button" disabled={saving} onClick={() => void saveAndLeave()}>
                {tx("저장하고 나가기", "Save and exit")}
              </button>
              <button className="btn ghost small" type="button" onClick={discardAndLeave}>
                {tx("버리고 나가기", "Discard and exit")}
              </button>
              <button className="btn ghost small" type="button" onClick={() => setLeaving(false)}>
                {tx("계속 꾸미기", "Keep decorating")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 기능 표: 기능이 달린 가구에는 채운 표, 달 수 있는 빈 가구에는 (FEATURES 섹션 위에 있거나 고른 가구일 때) 점선 +. 자리는 엔진이 정한다. */}
      {!st?.moving && !busy && (
        <div className="ed-badges">
          {items.map((it, i) => {
            if (!canCarryFn(it)) return null;
            const set = !!it.fn;
            if (!set && !fnHint && sel !== i) return null;
            return (
              <button
                key={i}
                type="button"
                className={set ? "ed-badge set" : "ed-badge"}
                data-badge={i}
                style={{ visibility: "hidden" }}
                title={set ? `${itemLabel(it, models, lang)} · ${fnName(it.fn!.kind, lang)}` : tx(`${itemLabel(it, models, lang)}에 기능 달기`, `Add a function to the ${itemLabel(it, models, lang)}`)}
                onClick={() => openBubble(i, it)}
              >
                {set ? FN_GLYPH[it.fn!.kind] : "+"}
              </button>
            );
          })}
        </div>
      )}

      {selItem && !st?.moving && !busy && (
        <div id="ed-bar" className="ed-bar" role="toolbar" aria-label={tx(`${itemLabel(selItem, models, lang)} 고치기`, `Edit ${itemLabel(selItem, models, lang)}`)}>
          <span className="lbl">{itemLabel(selItem, models, lang)}</span>
          {selItem.type !== "frame" && !selWall && (
            <button type="button" onClick={() => cmd({ op: "rotate", dir: 1 })} title="R">
              {tx("회전", "Rotate")}
            </button>
          )}
          {selWall && (
            <>
              <button type="button" onClick={() => cmd({ op: "lift", dir: 1 })} title={tx("높이 올리기 (PageUp)", "Raise (PageUp)")} aria-label={tx("높이 올리기", "Raise")}>
                ▲
              </button>
              <button type="button" onClick={() => cmd({ op: "lift", dir: -1 })} title={tx("높이 내리기 (PageDown)", "Lower (PageDown)")} aria-label={tx("높이 내리기", "Lower")}>
                ▼
              </button>
            </>
          )}
          <button type="button" onClick={() => cmd({ op: "copy" })} title="Ctrl+D">
            {tx("복제", "Duplicate")}
          </button>
          {isLamp(selItem, models) && (
            <button type="button" aria-pressed={selItem.lit !== false} onClick={() => cmd({ op: "lit" })} title={tx("꺼 둔 조명은 밤에도 꺼져 있어요", "Lights you turn off stay off at night")}>
              {selItem.lit === false ? tx("불 켜기", "Light on") : tx("불 끄기", "Light off")}
            </button>
          )}
          {selItem.type === "glow" && (
            <>
              <button type="button" onClick={() => cmd({ op: "level", dir: -1 })} aria-label={tx("빛 약하게", "Dimmer")} title={tx("빛 약하게", "Dimmer")}>
                −
              </button>
              <span className="lbl" aria-live="polite">
                {tx("빛", "Light")} {selItem.level ?? 3}/5
              </span>
              <button type="button" onClick={() => cmd({ op: "level", dir: 1 })} aria-label={tx("빛 세게", "Brighter")} title={tx("빛 세게", "Brighter")}>
                +
              </button>
            </>
          )}
          {selItem.type === "rug" && (
            <>
              {(["w", "d"] as const).map((axis) => {
                const name = axis === "w" ? tx("가로", "Width") : tx("세로", "Depth");
                const size = (selItem.rug || undefined)?.[axis] ?? RUG_DEFAULT[axis];
                return (
                  <span key={axis} style={{ display: "contents" }}>
                    <button type="button" onClick={() => cmd({ op: "rugsize", axis, dir: -1 })} aria-label={tx(`${name} 줄이기`, `Smaller ${name.toLowerCase()}`)} title={tx(`${name} 줄이기`, `Smaller ${name.toLowerCase()}`)}>
                      −
                    </button>
                    <span className="lbl" aria-live="polite">
                      {name} {size.toFixed(2)}
                    </span>
                    <button type="button" onClick={() => cmd({ op: "rugsize", axis, dir: 1 })} aria-label={tx(`${name} 늘리기`, `Larger ${name.toLowerCase()}`)} title={tx(`${name} 늘리기`, `Larger ${name.toLowerCase()}`)}>
                      +
                    </button>
                  </span>
                );
              })}
            </>
          )}
          {selKinds.length > 0 && (
            <button type="button" className="fn" aria-pressed={bubbleOpen} onClick={() => (bubbleOpen ? closeBubble() : setBubbleFor(sel))}>
              {tx("기능", "Function")}
            </button>
          )}
          {selParts.length > 0 && (
            <button
              type="button"
              aria-expanded={paintOpen}
              title={tx("이 가구만 다른 색으로", "Recolour just this piece")}
              onClick={() => {
                // 열 때 지금 보이는 색을 다시 받는다 (방금 놓은 가구는 고를 때 모델이 아직 읽히지 않았을 수 있다)
                if (!paintOpen && sel != null) cmd({ op: "select", index: sel });
                setPaintOpen(!paintOpen);
                setSwapOpen(false);
              }}
            >
              {tx("색", "Colour")}
            </button>
          )}
          {swapChoices.length > 0 && (
            <button
              type="button"
              aria-expanded={swapOpen}
              onClick={() => {
                setSwapOpen(!swapOpen);
                setPaintOpen(false);
              }}
            >
              {tx("모양 바꾸기", "Change shape")}
            </button>
          )}
          <button type="button" onClick={() => cmd({ op: "remove" })} title="Del">
            {tx("넣기", "Store")}
          </button>
          {paintOpen && sel != null && selParts.length > 0 && (
            <PieceColour
              index={sel}
              parts={selParts}
              colors={selItem.colors}
              shown={st?.partColours ?? null}
              palette={st?.palette ?? null}
              brand={st?.brand ?? null}
              cmd={cmd}
            />
          )}
          {swapOpen && sel != null && (
            <div className="ed-swap" role="list" aria-label={tx("같은 기능을 달 수 있는 모양", "Shapes that can hold the same function")}>
              {swapChoices.map((m) => (
                <Tile
                  key={m.id}
                  m={m}
                  pic={thumb(m.id)}
                  pressed={false}
                  disabled={busy}
                  onPick={() => {
                    const hand = m.id.startsWith(HAND_PREFIX) ? m.id.slice(HAND_PREFIX.length) : null;
                    cmd({ op: "swap", index: sel, to: hand ? { type: hand } : { type: "model", model: m.id } });
                    setSwapOpen(false);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
      <CheckoutModal
        open={paying !== null}
        onClose={() => setPaying(null)}
        order={paying ? { item: paying.label, quantity: 1, price: ASSET_PRICE } : undefined}
      />
      <div id="ed-why" className="ed-why" hidden />
      {/* 안내와 알림은 한 줄기로 쌓는다: 알림이 길어 줄이 바뀌어도 안내 위에 겹치지 않는다 */}
      <div className="ed-float">
      {!bubbleOpen && !paintShown && <p className="ed-hint">{hint}</p>}
      {shownNotice && (
        <div className="ed-toast" role="status">
          <span>{localize(shownNotice.text)}</span>
          {shownNotice.undo && (
            <button
              type="button"
              onClick={() => {
                cmd({ op: "undo" });
                if (shownNotice === engineNotice) setGoneSeq(shownNotice.seq);
                else setGoneNote(shownNotice.seq);
              }}
            >
              {tx("되돌리기", "Undo")}
            </button>
          )}
        </div>
      )}
      </div>

      {bubbleOpen && shownItem && selItem && sel != null && (
        <div
          id="ed-bubble"
          className="ed-bubble"
          data-index={sel}
          role="dialog"
          aria-label={tx(`${itemLabel(selItem, models, lang)} 기능`, `${itemLabel(selItem, models, lang)} function`)}
          onKeyDown={(e) => {
            if (e.key === "Escape") closeBubble();
          }}
        >
          <div className="ed-bubble-head">
            {selKinds.length > 1 && shownItem.fn && (
              <span className="ed-kinds">
                {selKinds.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="ed-chip"
                    aria-pressed={shownItem.fn?.kind === k}
                    onClick={() => shownItem.fn?.kind !== k && applyFn(sel, selItem, newFn(k, prefill))}
                  >
                    {FN_GLYPH[k]} {fnName(k, lang)}
                  </button>
                ))}
              </span>
            )}
            <button type="button" className="ed-x" onClick={closeBubble} title={tx("닫기 (Esc)", "Close (Esc)")} aria-label={tx("닫기", "Close")}>
              ×
            </button>
          </div>
          <FnForm
            key={sel}
            item={shownItem}
            models={models}
            prefill={prefill}
            onChange={(fn) => applyFn(sel, selItem, fn)}
            reveal={{ roomUuid, revealAt: noteRevealAt, onSaved: onRevealSaved }}
          />
          {liveDraft ? (
            <p className="note ed-bad">
              {tx("아직 붙지 않았어요", "Not attached yet")} · {localize(liveDraft.error)} {tx("올바르게 적으면 바로 붙어요.", "It attaches as soon as it’s valid.")}
            </p>
          ) : (
            selItem.fn && <p className="note ed-ok">{tx("붙어 있어요. 저장하면 팔로워에게 보여요.", "Attached. Followers see it once you save.")}</p>
          )}
        </div>
      )}

      {busy && <p className="ed-busy" role="status">{tx("방을 다시 짓는 중…", "Rebuilding the room…")}</p>}

      {/* 왼쪽 판: DECORATE. 보기(3D, 위에서), 찾기, 큰 분류 → 작은 분류 → 가구. 스크롤은 되지만 막대는 보이지 않는다 */}
      <aside className={`ed-side ed-panel${lang === "ko" ? " ed-ko" : ""}`} aria-label={tx("꾸미기", "Decorate")}>
        <h2 className="ed-ptitle">{tx("꾸미기", "Decorate")}</h2>
        <section className="ed-sec">
          <h3 className="ed-h">{tx("시점", "View")}</h3>
          <div className="ed-row2">
            <button type="button" className="ed-btn" aria-pressed={!plan} disabled={busy} onClick={() => plan && cmd({ op: "plan" })} title={tx("3D 뷰 (T)", "3D view (T)")}>
              {tx("3D 뷰", "3D view")}
            </button>
            <button type="button" className="ed-btn" aria-pressed={plan} disabled={busy} onClick={() => !plan && cmd({ op: "plan" })} title={tx("탑 뷰 (T)", "Top view (T)")}>
              {tx("탑 뷰", "Top view")}
            </button>
            {/* 팔로워로 보기: 3D 보기 밑. 누르면 꾸미기 화면을 숨기고 팔로워에게 보이는 방을 보인다 */}
            <button type="button" className="ed-btn" disabled={busy} onClick={() => setPreview(true)} title={tx("팔로워에게 보이는 모습 (V)", "What followers see (V)")}>
              {tx("팔로워 뷰", "View as follower")}
            </button>
          </div>
        </section>
        <section className="ed-sec">
          <h3 className="ed-h">{tx("검색", "Search")}</h3>
          <input
            className="ed-input ed-search"
            type="search"
            value={query}
            placeholder={tx("가구 찾기 (예: 의자, lamp)", "Search items (e.g. chair, 의자)")}
            aria-label={tx("가구 찾기", "Search items")}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
          />
        </section>
        {!room ? (
          <p className="note">{tx("불러오는 중…", "Loading…")}</p>
        ) : !room.catalogue ? (
          <p className="note">{tx("가구 목록을 불러오지 못했어요.", "Couldn’t load the furniture list.")}</p>
        ) : (
          <>
            {!q && (
              <section className="ed-sec">
                <h3 className="ed-h">{tx("분류", "Main category")}</h3>
                <div className="ed-grid ed-cats">
                  {(!cat || cat === "recent") && (
                    <button type="button" className="ed-cat" aria-pressed={cat === "recent"} onClick={() => pickCat("recent")}>
                      <CatIcon k="recent" />
                      <span>{tx("최근", "Recent")}</span>
                    </button>
                  )}
                  {cats
                    .filter((c) => !cat || c.key === cat)
                    .map((c) => (
                      <button key={c.key} type="button" className="ed-cat" aria-pressed={cat === c.key} onClick={() => pickCat(c.key)}>
                        <CatIcon k={c.key} />
                        <span>{catName(c, lang)}</span>
                      </button>
                    ))}
                </div>
              </section>
            )}
            {!q && catObj && catObj.subs.length > 1 && (
              <section className="ed-sec">
                <h3 className="ed-h">{tx("항목", "Subcategory")}</h3>
                <div className="ed-grid ed-cats">
                  {catObj.subs
                    .filter((s) => !sub || s.key === sub)
                    .map((s) => (
                      <button key={s.key} type="button" className="ed-cat" aria-pressed={sub === s.key} onClick={() => pickSub(s.key)}>
                        <CatIcon k={s.key} />
                        <span>{catName(s, lang)}</span>
                      </button>
                    ))}
                </div>
              </section>
            )}
            {showDetails && (
              <section className="ed-sec">
                <h3 className="ed-h">{tx("상세", "Details")}</h3>
                {shownModels.length === 0 ? (
                  <p className="note">{q ? tx("맞는 가구가 없어요.", "No matching furniture.") : tx("최근에 꺼낸 가구가 아직 없어요.", "No recently used furniture yet.")}</p>
                ) : (
                  <div className="ed-grid ed-items">
                    {shownModels.map((m) => (
                      <Tile
                        key={m.id}
                        m={m}
                        pic={HAND_PIC[m.id] ?? thumb(m.id)}
                        pressed={armedId === m.id}
                        disabled={busy || (HEAP_IDS.has(m.id) && heapTaken)}
                        onPick={() => (paidIds.has(m.id) ? setPaying(m) : arm(m))}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
        <a className="ed-credit" href="https://kenney.nl" target="_blank" rel="noopener noreferrer">
          {tx("가구", "Furniture")}: Kenney (CC0)
        </a>
      </aside>

      {/* 오른쪽 판: CREATOR TOOLS. 기능, 색, 템플릿, 채널, 통계. 위에서 보기 동안은 숨겨 방을 넓게 보인다 */}
      <aside className="ed-tools ed-panel" aria-label={tx("크리에이터 도구", "Creator tools")} hidden={plan}>
        <h2 className="ed-ptitle">{tx("크리에이터 도구", "Creator tools")}</h2>
        <section
          className="ed-sec"
          ref={(el) => {
            sections.current.fn = el;
          }}
          onPointerEnter={() => setFnHint(true)}
          onPointerLeave={() => setFnHint(false)}
        >
          <h3 className="ed-h">{tx("기능", "Features")}</h3>
          <div className="ed-grid ed-cards">
            {FN_ORDER.map((k) => {
              const have = items.flatMap((it, i) => (it.fn?.kind === k ? [i] : []));
              const can = items.findIndex((it) => !it.fn && slotKindsFor(it.type, it.model).includes(k));
              const skins = allModels.filter((m) => kindsOfId(m.id).includes(k)).map((m) => m.label);
              if (k === "keepsake") skins.push(tx("앨범 책장", "Album shelf"));
              const dflt = byId.get(FN_DEFAULT[k]);
              const status = have.length
                ? tx(`${have.map((i) => itemLabel(items[i], models, lang)).join(", ")}에 붙어 있어요`, `On the ${have.map((i) => itemLabel(items[i], models, lang)).join(", ")}`)
                : can >= 0
                  ? tx(`${itemLabel(items[can], models, lang)}에 붙일 수 있어요`, `Can go on the ${itemLabel(items[can], models, lang)}`)
                  : tx("붙일 가구가 아직 없어요", "No furniture to put it on yet");
              return (
                <div key={k} className={have.length ? "ed-card set" : "ed-card"}>
                  <b className="ed-card-t">{fnName(k, lang)}</b>
                  <p className="ed-card-p">{status}</p>
                  <p className="ed-card-p" title={skins.join(", ")}>
                    {tx("가구", "Furniture")}: {skins.join(", ")}
                  </p>
                  <button type="button" className="ed-btn" disabled={busy || (!have.length && can < 0 && !dflt)} onClick={() => fnAct(k)}>
                    {have.length ? tx("고르기", "Select") : can >= 0 ? tx("붙이기", "Attach") : tx(`${dflt?.label ?? "가구"} 놓기`, `Place ${dflt?.label ?? "furniture"}`)}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
        <section
          className="ed-sec"
          ref={(el) => {
            sections.current.pal = el;
          }}
        >
          <h3 className="ed-h">{tx("색", "Colors")}</h3>
          <ColourPane palette={st?.palette ?? null} brand={st?.brand ?? null} backdrop={st?.backdrop ?? null} busy={busy} cmd={cmd} />
        </section>
        <section
          className="ed-sec"
          ref={(el) => {
            sections.current.tpl = el;
          }}
        >
          <h3 className="ed-h">{tx("템플릿", "Templates")}</h3>
          <div className="ed-grid ed-cards">
            {HEAP_TEMPLATES.map((t) => (
              <div key={t.id} className="ed-card ed-tplcard">
                {/* 템플릿 그림은 public/heap/templates 의 정적 파일이다 (만들기 화면과 같은 그림) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.image} alt="" draggable={false} />
                <b className="ed-card-t">{lang === "en" ? t.labelEn : t.label}</b>
                <p className="ed-card-p">{lang === "en" ? t.blurbEn : t.blurb}</p>
                <button type="button" className="ed-btn" disabled={busy || !room} onClick={() => applyTemplate(t)}>
                  {tx("적용", "Enter")}
                </button>
              </div>
            ))}
          </div>
          <p className="note ed-secnote">
            {tx(
              "템플릿을 고르면 가구, 색, 방 크기가 그 템플릿으로 바뀌어요. 붙여 둔 링크와 기념품은 맞는 가구로 옮겨요. 되돌리기로 바로 돌아올 수 있어요.",
              "Choosing a template replaces the furniture, colours and room size. Links and keepsakes move to matching furniture. Undo brings everything back.",
            )}
          </p>
        </section>
        <section
          className="ed-sec"
          ref={(el) => {
            sections.current.ch = el;
          }}
        >
          <h3 className="ed-h">{tx("채널", "Channels")}</h3>
          <ChannelTab owner={owner} />
        </section>
        <section
          className="ed-sec"
          ref={(el) => {
            sections.current.st = el;
          }}
        >
          <h3 className="ed-h">{tx("통계", "Stats")}</h3>
          <StatsTab roomUuid={roomUuid} />
        </section>
      </aside>
    </>
  );
}

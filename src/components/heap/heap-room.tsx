"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { withNext } from "@/lib/next-path";
import {
  addGuestbookAction,
  addNoteAction,
  deleteNoteAction,
  markNoteReadAction,
  recordVisitAction,
  refetchNotesAction,
  notesTodayAction,
  replyNoteAction,
  saveRoomShotAction,
  setNoteHiddenAction,
} from "@/lib/heap/actions";
import { itemHalfExtents, itemPlacementError } from "@/lib/heap/layout";
import { surfaces } from "@/lib/heap/surfaces";
import { HEAP_POLICY } from "@/lib/heap/policy";
import { parsePieceUrl } from "@/lib/heap/platform";
import { isEmailAddress, isSafeLink, isWebLink, parseMusicUrl } from "@/lib/heap/slots";
import { SHELL_KEYS } from "@/lib/heap/template-move";
import { useFxLevel, usePrefs, useLanguage, type FxLevel, type Language } from "@/lib/settings/prefs";
import type { HeapChannelPlatform } from "@/lib/heap/platform";
import type { ReelClass } from "@/lib/heap/caps";
import type { FeaturedShort } from "@/lib/heap/featured-short";
import { toEngineNote } from "./engine/tree-ids";
import { blockHeapAuthorAction, hidePersonAction, reportHeapPostAction } from "@/lib/heap/moderation-actions";
import type { HeapSurface } from "@/lib/moderation/repo";
import { MODERATION_TEXT } from "@/lib/moderation/policy";
import { ANIM_TEST, DEBUG_ON, HYPE_TEST, SHADOW_TEST, saveDebugFlags } from "./engine/debug-flags";
import { FX, FX_GROUPS, resetFx, saveFx } from "./engine/fx-flags";
import { authClient } from "@/lib/auth-client";

// 디버그 값은 페이지가 뜰 때 정해지고 바뀌지 않는다
const noSubscribe = () => () => {};
// 방 안의 로그인 팝업으로 로그인한 뒤 다시 열 화면 (heap:signin 의 detail 에서 heap:go 의 detail 로). 쪽지는 writeOnLoad 로 연다.
const GO_AFTER_SIGNIN: Record<string, string> = { chat: "phone", guestbook: "guestbook" };
import { RoomEditor } from "./room-editor";
import { AlbumBook, type Album } from "./album-book";
import { SetupChecklist, setupFlags, type ChecklistAction } from "./setup-checklist";
import { ShareButton } from "./share-button";
import { createPresenceClient, createPresenceHub, type PresenceClient, type PresenceHub } from "./presence-client";
import { pretendard } from "@/app/fonts/onboarding";
import "./heap-room.css";
import "../settings/clipboard.css";
import "./paper-sheet.css";
import { CreditsSheet } from "@/components/snow-globe/credits-sheet";
import { CheckoutModal } from "@/components/payment/checkout-modal";
import { OFFERS, offerCta, offerOrder, type OfferKey } from "@/components/payment/offers";
import { PAYMENT_POLICY, extendedMax } from "@/lib/payment/policy";
import { CHAT_DOCK_OPEN } from "@/components/bubble/dock-parts";

// 크리에이터 정보(creator.json)는 public/heap/rooms/ 아래의 정적 파일이다. 나머지 방 데이터는 서버가 DB에서 읽어 data로 넘긴다.
const DATA_BASE = "/heap/rooms/";
// 엔진이 캔버스에 글자를 그릴 때 이 두 글꼴 이름을 그대로 쓴다.
// 영상 카드의 앞뒷면은 제목 글꼴(카페24 PRO Slim)과 Pretendard 를 쓴다. 루트에 붙인 CSS 변수에서 엔진이 이름을 읽는다 (card-art.js).
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600&family=Nanum+Pen+Script&display=swap";

const CARD_FONTS = `${pretendard.variable}`;

// 쪽지 하나의 전송 모양. notes-repo.ts의 HeapNote에서 Date만 ISO 문자열로 바꾼 것이다 (실시간 읽기의 notes와 같다). 엔진의 tree-ids.js가 엔진 모양으로 바꾼다.
export type HeapNoteWire = {
  id: string;
  name: string | null;
  mine: boolean;
  sealed: boolean;
  hidden: boolean;
  body?: string;
  tint: string;
  font: string;
  y: number | null;
  angle: number | null;
  createdAt: string;
  reply?: { body: string; font: string; fontSize: number | null; createdAt: string };
  unread?: boolean;
};

// page.tsx가 DB 스냅샷을 엔진이 쓰는 모양으로 바꿔 넘긴다. 날짜는 한국 시간 "YYYY.MM.DD" 문자열.
export type HeapRoomData = {
  // 0013: 이 방의 글을 신고하고 쓰기를 막을 수 있는가 (방 주인이나 관리자). 서버가 다시 확인한다.
  canModerate?: boolean;
  // 방 이동 창의 폴라로이드: 이 방의 가장 최근 쇼츠 (featured-short.ts, 한 달에 한 번 다시 고른다). 없으면 null
  featuredShort?: FeaturedShort | null;
  // heap_rooms.id (uuid). 서버 액션과 실시간 읽기 주소가 이 값을 쓴다. 주소의 slug와 다르다.
  roomUuid: string;
  // 방 이름(heap_rooms.name). 화면 제목과 카드 뒷면에 쓴다.
  name: string;
  // 휴대폰이 여는 버블 주소: 방 주인의 열린 대화방(/bubble/<id>) 또는 목록(/bubble)
  bubbleHref: string;
  // 이 스냅샷을 읽은 DB 시각(ISO). 실시간 읽기의 첫 기준점이다.
  serverTime: string;
  // changed: 로그인한 사람이 마지막으로 다녀간 뒤 바뀐 방이면 true (문에 붙은 방 목록에 점이 찍힌다). 로그인하지 않았으면 모두 false.
  rooms: { id: string; name: string; blurb: string; changed: boolean; shot: string }[];
  layout: Record<string, unknown>;
  // platform: heap_reels.platform (유튜브는 썸네일 카드, 썸네일이 없는 플랫폼은 제목 카드) · url: 정규 원본 주소
  reels: {
    id: string;
    platform: string;
    url: string;
    title: string;
    channel: string | null;
    handle: string | null;
    wide: boolean;
    views: string;
    // 조회수 그대로 (모르면 null). 시안 SVG 를 쓰는 방의 카드가 "2,000,000" 처럼 적는다 (engine/card-art.js).
    viewCount: number | null;
    published: string | null;
  }[];
  pieces: { id: string; by: string; date: string; caption: string }[];
  guestbook: { id: string; name: string; createdAt: string }[];
  visits: { today: number; total: number };
  creatorVisit: string | null;
  // 쪽지 트리: 보는 사람에게 보이는 쪽지 전부, 봉인이 풀리는 시각(ISO, 없으면 null), 방 주인에게만 0이 아닌 안 읽은 쪽지 수
  notes: HeapNoteWire[];
  noteRevealAt: string | null;
  unreadNotes: number;
  // 보는 사람이 오늘 이 방에 쓴 쪽지 수. 하루 제한(notesPerDay)을 다 쓴 방문자가 또 쓰려 하면 결제 팝업을 띄운다
  notesToday: number;
  // 보는 사람의 EXTEND LIMIT 남은 횟수. 0 보다 크면 방명록 이름과 쪽지를 기본 한도보다 길게 쓸 수 있다 (한 번에 하나씩 준다)
  extendCredits: number;
};

// 방 주인에게만 넘기는 값 (page.tsx). 체크리스트와 꾸미기의 채널 탭이 읽는다. 주소(url)는 https 만, 아니면 null.
export type HeapOwnerData = {
  // 방 이름을 지었는지 견주는 닉네임
  nickname: string;
  channels: { id: string; platform: HeapChannelPlatform; title: string; url: string | null }[];
  // 이 방의 영상 전부 (힙에서 뺀 것 포함, 최근 순). id 는 heap_reels.id (빼기·되돌리기 액션이 받는 값)
  reels: {
    id: string;
    platform: HeapChannelPlatform;
    title: string;
    url: string | null;
    kind: ReelClass;
    channelId: string | null;
    published: string | null;
    excluded: boolean;
  }[];
};

// 꾸미기가 방의 틀을 바꿀 때 엔진이 보내는 편집 상태 (engine/edit.js 의 remount). 다음 마운트에 opts.resume 으로 그대로 넘긴다.
// shell: 방 크기와 문의 자리 (템플릿을 깔면 바뀐다. 방 v2 에서 나머지 소품은 items 다) · name: 꾸미는 중인 방 이름 · savedName: 저장된 방 이름
type EditResume = {
  edit: boolean;
  items: unknown[];
  time: string | number;
  palette: Record<string, unknown> | null;
  // 방 뒤의 배경(null = 시간 따라)과 주인이 넣은 브랜드 색(null = 없음). 팔레트처럼 레이아웃에 얹는다
  backdrop?: Record<string, unknown> | null;
  brand?: string[] | null;
  shell?: Record<string, unknown>;
  name?: string;
  savedName?: string;
  original: unknown;
  baseLayout: Record<string, unknown>;
  [key: string]: unknown;
};

// 저장된 모습 하나: 레이아웃 전체와 방 이름. 저장 전으로(판정 J10)가 이 방문 동안 한 벌을 기억한다.
export type SavedRoom = { layout: Record<string, unknown>; name: string };

// 미니룸 화면. 마크업은 room.html의 HUD/오버레이 그대로이고, 엔진(engine/)이 id로 찾아 채운다.
// three는 브라우저에서만 돌아야 하므로 엔진은 effect 안에서 dynamic import로 불러온다.
// canEdit: 꾸미기 버튼을 보여 줄지. 방을 걸어 다니는 동안(엔진의 room 모드)에만 버튼이 나온다.
export function HeapRoom({
  roomId,
  data,
  viewerName,
  signedIn,
  canEdit = false,
  owner = null,
  signInHere = false,
  presence = false,
  chatDock = false,
}: {
  roomId: string;
  data: HeapRoomData;
  viewerName: string | null;
  signedIn: boolean;
  canEdit?: boolean;
  // 방 주인에게만: 체크리스트가 읽는 닉네임, 채널 탭이 읽는 채널과 영상
  owner?: HeapOwnerData | null;
  // 온보딩: 로그인 전에 휴대폰의 대화를 누르면 로그인 화면으로 가지 않고 방에 heap:signin 을 보낸다 (둘러보기가 로그인 팝업을 띄운다)
  signInHere?: boolean;
  // 방 함께 있기를 켤지. /room 페이지만 true 를 넘긴다 (온보딩 방은 끈다)
  presence?: boolean;
  // 오른쪽 아래 채팅 창(bubble/chat-dock.tsx)이 있는 화면: 휴대폰을 누르면 휴대폰 화면 없이 채팅 창을 바로 편다.
  chatDock?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const lang = useLanguage();
  const t = (ko: string, en: string) => (lang === "en" ? en : ko);
  // 엔진이 알려 주는 값: 방이 화면에 떴는지(heap:ready), 지금 모드(heap:mode).
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("room");
  // 스노우 글로브를 누르면 뜨는 출처 표기 창 (heap:credits). 모드가 바뀌면 닫는다
  const [credits, setCredits] = useState(false);
  const closeCredits = useCallback(() => setCredits(false), []);
  // 책장에서 고른 앨범 (heap:album). 있으면 앨범 수첩을 띄운다
  const [album, setAlbum] = useState<Album | null>(null);
  const closeAlbum = useCallback(() => setAlbum(null), []);
  // 결제 팝업을 띄운 상품 (payment/offers.ts). 아직 결제는 붙이지 않아 팝업만 뜬다.
  // extraNotes 는 엔진이 연다 (쪽지 하루 한도, engine/tree-write.js 의 opts.openPayment). 나머지는 쪽지 쓰기 판과 방명록의 단추가 연다
  const [offer, setOffer] = useState<OfferKey | null>(null);
  const closeOffer = useCallback(() => setOffer(null), []);
  // 방명록 이름 한도: EXTEND LIMIT 횟수가 남았으면 두 배 (서버가 다시 검사하고 횟수를 쓴다)
  const gbNameMax = data.extendCredits > 0 ? extendedMax(HEAP_POLICY.guestbookNameMaxChars) : HEAP_POLICY.guestbookNameMaxChars;
  const [editing, setEditing] = useState(false);
  // 임시 디버그 사이드바 (engine/debug-flags.js). ?debug=1 일 때만. 서버 렌더와 맞추려고 마운트 뒤에 켠다.
  const debugOn = useSyncExternalStore(noSubscribe, () => DEBUG_ON, () => false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [animTest, setAnimTest] = useState({ ...ANIM_TEST });
  const toggleAnim = (key: "fold" | "bauble") => {
    ANIM_TEST[key] = !ANIM_TEST[key];
    saveDebugFlags();
    setAnimTest({ ...ANIM_TEST });
  };
  // [임시] HYPE 시험: 모든 쪽지를 HYPE 받은 쪽지처럼 (engine/tree.js 가 프레임마다 읽는다)
  const [hypeTest, setHypeTest] = useState(HYPE_TEST.on);
  const toggleHype = () => {
    HYPE_TEST.on = !HYPE_TEST.on;
    saveDebugFlags();
    setHypeTest(HYPE_TEST.on);
  };
  // 그림자 보기: room 방 안만(기본), all 방 밖까지, none 모두 감추기 (engine/shell.js 의 applyShadowMode)
  const [shadowMode, setShadowMode] = useState(SHADOW_TEST.mode);
  const pickShadow = (mode: string) => {
    SHADOW_TEST.mode = mode;
    saveDebugFlags();
    setShadowMode(mode);
    rootRef.current?.dispatchEvent(new CustomEvent("heap:shadow"));
  };
  const debugSignOut = async () => {
    await authClient.signOut();
    window.location.reload();
  };
  // 팔로워로 보기 (판정 J7): 꾸미기 화면을 모두 숨기고 방을 팔로워의 구도로 보여 준다. 꾸미기 안에서만 켠다.
  const [preview, setPreview] = useState(false);
  const closeEditor = useCallback(() => {
    setEditing(false);
    setPreview(false);
  }, []);
  // 이 방문 동안의 저장: 마지막으로 저장한 모습, 그 저장 바로 전의 모습(저장 전으로), 이번에 저장했는지 (체크리스트)
  const [saved, setSaved] = useState<SavedRoom>({ layout: data.layout, name: data.name });
  const [beforeSave, setBeforeSave] = useState<SavedRoom | null>(null);
  const [savedThisVisit, setSavedThisVisit] = useState(false);
  // 쪽지 공개 시각. 꾸미기의 공개일 칸이 바꾸면 여기와 엔진(heap:reveal)이 함께 바뀐다.
  const [noteRevealAt, setNoteRevealAt] = useState<string | null>(data.noteRevealAt);
  const onRevealSaved = useCallback((iso: string | null) => {
    setNoteRevealAt(iso);
    rootRef.current?.dispatchEvent(new CustomEvent("heap:reveal", { detail: iso }));
  }, []);
  // 방 사진을 다시 찍어야 하는 방(uuid). 꾸미기를 저장하면 그 방이 되고, 찍어 올리면 null 로 돌아간다
  const [shotRoom, setShotRoom] = useState<string | null>(null);
  const onSaved = useCallback((prev: SavedRoom, next: SavedRoom) => {
    setBeforeSave(prev);
    setSaved(next);
    setSavedThisVisit(true);
    setShotRoom(data.roomUuid);
  }, [data.roomUuid]);
  // 체크리스트의 단추가 꾸미기에 시키는 일. 꾸미기가 닫혀 있으면 열고 나서 한다. seq 로 같은 일을 두 번 눌러도 새 일이 된다.
  const [action, setAction] = useState<{ kind: ChecklistAction; seq: number } | null>(null);
  const runAction = (kind: ChecklistAction) => {
    setAction({ kind, seq: (action?.seq ?? 0) + 1 });
    setEditing(true);
    setPreview(false);
  };
  // 꾸미는 동안의 체크리스트 상태 (저장 전의 기능과 이름). 꾸미기가 닫히면 저장된 것을 읽는다.
  const [live, setLive] = useState<{ pc: boolean; keepsake: boolean; name: string } | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !editing || !owner) return;
    const onState = (e: Event) => {
      const d = (e as CustomEvent<{ items: unknown; name?: string }>).detail;
      const f = setupFlags(d.items);
      const name = typeof d.name === "string" ? d.name : "";
      setLive((prev) => (prev && prev.pc === f.pc && prev.keepsake === f.keepsake && prev.name === name ? prev : { ...f, name }));
    };
    root.addEventListener("heap:editstate", onState);
    return () => {
      root.removeEventListener("heap:editstate", onState);
      setLive(null);
    };
  }, [editing, owner]);
  // 팔레트를 바꾸며 다시 마운트할 때의 편집 상태. 이 방에만 쓴다 (방을 옮기면 버려진다).
  const [resume, setResume] = useState<EditResume | null>(null);
  // 엔진은 가장 최근의 data 로 뜬다. 같은 방의 새 스냅샷(router.refresh: 채널 탭)은 엔진을 다시 띄우지 않는다:
  // 새 영상 목록만 heap:reels 로 보내고(engine/live.js), 다음에 다시 마운트하면(팔레트) 이 값으로 뜬다.
  const latest = useRef(data);
  const engineData = useRef(data);
  // 로그인하고 돌아온 주소의 ?write=1: 쪽지 쓰기를 바로 연다 (L6). 처음 한 번만 읽고 주소에서 지운다.
  // StrictMode의 첫 effect가 지운 뒤에도 두 번째 effect가 알 수 있게 ref에 둔다. 엔진이 열고 나면 false가 된다 (다시 마운트해도 열리지 않는다).
  const writeOnLoad = useRef<boolean | null>(null);
  // 방 안의 로그인 팝업으로 로그인했다 (둘러보기가 보내는 heap:signedin, room-tour.tsx). 값은 로그인을 부른 일(heap:signin 의 detail).
  // 로그인하면 엔진이 다시 뜨는데, 그때 그 일을 하던 화면을 다시 연다. 쪽지는 쓰기 판, 대화는 휴대폰, 방명록은 방명록 창.
  const afterSignIn = useRef<string | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onSignedIn = (e: Event) => {
      afterSignIn.current = (e as CustomEvent<string>).detail;
    };
    root.addEventListener("heap:signedin", onSignedIn);
    return () => root.removeEventListener("heap:signedin", onSignedIn);
  }, []);
  useEffect(() => {
    latest.current = data;
    if (engineData.current === data) return;
    engineData.current = data;
    rootRef.current?.dispatchEvent(new CustomEvent("heap:reels", { detail: data.reels }));
  }, [data]);
  // 방 사진 (방 이동 창의 방 카드 그림, engine/loop.js 의 heap:shot): 꾸미기를 저장한 뒤 꾸미기를 닫고 방 모드로 돌아오면
  // 잠시 기다렸다가(가구와 썸네일이 자리 잡게) 저녁 빛으로 한 장 찍어 서버에 올린다. 방 모드가 아니어서 못 찍었으면 다음에 방 모드로 돌아올 때 다시 한다.
  useEffect(() => {
    if (!ready || editing || mode !== "room" || shotRoom === null || shotRoom !== data.roomUuid) return;
    const roomUuid = shotRoom;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      let canvas: HTMLCanvasElement | null = null;
      rootRef.current?.dispatchEvent(
        new CustomEvent("heap:shot", {
          detail: { time: HEAP_POLICY.roomShotTime, width: HEAP_POLICY.roomShotWidth, cb: (c: HTMLCanvasElement | null) => { canvas = c; } },
        }),
      );
      if (!canvas) return;
      const shot = canvas as HTMLCanvasElement;
      let url = shot.toDataURL("image/webp", 0.8);
      // webp 를 못 만드는 브라우저는 png 를 준다: jpeg 로 다시 만든다
      if (!url.startsWith("data:image/webp")) url = shot.toDataURL("image/jpeg", 0.82);
      saveRoomShotAction(roomUuid, url)
        .then((res) => {
          if (!cancelled && res.ok) setShotRoom((now) => (now === roomUuid ? null : now));
        })
        .catch(() => {
          // 다음에 방 모드로 돌아올 때 다시 한다
        });
    }, HEAP_POLICY.roomShotDelayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ready, editing, mode, shotRoom, data.roomUuid]);

  // 방을 옮기면 꾸미기를 닫고 이어 붙일 편집 상태도 버린다 (렌더 중에 앞의 방과 견준다). 앞 방의 편집이 새 방으로 새지 않게.
  const [shownRoom, setShownRoom] = useState(data.roomUuid);
  if (shownRoom !== data.roomUuid) {
    setShownRoom(data.roomUuid);
    setEditing(false);
    setResume(null);
  }

  // 방 함께 있기(presence, docs/dev/presence.md): 로그인한 사람의 /room 화면에서만 연결한다.
  // 연결은 엔진 바깥에 둔다. 꾸미기 때문에 엔진이 다시 마운트되어도 다른 사람에게 나갔다 들어온 것처럼 보이지 않게.
  // 엔진은 고정 손잡이(hub)를 받고, 연결은 설정(나 숨기기, 이름 공개 규칙)에 따라 여기서 바꿔 끼운다.
  const presenceOn = presence && signedIn && !!process.env.NEXT_PUBLIC_PRESENCE_URL;
  const [presenceHub] = useState(createPresenceHub);
  const presenceRef = useRef<PresenceClient | null>(null);
  const presencePrefs = usePrefs().presence;
  const hideOthersRef = useRef(presencePrefs.hideOthers);
  // 개인 차단(0013)을 새로 걸면 올린다: 새 티켓(가린 사람 목록 h)으로 다시 붙는다
  const [blockEpoch, setBlockEpoch] = useState(0);
  useEffect(() => {
    if (!presenceOn || presencePrefs.hideMe) return;
    const client = createPresenceClient({ roomUuid: data.roomUuid, show: presencePrefs.show });
    client.setMuted(hideOthersRef.current);
    presenceRef.current = client;
    presenceHub.attach(client);
    client.start();
    return () => {
      presenceHub.attach(null);
      client.close();
      if (presenceRef.current === client) presenceRef.current = null;
    };
  }, [presenceOn, data.roomUuid, presencePrefs.show, presencePrefs.hideMe, presenceHub, blockEpoch]);
  // 다른 사람 숨기기는 연결을 바꾸지 않고 서버에 알린다
  useEffect(() => {
    hideOthersRef.current = presencePrefs.hideOthers;
    presenceRef.current?.setMuted(presencePrefs.hideOthers);
  }, [presencePrefs.hideOthers]);

  // 꾸미기가 열리고 닫힐 때 엔진에 알린다. 엔진은 편집 모드로 들어가고(engine/edit.js) 음악을 멈춘다.
  useEffect(() => {
    rootRef.current?.dispatchEvent(new CustomEvent("heap:edit", { detail: editing }));
  }, [editing]);

  // 보는 사람이 설정 화면에서 고른 방 시간대 (engine/time.js 의 heap:viewtime). 꾸미는 동안에는 방 주인이 고른 시간대를 보여 준다.
  // 엔진이 새로 뜰 때(heap:ready)도 다시 보낸다: 팔레트를 바꾸면 엔진을 다시 마운트한다.
  const roomTimePref = usePrefs().roomTime;
  const viewTime = editing ? null : roomTimePref;
  const viewTimeRef = useRef(viewTime);
  useEffect(() => {
    viewTimeRef.current = viewTime;
    rootRef.current?.dispatchEvent(new CustomEvent("heap:viewtime", { detail: viewTime }));
  }, [viewTime]);

  // 보는 사람이 설정 화면에서 고른 그래픽 켬/끔 (engine/fx-flags.js 의 FX_PRESETS). ?debug=1 이면 엔진이 듣지 않는다 (사이드바 값).
  // 엔진이 새로 뜰 때(heap:ready)도 다시 보낸다.
  const fxLevel = useFxLevel();
  const fxLevelRef = useRef<FxLevel>(fxLevel);
  useEffect(() => {
    fxLevelRef.current = fxLevel;
    rootRef.current?.dispatchEvent(new CustomEvent("heap:fxpreset", { detail: fxLevel }));
  }, [fxLevel]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let cancelled = false;
    let dispose: (() => void) | null = null;
    const data = latest.current;
    engineData.current = data;
    if (writeOnLoad.current === null) {
      const url = new URL(window.location.href);
      writeOnLoad.current = url.searchParams.get("write") === "1";
      if (url.searchParams.has("write")) {
        url.searchParams.delete("write");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
    // 쪽지를 쓰려다 로그인했으면 ?write=1 로 돌아온 것과 같게 쓰기 판을 연다
    if (signedIn && afterSignIn.current === "note") {
      afterSignIn.current = null;
      writeOnLoad.current = true;
    }
    // 엔진이 뜨는 동안(dynamic import, setupLive 전) 새 스냅샷이 오면 그 heap:reels 는 듣는 이가 없다. 뜬 뒤에 최신 목록을 한 번 더 보낸다.
    const onReady = () => {
      setReady(true);
      // 대화나 방명록을 열려다 로그인했으면 그 화면을 다시 연다 (engine/nav.js 의 heap:go)
      const go = signedIn ? GO_AFTER_SIGNIN[afterSignIn.current ?? ""] : undefined;
      if (go) {
        afterSignIn.current = null;
        root.dispatchEvent(new CustomEvent("heap:go", { detail: go }));
      }
      root.dispatchEvent(new CustomEvent("heap:viewtime", { detail: viewTimeRef.current }));
      root.dispatchEvent(new CustomEvent("heap:fxpreset", { detail: fxLevelRef.current }));
      const now = latest.current;
      // 엔진이 뜬 data 와 다르면 보낸다. 이미 받은 목록이면 엔진에서 아무 일도 없다.
      if (now !== data) {
        engineData.current = now;
        root.dispatchEvent(new CustomEvent("heap:reels", { detail: now.reels }));
      }
    };
    const onMode = (e: Event) => {
      setMode((e as CustomEvent<string>).detail);
      setCredits(false);
    };
    const onCredits = () => setCredits(true);
    const onAlbum = (e: Event) => setAlbum((e as CustomEvent<Album>).detail);
    const onRemount = (e: Event) => setResume((e as CustomEvent<EditResume>).detail);
    root.addEventListener("heap:ready", onReady);
    root.addEventListener("heap:mode", onMode);
    root.addEventListener("heap:credits", onCredits);
    root.addEventListener("heap:album", onAlbum);
    root.addEventListener("heap:remount", onRemount);
    // 다시 마운트할 때는 편집 중인 가구, 시간, 팔레트를 저장된 레이아웃 위에 얹어 띄운다. palette가 null이면 기본 색이다.
    const r = resume;
    let mountData = data;
    // 방의 틀(shell)이 있으면 저장된 틀 대신 그것을 쓴다 (템플릿을 깔았거나 저장 전 모습을 불러왔다). 이름도 꾸미는 중인 이름으로 띄운다.
    if (r) {
      const layout: Record<string, unknown> = { ...r.baseLayout, items: r.items, time: r.time };
      if (r.shell) {
        for (const key of SHELL_KEYS) delete layout[key];
        Object.assign(layout, r.shell);
      }
      if (r.palette) layout.palette = r.palette;
      else delete layout.palette;
      if (r.backdrop) layout.backdrop = r.backdrop;
      else delete layout.backdrop;
      if (r.brand) layout.brand = r.brand;
      else delete layout.brand;
      mountData = { ...data, layout, name: typeof r.name === "string" ? r.name : data.name };
    }
    import("./engine").then(({ mountRoom }) => {
      // StrictMode의 첫 번째 mount는 여기서 걸러져 엔진이 한 번만 뜬다.
      if (cancelled) return;
      dispose = mountRoom(root, {
        roomId,
        dataBase: DATA_BASE,
        data: mountData,
        resume: r,
        // 그래픽 켬/끔의 처음 값: 엔진이 첫 그림 전에 넣어 셰이더를 한 번만 짓는다 (engine/index.js). 바뀐 값은 heap:fxpreset 으로 간다
        fx: fxLevelRef.current,
        viewerName,
        signedIn,
        roomUuid: data.roomUuid,
        // 방 함께 있기 연결 (없으면 혼자 보는 방 그대로)
        presence: presenceOn ? presenceHub : undefined,
        pollMs: HEAP_POLICY.pollIntervalMs,
        bubbleHref: data.bubbleHref,
        navigate: (href: string) => router.push(href),
        // 오른쪽 아래 채팅 창이 있는 화면: 휴대폰을 누르면 휴대폰 화면 대신 채팅 창을 바로 편다 (engine/panels.js 의 openPhone)
        openChat: chatDock ? () => window.dispatchEvent(new Event(CHAT_DOCK_OPEN)) : undefined,
        askSignIn: signInHere ? () => root.dispatchEvent(new CustomEvent("heap:signin", { detail: "chat" })) : undefined,
        // 기념품 링크가 유튜브 게시물인지 알아보는 데 쓴다 (엔진이 썸네일 주소를 만든다)
        parseLink: parsePieceUrl,
        // 음악 링크(유튜브 영상·재생목록)에서 임베드 ID를 뽑는다. 서버가 저장 전에 하는 검사와 같은 함수다.
        parseMusic: parseMusicUrl,
        // 링크를 화면에 걸기 전의 검사. 서버가 저장 전에 하는 검사와 같은 함수다.
        isSafeLink,
        isWebLink,
        isEmail: isEmailAddress,
        // 꾸미기(engine/edit.js)가 옮기는 동안 쓰는 서버의 자리 규칙: 바닥 크기, 자리 검사(서버와 같은 문구), 액자 높이와 벽 여백
        itemHalfExtents,
        placementError: itemPlacementError,
        // 가구 위에 얹기: 받침의 윗면 높이, 작은 가구, 위에 선 것 찾기, 저장된 물건을 윗면에 맞추기 (surfaces.ts)
        surfaces,
        policy: HEAP_POLICY,
        // 쪽지 트리: 엔진 모양의 쪽지 목록(빈 목록이면 빈 트리), 봉인이 풀리는 시각, 방 주인인가(canEdit는 방 주인에게만 켜진다), 안 읽은 수
        treeNotes: mountData.notes.map(toEngineNote),
        noteRevealAt: mountData.noteRevealAt,
        isOwner: canEdit,
        unreadNotes: mountData.unreadNotes,
        notesToday: mountData.notesToday,
        recheckNotesToday: () => notesTodayAction(data.roomUuid),
        extend: { left: mountData.extendCredits, factor: PAYMENT_POLICY.extendFactor },
        openPayment: () => setOffer("extraNotes"),
        recordVisit: () => recordVisitAction(data.roomUuid),
        addGuestbook: (name: string) => addGuestbookAction(data.roomUuid, name),
        // 쪽지 쓰기. addNote 는 서버 액션의 답을 그대로 주되 쪽지를 엔진 모양으로 바꿔 준다 (tree-ids.js). input = { body, tint, font, displayName, fontSize, ornament, ornamentColor, spot }
        addNote: async (input: unknown) => {
          const result = await addNoteAction(data.roomUuid, input);
          return result.ok
            ? { ok: true as const, note: toEngineNote(result.note), evictedId: result.evictedId, notice: result.notice }
            : result;
        },
        deleteNote: (noteId: string) => deleteNoteAction(noteId),
        // 0013 신고·차단 (쪽지와 방명록 공통). surface 는 "note" 또는 "guestbook", id 는 글 id 다.
        reportPost: (surface: HeapSurface, id: string) => reportHeapPostAction(surface, id),
        blockAuthor: (surface: HeapSurface, id: string) => blockHeapAuthorAction(surface, id),
        hidePerson: (surface: HeapSurface, id: string) => hidePersonAction(surface, id),
        removedText: MODERATION_TEXT.removed,
        refreshBlocked: () => setBlockEpoch((n) => n + 1),
        // 방 주인의 도구 (engine/tree-owner.js). replyNote 의 note 는 엔진 모양으로 바꿔 준다.
        replyNote: async (noteId: string, input: unknown) => {
          const result = await replyNoteAction(noteId, input);
          return result.ok ? { ok: true as const, note: toEngineNote(result.note) } : result;
        },
        setHidden: (noteId: string, hidden: boolean) => setNoteHiddenAction(noteId, hidden),
        // 방 주인이 안 읽은 쪽지를 열었다: 그 쪽지만 읽은 것으로
        markNoteRead: (noteId: string) => markNoteReadAction(noteId),
        // 공개 시각이 되었거나 바뀌었을 때: 쪽지 전부를 다시 읽는다
        refetchNotes: async () => {
          const result = await refetchNotesAction(data.roomUuid);
          return result.ok
            ? { ok: true as const, notes: result.notes.map(toEngineNote), noteRevealAt: result.noteRevealAt, unreadNotes: result.unreadNotes }
            : result;
        },
        // 로그인이 없는 사람이 쪽지 쓰기를 누르면: 온보딩 방(signInHere)은 방 안의 로그인 팝업을 띄우고(heap:signin),
        // 다른 방은 로그인 화면으로 보낸다. next 는 돌아올 주소다 (로그인 화면이 읽으면 그리로 돌아온다).
        signIn: signInHere
          ? () => root.dispatchEvent(new CustomEvent("heap:signin", { detail: "note" }))
          : () => router.push(`/login?next=${encodeURIComponent(`/room/${encodeURIComponent(roomId)}?write=1`)}`),
        openWrite: signedIn && writeOnLoad.current === true,
        consumeWrite: () => {
          writeOnLoad.current = false;
        },
        // 원본의 hash + reload 자리. 이동하면 이 방의 effect가 정리되면서 엔진이 dispose된다.
        onNavigate: (id) => router.push(`/room/${encodeURIComponent(id)}`),
      });
    });
    return () => {
      cancelled = true;
      root.removeEventListener("heap:ready", onReady);
      root.removeEventListener("heap:mode", onMode);
      root.removeEventListener("heap:credits", onCredits);
      root.removeEventListener("heap:album", onAlbum);
      root.removeEventListener("heap:remount", onRemount);
      setAlbum(null);
      dispose?.();
    };
  }, [roomId, viewerName, signedIn, canEdit, router, resume, signInHere, presenceOn, presenceHub, chatDock]);

  // 체크리스트: 방 주인에게, 방이 뜬 뒤, 걸어 다니는 방이나 꾸미기(팔로워로 보기 빼고)에서
  const showChecklist = !!owner && ready && (editing ? !preview : mode === "room");

  return (
    <div
      ref={rootRef}
      className={`${editing ? (preview ? "heap-room editing previewing" : "heap-room editing") : "heap-room"} ${CARD_FONTS}`}
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={FONTS_HREF} precedence="default" />


      {/* 엔진이 mount마다 여기에 <canvas id="scene">을 새로 만들고, dispose 때 지운다. */}
      <div id="scene-host" />
      {/* 집어 든 카드를 3D 카드 자리에 겹쳐 보이는 HTML 카드 (engine/card-view.js). 누르면 뒤집히고, 뒷면의 아이콘이 원본 링크다. */}
      <div id="cardview" hidden />
      <div className="hud">
        <header className="who">
          <span className="name" id="cname" />
          <span className="meta" id="meta" />
          <span className="meta" id="visit" hidden />
          <span className="meta" id="reels" hidden />
        </header>
        <div className="bottom">
          <div className="row" id="albumrow" hidden />
          <div className="row">
            <button id="flip" className="btn paper" type="button" hidden>
              {t("뒤집기", "Flip")}
            </button>
            <a id="srclink" className="btn ghost" href="https://www.youtube.com/" target="_blank" rel="noopener" hidden>
              {t("원본 보기", "View original")}
            </a>
            <button id="eject" className="btn" type="button" hidden>
              {t("사진 꺼내기", "Take out photo")}
            </button>
            <a id="ytlink" className="btn ghost" href="https://www.youtube.com/" target="_blank" rel="noopener" hidden>
              {t("YouTube에서 보기", "Watch on YouTube")}
            </a>
            <button id="tree-write" className="btn" type="button" hidden>
              {t("쪽지 쓰기", "Write a letter")}
            </button>
            {canEdit && ready && mode === "room" && !editing && (
              <button id="edit-open" className="btn ghost" type="button" onClick={() => setEditing(true)}>
                {t("꾸미기", "Decorate")}
              </button>
            )}
            {ready && !editing && <ShareButton rootRef={rootRef} roomId={roomId} />}
          </div>
        </div>
        {/* 쪽지 트리 모드에서 쪽지가 나와 있을 때만 (tree.js). 화면 양옆에 뜬다. */}
        <button id="tree-prev" className="tree-step prev" type="button" aria-label={t("이전 쪽지", "Previous letter")} hidden>
          ‹
        </button>
        <button id="tree-next" className="tree-step next" type="button" aria-label={t("다음 쪽지", "Next letter")} hidden>
          ›
        </button>
        {/* 임시 디버그 사이드바 (engine/debug-flags.js). ?debug=1 일 때만. 비교가 끝나면 걷어 낸다. */}
        {debugOn && (
          <div className={`debug-side${debugOpen ? " open" : ""}`}>
            <button type="button" className="debug-tab" aria-expanded={debugOpen} onClick={() => setDebugOpen((o) => !o)}>
              디버그
            </button>
            {debugOpen && (
              <div className="debug-body" role="group" aria-label="디버그">
                <button type="button" onClick={() => window.location.reload()}>
                  방 새로고침
                </button>
                <button type="button" aria-pressed={animTest.fold} onClick={() => toggleAnim("fold")}>
                  쪽지 접기 {animTest.fold ? "켬" : "끔"}
                </button>
                <button type="button" aria-pressed={animTest.bauble} onClick={() => toggleAnim("bauble")}>
                  장식 열기 {animTest.bauble ? "켬" : "끔"}
                </button>
                <button type="button" aria-pressed={hypeTest} onClick={toggleHype}>
                  HYPE 시험 {hypeTest ? "켬" : "끔"}
                </button>
                <label className="debug-select">
                  그림자
                  <select value={shadowMode} onChange={(e) => pickShadow(e.target.value)}>
                    <option value="all">방 밖까지</option>
                    <option value="room">방 안만 (기본)</option>
                    <option value="none">모두 감추기</option>
                  </select>
                </label>
                <FxDebug rootRef={rootRef} />
                {signedIn && (
                  <button type="button" onClick={debugSignOut}>
                    로그아웃
                  </button>
                )}
                {presenceOn && <PresenceDebug hub={presenceHub} />}
              </div>
            )}
          </div>
        )}
      </div>
      <p id="toast" />
      {/* 끌기 안내 (engine/hud.js 의 showGuide): 화면 가운데에 아이콘과 글을 띄우고, 그 동작을 하면 지운다 */}
      <div id="guide" aria-live="polite">
        <span id="guide-icon" />
        <span id="guide-text" />
      </div>
      {/* 안내 글 (engine/hud.js 의 setHint): 끌기 안내와 같은 모양으로 가운데에 한 번 띄우고, 누르거나 키를 누르면 지운다 */}
      <p className="hint" id="hint" aria-live="polite" />
      {/* 스노우 글로브 모드(engine/globe.js)에서 글로브를 누르면 뜨는 출처 표기 창 (snow-globe/credits-sheet.tsx).
          방은 container-type 이라 fixed 가 방 안에 갇히므로 body 로 옮겨 화면 가운데에 띄운다 */}
      {mode === "globe" && credits && createPortal(<CreditsSheet onClose={closeCredits} className={CARD_FONTS} />, document.body)}
      {/* 쪽지 쓰기 (tree-write.js): 3D 종이 위에 겹치는 글상자, 아래 조작 줄, 접은 쪽지를 끌어 걸 때의 안내 줄, 내 쪽지 지우기와 확인창 */}
      <div id="tree-sheet" hidden>
        <textarea
          id="ts-text"
          rows={4}
          lang="ko"
          spellCheck={false}
          autoComplete="off"
          aria-label={t("쪽지 내용", "Letter")}
          placeholder={t("여기에 써요", "Write here")}
        />
        <div id="ts-sig" className="ts-sig" hidden>
          <span aria-hidden="true">- </span>
          <input id="ts-name" type="text" maxLength={12} lang="ko" autoComplete="off" spellCheck={false} placeholder={t("익명", "Anonymous")} aria-label={t("이름 (비우면 익명)", "Name (blank for anonymous)")} />
        </div>
        <div id="ts-ctl" className="ts-ctl">
          {/* 종이: 종이 색과 글씨체, 글씨 크기. 장식: 종류와 색. 두 묶음에 작은 이름을 붙인다. */}
          <div className="ts-row">
            <span className="ts-lab">{t("종이", "Paper")}</span>
            <div className="ts-tints" id="ts-tints" role="group" aria-label={t("종이 색", "Paper colour")} />
            <label className="ts-size">
              {t("글씨 크기", "Text size")}
              <input id="ts-size" type="range" step={1} min={62} max={290} defaultValue={290} />
            </label>
          </div>
          <div className="ts-fonts" id="ts-fonts" role="group" aria-label={t("글씨체", "Font")} />
          <div className="ts-row">
            <span className="ts-lab">{t("장식", "Ornament")}</span>
            <div className="ts-seg" id="ts-kinds" role="group" aria-label={t("장식 종류", "Ornament type")} />
            <div className="ts-tints ts-swatches" id="ts-swatches" role="group" aria-label={t("장식 색", "Ornament colour")} />
          </div>
          {/* 유료 상품은 방문자에게만 (방 주인은 자기 방에서 사지 않는다) */}
          {!canEdit && <OfferRow k="hypeNote" lang={lang} className="ts-row ts-offer" buttonClass="btn ghost" onBuy={() => setOffer("hypeNote")} />}
          <div className="ts-row">
            <span id="ts-count" className="ts-count" aria-live="off" />
            <button id="ts-fold" className="btn" type="button">
              {t("접어서 달기", "Fold and hang")}
            </button>
            <button id="ts-cancel" className="btn ghost" type="button">
              {t("취소", "Cancel")}
            </button>
          </div>
        </div>
        <div id="ts-drag" className="ts-drag" hidden>
          <p id="ts-drag-text">{t("접은 쪽지를 트리 위로 끌어다 놓으세요", "Drag the folded letter onto the tree")}</p>
          <div className="ts-row">
            <button id="ts-box" className="btn" type="button">
              {t("쪽지함에 넣기", "Put in letter box")}
            </button>
            <button id="ts-reopen" className="btn ghost" type="button">
              {t("다시 펼치기", "Unfold again")}
            </button>
          </div>
        </div>
      </div>
      {/* 열린 쪽지 아래의 단추 줄 (tree-owner.js 가 자리를 정한다): 방 주인의 답장 쓰기와 숨기기, 내 쪽지의 지우기 */}
      <div id="tree-tools" hidden>
        <button id="tree-reply" className="btn" type="button" hidden>
          {t("답장 쓰기", "Reply")}
        </button>
        <button id="tree-hide" className="btn ghost" type="button" hidden>
          {t("숨기기", "Hide")}
        </button>
        <button id="tree-del" className="btn ghost" type="button" hidden>
          {t("지우기", "Delete")}
        </button>
        {/* 0013: 남의 쪽지. 신고는 방 주인·관리자, 차단은 방 주인·관리자에게는 쓰기 막기, 다른 사람에게는 나에게서 가리기 */}
        <button id="tree-report" className="btn ghost" type="button" hidden>
          {t("신고", "Report")}
        </button>
        <button id="tree-block" className="btn ghost" type="button" hidden>
          {t("차단", "Block")}
        </button>
      </div>
      {/* 방 주인의 답장 쓰기 (tree-owner.js): 팬 종이 옆에 선 답장 종이 위에 겹치는 글상자와 아래 조작 줄 (글씨체, 글씨 크기, 접어서 넣기, 취소) */}
      <div id="tree-rsheet" hidden>
        <textarea id="tr-text" rows={4} lang="ko" spellCheck={false} autoComplete="off" aria-label={t("답장 내용", "Reply")} placeholder={t("답장을 써요", "Write your reply")} hidden />
        <div id="tr-ctl" className="ts-ctl tr-ctl" hidden>
          <div className="ts-fonts" id="tr-fonts" role="group" aria-label={t("답장 글씨체", "Reply font")} />
          <div className="ts-row">
            <label className="ts-size">
              {t("글씨 크기", "Text size")}
              <input id="tr-size" type="range" step={1} min={62} max={200} defaultValue={200} />
            </label>
          </div>
          <div className="ts-row">
            <span id="tr-count" className="ts-count" aria-live="off" />
            <button id="tr-fold" className="btn" type="button">
              {t("접어서 넣기", "Fold and send")}
            </button>
            <button id="tr-cancel" className="btn ghost" type="button">
              {t("취소", "Cancel")}
            </button>
          </div>
        </div>
      </div>
      {/* 쪽지함 목록 (tree-box.js) */}
      <div id="tree-box" className="overlay" hidden>
        <div className="panel">
          <div className="panel-head">
            <b id="tb-count">{t("쪽지함", "Letter box")}</b>
            <button id="tb-close" className="btn ghost" type="button">
              {t("닫기", "Close")}
            </button>
          </div>
          <div className="panel-body">
            <div id="tb-list" className="tb-list" />
          </div>
        </div>
      </div>
      <div id="tree-confirm" className="overlay" hidden>
        <div className="panel confirm" role="alertdialog" aria-labelledby="tc-text">
          <p id="tc-text" />
          <div className="row">
            <button id="tc-yes" className="btn" type="button" />
            <button id="tc-no" className="btn ghost" type="button" />
          </div>
        </div>
      </div>
      {editing && (
        <RoomEditor
          key={data.roomUuid}
          rootRef={rootRef}
          roomUuid={data.roomUuid}
          roomName={saved.name}
          onClose={closeEditor}
          preview={preview}
          setPreview={setPreview}
          action={action}
          beforeSave={beforeSave}
          onSaved={onSaved}
          owner={owner}
          noteRevealAt={noteRevealAt}
          onRevealSaved={onRevealSaved}
        />
      )}
      {showChecklist && owner && (
        <SetupChecklist
          roomId={roomId}
          roomUuid={data.roomUuid}
          nickname={owner.nickname}
          channels={owner.channels.length}
          name={editing && live ? live.name : saved.name}
          flags={editing && live ? live : setupFlags(saved.layout.items)}
          savedLayout={saved.layout}
          savedThisVisit={savedThisVisit}
          onAction={runAction}
        />
      )}

      {/* 플레이어 바깥: 누르면 플레이어를 닫는다. 아래의 사진 보기나 방에는 닿지 않는다 (players.js) */}
      <div id="player-shade" hidden />
      <div id="player" hidden>
        <div className="player-bar">
          <span id="player-title" />
          <button id="player-close" className="btn ghost" type="button">
            {t("플레이어 닫기", "Close player")}
          </button>
        </div>
        <div id="player-frame" />
        <p id="player-note" hidden>
          {t("이 미리보기 화면에는 공식 플레이어를 넣을 수 없어요. 아래의 원본 보기 단추로 열어 주세요.", "The official player can’t be embedded in this preview. Open it with the View original button below.")}
        </p>
      </div>

      {/* 음악: 방 오른쪽 위에 붙는 공식 유튜브 플레이어. 방 이름의 반대편이다. 엔진이 채운다. */}
      <div id="music" hidden>
        <div className="player-bar">
          <span id="music-title">{t("음악", "Music")}</span>
          <button id="music-close" className="btn ghost" type="button">
            {t("닫기", "Close")}
          </button>
        </div>
        <div id="music-frame" />
        <p id="music-note" hidden>
          {t("이 미리보기 화면에는 YouTube 플레이어를 넣을 수 없어요.", "The YouTube player can’t be embedded in this preview.")}
        </p>
        <a id="music-link" className="btn ghost" href="https://www.youtube.com/" target="_blank" rel="noopener" hidden>
          {t("YouTube에서 열기", "Open on YouTube")}
        </a>
      </div>

      <div id="phone" className="overlay" hidden>
        <div className="phone">
          <div className="phone-screen">
            <div className="phone-head">
              <span className="avatar" aria-hidden="true" id="avatar" />
              <div className="who2">
                <b id="phone-title" />
                <small id="phone-sub" />
              </div>
              <button id="phone-close" className="btn ghost" type="button">
                {t("닫기", "Close")}
              </button>
            </div>
            <div className="phone-feed" id="phone-feed" />
          </div>
        </div>
      </div>

      {/* 책상 위 PC: 크리에이터의 링크 모음. 엔진이 pc-list를 채운다. */}
      <div id="pc" className="overlay" hidden>
        <div className="panel pc-paper">
          <div className="panel-head">
            <b id="pc-title">{t("링크 모음", "Links")}</b>
          </div>
          <div className="panel-body pc-list" id="pc-list" />
        </div>
      </div>

      {/* 액자와 선반 위 기념품: 이름, 날짜, 설명, 원본 링크. 엔진이 ks-title과 ks-body를 채운다. */}
      <div id="keepsake" className="overlay" hidden>
        <div className="panel">
          <div className="panel-head">
            <b id="ks-title" />
            <button id="ks-close" className="btn ghost" type="button">
              {t("닫기", "Close")}
            </button>
          </div>
          <div className="panel-body" id="ks-body" />
        </div>
      </div>

      {/* 책상 위 달력: 크리에이터가 팬에게 알리는 날짜. 오늘부터 앞으로의 것만 보인다. 엔진이 cal-body를 채운다. */}
      <div id="calendar" className="overlay" hidden>
        <div className="panel">
          <div className="panel-head">
            <b>{t("달력", "Calendar")}</b>
            <button id="cal-close" className="btn ghost" type="button">
              {t("닫기", "Close")}
            </button>
          </div>
          <div className="panel-body" id="cal-body" />
        </div>
      </div>

      {/* 앨범 수첩 (album-book.tsx). 엔진이 heap:album 을 보내면 연다. 수첩은 이 방의 CSS 를 피해 body 에 띄우고,
          #grid 는 수첩이 열려 있다는 표시로만 남긴다: 엔진과 둘러보기가 다른 창처럼 여긴다 (Esc 가 먼저 닫고, 방 키가 쉰다) */}
      <CheckoutModal open={offer !== null} onClose={closeOffer} order={offer ? offerOrder(offer) : undefined} />
      <div id="grid" hidden={!album} />
      {album &&
        createPortal(
          <div className={`${CARD_FONTS} ab-backdrop`}>
            <AlbumBook album={album} onClose={closeAlbum} />
          </div>,
          document.body,
        )}

      {/* 방명록 (Figma "방명록"): 설정·마이페이지와 같은 클립보드 틀(settings/clipboard.css). 배경만 필름 두 줄 -> 종이 -> 집게 (paper-sheet.css).
          종이 바깥을 누르면 닫힌다 (engine/dom.js 의 bindOverlay) */}
      <div id="guestbook" className="overlay cb-root cb-overlay cb-guestbook" hidden>
        <div className="cb-stage" role="dialog" aria-modal="true" aria-labelledby="gb-title">
          {/* eslint-disable-next-line @next/next/no-img-element -- 겹쳐 놓는 장식 그림. 크기와 자리는 CSS 가 정한다 */}
          <img className="cb-layer gb-film" src="/guestbook/film.webp" alt="" draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cb-layer cb-paper" src="/guestbook/paper.webp" alt="" draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cb-layer cb-clip gb-clip" src="/guestbook/clip.webp" alt="" draggable={false} />
          <div className="cb-scroll">
            <div className="cb-body">
              <h2 className="cb-title" id="gb-title">{t("방명록", "Guestbook")}</h2>
              <section className="cb-section">
                <h3 className="cb-head">{t("이름 남기기", "Leave name")}</h3>
                {signedIn ? (
                  <>
                  <form className="gb-form" id="gb-form">
                    <input
                      id="gb-name"
                      name="gb-name"
                      maxLength={gbNameMax}
                      autoComplete="nickname"
                      placeholder={
                        data.extendCredits > 0
                          ? t(
                              `이름 (최대 ${gbNameMax}자 · ${HEAP_POLICY.guestbookNameMaxChars}자 넘으면 EXTEND 1회, ${data.extendCredits}회 남음)`,
                              `Name (max ${gbNameMax} · over ${HEAP_POLICY.guestbookNameMaxChars} uses 1 EXTEND, ${data.extendCredits} left)`,
                            )
                          : t(`이름 (최대 ${gbNameMax}자)`, `Name (max ${gbNameMax})`)
                      }
                      aria-label={t("방명록에 남길 이름", "Name to leave in the guestbook")}
                    />
                    <button className="cb-btn" type="submit" id="gb-submit">
                      {t("남기기", "Leave name")}
                    </button>
                  </form>
                    {/* 유료 상품 (payment/offers.ts): 누르면 결제 팝업 */}
                    {!canEdit && <OfferRow k="hypeEntry" lang={lang} className="gb-offer" buttonClass="cb-btn" onBuy={() => setOffer("hypeEntry")} />}
                    {!canEdit && <OfferRow k="extendLimit" lang={lang} className="gb-offer" buttonClass="cb-btn" onBuy={() => setOffer("extendLimit")} />}
                  </>
                ) : (
                  <p className="cb-empty gb-note" id="gb-login">
                    {t("이름을 남기려면", "To sign, please")}{" "}
                    {signInHere ? (
                      // 온보딩 방: 방 안의 로그인 팝업 (heap:signin, 둘러보기가 띄운다)
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => rootRef.current?.dispatchEvent(new CustomEvent("heap:signin", { detail: "guestbook" }))}
                      >
                        {t("로그인", "log in")}
                      </button>
                    ) : (
                      <Link href={withNext("/login", `/room/${encodeURIComponent(roomId)}`)}>{t("로그인", "log in")}</Link>
                    )}
                    {t("이 필요해요.", ".")}
                  </p>
                )}
                <p className="cb-empty gb-note" id="gb-msg" role="status" />
              </section>
              <section className="cb-section">
                <h3 className="cb-head">{t("남긴 이름", "Guestbook")}</h3>
                <div className="gb-list" id="gb-list" />
                <p className="cb-empty gb-note">{t("이름과 날짜만 남아요.", "Only your name and the date are kept.")}</p>
              </section>
            </div>
          </div>
        </div>
      </div>

      {/* 방 이동 (Figma "방 이동"): 같은 클립보드 틀. 배경만 폴라로이드 -> 종이 -> 집게 (paper-sheet.css).
          폴라로이드에는 이 방의 가장 최근 쇼츠(썸네일, 제목, 올린 날짜, 조회수)가 들어간다 (featured-short.ts, 한 달에 한 번 다시 고른다) */}
      <div id="rooms" className="overlay cb-root cb-overlay cb-explore" hidden>
        <div className="cb-stage" role="dialog" aria-modal="true" aria-labelledby="rooms-title">
          <ShortPolaroid short={data.featuredShort ?? null} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cb-layer cb-paper" src="/explore/paper.webp" alt="" draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cb-layer cb-clip ex-clip" src="/explore/clip.webp" alt="" draggable={false} />
          <div className="cb-scroll">
            <div className="cb-body">
              <h2 className="cb-title" id="rooms-title">{t("방 둘러보기", "Explore rooms")}</h2>
              <section className="cb-section">
                <h3 className="cb-head">{t("다른 방 가기", "Visit rooms")}</h3>
                {/* 방 이름으로 거르기. 목록은 이미 다 받아 두었으므로 글자를 칠 때마다 화면에서 거른다 (engine/panels.js) */}
                <div className="gb-form rooms-find" role="search">
                  <input
                    id="rooms-q"
                    type="search"
                    maxLength={40}
                    autoComplete="off"
                    placeholder={t("방 이름으로 찾기", "Search by room name")}
                    aria-label={t("방 이름으로 찾기", "Search by room name")}
                  />
                </div>
                <div className="roomlist" id="roomlist" />
                <p className="cb-empty gb-note" id="rooms-legend" hidden>
                  <span className="dot" aria-hidden="true" />
                  {t("다녀간 뒤 바뀐 방이에요.", "Changed since your last visit.")}
                </p>
              </section>
            </div>
          </div>
          {/* 키보드로만 보이는 닫기 단추 (바깥 누르기, Esc 로도 닫힌다) */}
          <button id="rooms-close" className="cb-close" type="button">
            {t("닫기", "Close")}
          </button>
        </div>
      </div>

      <div id="fade" />
      <p id="status">{t("방 꾸미는 중…", "Setting up the room…")}</p>
    </div>
  );
}

// 방 이동 창 왼쪽의 폴라로이드 (Figma "EXPLORE ROOMS - BACKGROUND-01"): 이 방의 가장 최근 쇼츠의 세로 썸네일, 제목, 올린 날짜, 조회수.
// 제목은 영상 원래 제목 그대로 둔다(번역하지 않는다). 날짜는 그림처럼 2026.11.16, 조회수는 2,032,197.
// 썸네일은 쇼츠가 고른 세로 그림(oardefault)을 먼저 쓰고, 없으면 저장된 썸네일 주소로 바꾼다. 쇼츠가 없으면 빈 폴라로이드다.
const SEOUL_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
function ShortPolaroid({ short }: { short: FeaturedShort | null }) {
  const lang = useLanguage();
  const t = (ko: string, en: string) => (lang === "en" ? en : ko);
  const [fallback, setFallback] = useState(false);
  const pic = short ? (fallback ? short.thumbnailUrl : `https://i.ytimg.com/vi/${encodeURIComponent(short.id)}/oardefault.jpg`) : null;
  const day = short?.publishedAt ? SEOUL_DAY.format(new Date(short.publishedAt)).replace(/-/g, ".") : null;
  return (
    <figure className="cb-layer ex-polaroid" aria-label={short ? t(`가장 최근 쇼츠: ${short.title}`, `Latest short: ${short.title}`) : undefined} aria-hidden={short ? undefined : true}>
      <div className="ex-pol-pic">
        {pic && (
          // eslint-disable-next-line @next/next/no-img-element -- 유튜브 썸네일. 크기는 CSS 가 정한다
          <img
            src={pic}
            alt=""
            draggable={false}
            onLoad={(e) => {
              // 없는 세로 썸네일은 120px 자리 표시 그림이다
              if (!fallback && e.currentTarget.naturalWidth <= 120 && short?.thumbnailUrl) setFallback(true);
            }}
            onError={() => !fallback && setFallback(true)}
          />
        )}
      </div>
      {short && (
        <figcaption>
          <b className="ex-pol-title">{short.title}</b>
          {day && (
            <span className="ex-pol-row ex-pol-date">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 2h2V1h1v1h4V1h1v1h2v1h1v11h-1v1H3v-1H2V3h1V2zm0 4v8h10V6H3zm1 1h2v2H4V7zm3 0h2v2H7V7zm3 0h2v2h-2V7zm-6 3h2v2H4v-2zm3 0h2v2H7v-2z" />
              </svg>
              {day}
            </span>
          )}
          {short.viewCount !== null && (
            <span className="ex-pol-row ex-pol-views">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 2h2v1h2v1h2v1h2v1h1v4h-1v1h-2v1H8v1H6v1H4V2z" />
              </svg>
              {short.viewCount.toLocaleString("en-US")}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}

// 디버그 사이드바의 방 효과(셰이더 팩) 줄 (engine/fx-flags.js, engine/fx.js). 묶음마다 켜고 끄기와 값 슬라이더.
// 슬라이더는 끄는 동안 숫자만 바꾸고, 멈추고 150ms 뒤에 엔진에 보낸다 (그림자 값은 셰이더를 다시 만든다).
function FxDebug({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  const [fx, setFx] = useState(() => structuredClone(FX));
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const send = (delay: number) => {
    saveFx();
    setFx(structuredClone(FX));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => rootRef.current?.dispatchEvent(new CustomEvent("heap:fx")), delay);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const [note, setNote] = useState("");
  // 화면 복사: 공유 단추와 같은 길(heap:capture)로 지금 구도를 효과까지 그려 PNG 로 클립보드에 넣는다. 화면 위 글자와 단추는 들어가지 않는다.
  // ClipboardItem 에 Promise 를 주어 클릭 한 번 안에서 쓰기를 시작한다 (Chrome 은 클릭 뒤 비동기로 쓰면 막는다).
  const copyShot = () => {
    const got: { canvas: HTMLCanvasElement | null } = { canvas: null };
    rootRef.current?.dispatchEvent(new CustomEvent("heap:capture", { detail: (c: HTMLCanvasElement | null) => { got.canvas = c; } }));
    const canvas = got.canvas;
    if (!canvas) { setNote("그리지 못했어요"); return; }
    const png = new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("toBlob"))), "image/png"));
    navigator.clipboard
      .write([new ClipboardItem({ "image/png": png })])
      .then(() => setNote(`화면을 복사했어요 (${canvas.width}×${canvas.height})`))
      .catch(() => setNote("클립보드에 넣지 못했어요"));
  };
  // 설정 내보내기: 방 효과 값과 다른 디버그 값을 JSON 파일로 내려받는다. 서버로는 보내지 않는다
  const exportSettings = () => {
    const data = { savedAt: new Date().toISOString(), room: window.location.pathname, fx: FX, shadow: SHADOW_TEST.mode, anim: ANIM_TEST };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `heap-debug-${data.savedAt.slice(0, 19).replace(/[:T]/g, "-")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote("설정을 내려받았어요");
  };
  type Group = Record<string, number | boolean>;
  const groups = FX as unknown as Record<string, Group>;
  const view = fx as unknown as Record<string, Group>;
  return (
    <div className="debug-fx" role="group" aria-label="방 효과">
      <p className="debug-fx-title">방 효과</p>
      {FX_GROUPS.map((g) => (
        <div key={g.key} className="debug-fx-group">
          <div className="debug-fx-row">
            <button
              type="button"
              aria-pressed={Boolean(view[g.key].on)}
              onClick={() => {
                groups[g.key].on = !groups[g.key].on;
                send(0);
              }}
            >
              {g.label} {view[g.key].on ? "켬" : "끔"}
            </button>
            <button type="button" className="debug-fx-more" aria-expanded={open === g.key} onClick={() => setOpen((o) => (o === g.key ? null : g.key))}>
              {open === g.key ? "−" : "값"}
            </button>
          </div>
          {open === g.key &&
            g.params.map((p) => (
              <label key={p.key} className="debug-fx-slider">
                <span>
                  {p.label} <b>{Number(view[g.key][p.key])}</b>
                </span>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={Number(view[g.key][p.key])}
                  onChange={(e) => {
                    groups[g.key][p.key] = Number(e.target.value);
                    send(150);
                  }}
                />
              </label>
            ))}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          resetFx();
          send(0);
        }}
      >
        효과 기본값으로
      </button>
      <button type="button" onClick={copyShot}>
        화면 복사
      </button>
      <button type="button" onClick={exportSettings}>
        설정 내보내기
      </button>
      {note && <p className="debug-fx-note" role="status">{note}</p>}
    </div>
  );
}

// 디버그 사이드바의 방 함께 있기 줄: 연결 상태, 초당 보낸/받은 메시지 수, 같이 있는 사람(peer id 와 이름만).
function PresenceDebug({ hub }: { hub: PresenceHub }) {
  const [view, setView] = useState({ status: "-", rate: "0/0", peers: "" });
  useEffect(() => {
    let last = hub.counts();
    const id = setInterval(() => {
      const c = hub;
      if (!c.active()) return setView({ status: "꺼짐 (나 숨기기)", rate: "0/0", peers: "" });
      const now = c.counts();
      setView({
        status: c.status(),
        rate: `${now.sent - last.sent}/${now.recv - last.recv}`,
        peers: c.peers().map((p) => `${p.name}${p.owner ? "[주인]" : ""}(${p.peer}) ${p.state}`).join(", "),
      });
      last = now;
    }, 1000);
    return () => clearInterval(id);
  }, [hub]);
  return (
    <p className="debug-presence">
      함께 있기: {view.status} · 초당 보냄/받음 {view.rate}
      <br />
      {view.peers || "다른 사람 없음"}
    </p>
  );
}

// 유료 상품 한 줄 (payment/offers.ts): 이름과 설명, 오른쪽에 "HYPE · $0.99" 단추. 누르면 결제 팝업 (onBuy)
function OfferRow({ k, lang, className, buttonClass, onBuy }: { k: OfferKey; lang: Language; className: string; buttonClass: string; onBuy: () => void }) {
  const o = OFFERS[k];
  return (
    <div className={`offer-row ${className}`}>
      <span className="offer-text">
        <b>{o.name}</b>
        <small>{o.desc[lang]}</small>
      </span>
      <button type="button" className={buttonClass} onClick={onBuy}>
        {offerCta(k)}
      </button>
    </div>
  );
}

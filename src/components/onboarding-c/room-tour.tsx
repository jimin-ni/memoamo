"use client";

// 방 안 둘러보기: 안내 팝업, 둘러보기 진행 점, 오른쪽 위 메뉴 단추(홈, 로그인·마이페이지, 설정), 로그인 아이콘을 누르면 로그인 팝업.
// 안내 팝업("Welcome in.")은 화면 가운데에 떴다가, 누르거나 3초가 지나면 아래로 내려간다.
// [임시] 2026-11-29 안내 팝업은 SHOW_GUIDE 로 꺼 두었다. 되살리려면 true 로 바꾼다.
// 온보딩 컨셉 B와 C가 함께 쓴다. 둘러보기는 엔진의 모드(heap:mode)와 열린 창(overlay 의 hidden)을 읽어서 센다. 엔진은 고치지 않는다.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MODE_SPOT, NAV_AFTER, PANEL_IDS, PANEL_SPOT, SPOTS, spotsFor, type SpotId } from "./story";
import { Paper } from "./paper";
import { MenuIcon } from "./menu-icons";
import { LoginPopup } from "./login-popup";
import { TogetherPopup } from "./together-popup";
import { CHAT_DOCK_OPEN, ChatDock } from "@/components/bubble/chat-dock";
import { SettingsBook } from "@/components/settings/settings-book";
import { MyPageSheet } from "@/components/mypage/my-page-sheet";
import { useLanguage, usePrefs } from "@/lib/settings/prefs";
import { Logo } from "@/components/brand/logo";
import { trackEvent } from "@/lib/analytics";
import { safeNext } from "@/lib/next-path";

const LOGIN_REASON = "Sign in to leave your mark in this room.";
// 로그인 전에 방 안에서 로그인이 필요한 것을 누를 때 (HeapRoom 이 보내는 heap:signin 의 detail)
const SIGNIN_REASONS: Record<string, string> = {
  chat: "Sign in to chat with the creator.",
  guestbook: "Sign in to leave your name in the guestbook.",
  note: "Sign in to hang a note on the tree.",
};
// 로그인 팝업의 이유 글은 상태에 영어 글을 열쇠로 두고, 보여 줄 때 고른 언어로 바꾼다
const REASON_KO: Record<string, string> = {
  [LOGIN_REASON]: "로그인하면 이 방에 흔적을 남길 수 있어요.",
  [SIGNIN_REASONS.chat]: "로그인하면 크리에이터와 대화할 수 있어요.",
  [SIGNIN_REASONS.guestbook]: "로그인하면 방명록에 이름을 남길 수 있어요.",
  [SIGNIN_REASONS.note]: "로그인하면 트리에 쪽지를 걸 수 있어요.",
};
// 설정 버튼과 이름 버튼은 지금 있는 방 위에 클립보드를 띄운다 (settings-book.tsx, mypage/my-page-sheet.tsx).
// 방은 그대로 뒤에 남아 있으므로, 다른 방으로 옮겨 간 뒤에 열면 그 방이 배경이다.
type Sheet = "settings" | "mypage" | "together";
// 가운데 안내 팝업이 아래로 내려가기까지
const GUIDE_CENTER_MS = 3000;
// 안내 팝업을 띄울지. 꺼도 둘러본 곳은 그대로 세고(내비게이션 바가 열린다) 팝업만 보이지 않는다
const SHOW_GUIDE = false;

// 오른쪽 위 메뉴 단추: 홈, 로그인(로그인하면 마이페이지), 설정. 글자 없이 아이콘만 둔다. 챗은 오른쪽 아래 채팅 창(ChatDock)이다.
// 왼쪽 위 로고(.oc-corner)와 같은 위·옆 여백에 둔다.
const MENU_ICON = 28;

// 안내 팝업 자리: 가운데, 아래, 숨김(Esc 로 건너뛴 뒤 아직 아무 곳도 둘러보지 않음)
type GuideSpot = "center" | "bottom" | "hidden";

// hostRef: HeapRoom 을 감싼 요소 (.oc-room-host). 엔진 모드를 data-mode 로 달아 CSS 가 방의 단추를 감추거나 보인다.
// live: 방 안을 둘러보는 단계인지. 그 전에는 아무것도 세지 않고 보이지 않는다.
// skipped: Esc 로 온보딩을 건너뛰었는지. 모두 둘러본 것으로 세어 내비게이션 바를 연다.
// chatRoom: 오른쪽 아래 채팅 창이 대화를 여는 방(미니룸 slug). 내비게이션 바가 열릴 때 함께 뜬다. 없으면 채팅 창도 없다.
export function RoomTour({
  hostRef,
  live,
  skipped = false,
  layoutItems,
  viewerName,
  signedIn,
  chatRoom,
  together = false,
  isOwner = false,
}: {
  hostRef: RefObject<HTMLDivElement | null>;
  live: boolean;
  skipped?: boolean;
  layoutItems: unknown;
  viewerName: string | null;
  signedIn: boolean;
  chatRoom?: string;
  // together: 메뉴 맨 오른쪽에 함께 있기 단추를 둘지 (방 함께 있기가 켜진 방에서 로그인했을 때). isOwner: 팝업의 안내 글에 쓴다
  together?: boolean;
  isOwner?: boolean;
}) {
  const router = useRouter();
  const lang = useLanguage();
  const tx = (ko: string, en: string) => (lang === "en" ? en : ko);
  const presencePrefs = usePrefs().presence;
  const othersHidden = presencePrefs.hideMe || presencePrefs.hideOthers;
  const liveRef = useRef(live);
  const [engineMode, setEngineMode] = useState("room");
  const [panelOpen, setPanelOpen] = useState(false);
  const [guideSpot, setGuideSpot] = useState<GuideSpot>("center");
  const [found, setFound] = useState<SpotId[]>([]);
  const [active, setActive] = useState<SpotId | null>(null);
  // 로그인 팝업. null 이면 닫힘. reason: 까닭 글.
  // action: 방 안에서 로그인이 필요한 것을 눌러 뜬 경우 그 일(heap:signin 의 detail). 내비게이션 바의 로그인이면 null.
  // 로그인하거나 가입하고 나면 그 일을 하던 화면으로 돌아간다.
  // 로그인이 필요한 화면에서 보낸 경우(/home?next=...): 처음부터 로그인 팝업을 띄우고, 로그인하면 그 화면으로 간다 (next-path.ts 의 signInHomeHref)
  const searchParams = useSearchParams();
  const [signInNext] = useState(() => (signedIn ? null : safeNext(searchParams.get("next"))));
  const nextRef = useRef(signInNext);
  const [login, setLogin] = useState<{ reason: string; action: string | null } | null>(() =>
    signInNext ? { reason: LOGIN_REASON, action: null } : null,
  );
  // 방 위에 띄운 설정·마이페이지. null 이면 닫힘
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  // 로그인 팝업을 연다. action 이 null 이면 내비게이션 바의 로그인 단추다.
  const openLogin = useCallback((action: string | null) => {
    const trigger = action === null ? "menu" : action === "chat" || action === "guestbook" || action === "note" ? action : "other";
    trackEvent({ event: "login_popup_open", trigger });
    setLogin({ reason: (action && SIGNIN_REASONS[action]) || LOGIN_REASON, action });
  }, []);
  const spots = useMemo(() => spotsFor(layoutItems), [layoutItems]);

  useEffect(() => {
    liveRef.current = live;
  }, [live]);

  const markFound = useCallback((id: SpotId) => {
    if (!liveRef.current) return;
    setActive(id);
    setFound((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setGuideSpot("bottom");
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const roomEl = host?.querySelector<HTMLElement>(".heap-room");
    if (!host || !roomEl) return;
    host.dataset.mode = "room";
    const onMode = (e: Event) => {
      const mode = (e as CustomEvent<string>).detail;
      host.dataset.mode = mode;
      setEngineMode(mode);
      const spot = MODE_SPOT[mode];
      if (spot) markFound(spot);
    };
    const check = () => {
      let open = false;
      for (const id of PANEL_IDS) {
        const el = roomEl.querySelector<HTMLElement>(`#${id}`);
        if (!el || el.hidden) continue;
        open = true;
        const spot = PANEL_SPOT[id];
        if (spot) markFound(spot);
      }
      setPanelOpen(open);
    };
    const watch = new MutationObserver(check);
    watch.observe(roomEl, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
    // 로그인 전에 휴대폰의 대화, 방명록, 쪽지 쓰기를 누르면 방이 알려 준다 (HeapRoom 의 signInHere)
    const onSignIn = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      openLogin(action ?? null);
    };
    roomEl.addEventListener("heap:mode", onMode);
    roomEl.addEventListener("heap:signin", onSignIn);
    return () => {
      watch.disconnect();
      roomEl.removeEventListener("heap:mode", onMode);
      roomEl.removeEventListener("heap:signin", onSignIn);
    };
  }, [hostRef, markFound, openLogin]);

  // 로그인하지 않은 방문자에게 아직 둘러보지 않은 곳을 옅게 빛낸다 (엔진의 heap:hint, engine/walk.js).
  // 둘러본 곳은 빛이 꺼진다. 건너뛰었거나 로그인했으면 아무것도 빛내지 않는다. 엔진이 다시 뜨면(heap:ready) 다시 보낸다.
  const hintSpots = useMemo(
    () => (live && !signedIn && !skipped ? spots.filter((id) => !found.includes(id)) : []),
    [live, signedIn, skipped, spots, found],
  );
  useEffect(() => {
    const roomEl = hostRef.current?.querySelector<HTMLElement>(".heap-room");
    if (!roomEl) return;
    const send = () => roomEl.dispatchEvent(new CustomEvent("heap:hint", { detail: hintSpots }));
    send();
    roomEl.addEventListener("heap:ready", send);
    return () => roomEl.removeEventListener("heap:ready", send);
  }, [hostRef, hintSpots]);

  // 방 안에 들어오면("Ready to Start?" 뒤) 누를 수 있는 물건 위에 작은 빛을 반짝인다 (엔진의 heap:sparkle, engine/sparkle.js).
  // 엔진이 다시 뜨면(heap:ready) 다시 보낸다.
  useEffect(() => {
    const roomEl = hostRef.current?.querySelector<HTMLElement>(".heap-room");
    if (!roomEl) return;
    const send = () => roomEl.dispatchEvent(new CustomEvent("heap:sparkle", { detail: live }));
    send();
    roomEl.addEventListener("heap:ready", send);
    return () => roomEl.removeEventListener("heap:ready", send);
  }, [hostRef, live]);

  // 방 안에 들어오면 안내 팝업이 가운데에 뜬다. 어디든 누르거나 3초가 지나면 아래로 내려간다.
  const centered = SHOW_GUIDE && live && !skipped && guideSpot === "center";
  useEffect(() => {
    if (!centered) return;
    const down = () => setGuideSpot("bottom");
    const timer = window.setTimeout(down, GUIDE_CENTER_MS);
    window.addEventListener("pointerdown", down);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", down);
    };
  }, [centered]);

  // 주소로 띄운 팝업도 방이 보일 때 한 번 센다
  useEffect(() => {
    if (live && signInNext) trackEvent({ event: "login_popup_open", trigger: "other" });
  }, [live, signInNext]);
  // 팝업을 그냥 닫으면 돌아갈 곳을 버리고 주소를 /home 으로 되돌린다
  const closeLogin = useCallback(() => {
    setLogin(null);
    if (!nextRef.current) return;
    nextRef.current = null;
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  // 로그인하면 서버가 닉네임과 로그인 상태를 다시 읽는다 (방명록 쓰기도 켜진다).
  // 방 안의 일 때문에 뜬 팝업이면 방에 heap:signedin 으로 알린다: 엔진이 다시 뜬 뒤 그 화면을 다시 연다 (heap-room.tsx).
  const loginAction = login?.action ?? null;
  const onSignedIn = useCallback(() => {
    setLogin(null);
    const next = nextRef.current;
    if (next) {
      nextRef.current = null;
      router.push(next);
      return;
    }
    // 채팅 창에서 뜬 팝업이면 로그인 뒤 채팅 창을 다시 펼친다. 그 밖의 일은 방이 그 화면을 다시 연다.
    if (loginAction === "chat" && chatRoom) window.dispatchEvent(new Event(CHAT_DOCK_OPEN));
    else if (loginAction) hostRef.current?.querySelector(".heap-room")?.dispatchEvent(new CustomEvent("heap:signedin", { detail: loginAction }));
    router.refresh();
  }, [router, hostRef, loginAction, chatRoom]);
  // 홈: 지금 있는 방의 처음 들어온 자리로 옮긴다 (엔진의 heap:go, engine/nav.js). 문으로 옮겨 간 방에서도 그 방 안에서 움직인다
  const goHome = () => {
    setSheet(null);
    // 홈은 온보딩이 끝난 처음 상태라 안내 팝업도 내린다
    setGuideSpot("hidden");
    hostRef.current?.querySelector(".heap-room")?.dispatchEvent(new CustomEvent("heap:go", { detail: "room" }));
  };

  if (!live) return null;

  // 건너뛰면 모두 둘러본 것으로 센다
  const seen = skipped ? spots : found;
  const countFound = seen.filter((id) => spots.includes(id)).length;
  const navOpen = countFound >= NAV_AFTER;
  const activeSpot = active ? SPOTS[active] : null;
  const spot: GuideSpot = skipped && guideSpot === "center" ? "hidden" : guideSpot;
  const allFound = countFound >= spots.length;
  // 앉기, 상영, 책장, 열린 창에서는 엔진의 단추와 창을 쓰므로 안내 팝업을 잠시 내린다.
  // 모든 곳을 둘러보면 안내 팝업은 닫는다.
  const guideShown = SHOW_GUIDE && spot !== "hidden" && engineMode === "room" && !panelOpen && !allFound && sheet === null;
  const progressNote =
    allFound
      ? tx("이 방의 이야기를 모두 찾았어요.", "You found every story here.")
      : navOpen
        ? tx("오른쪽 아래에 채팅이 열렸어요.", "The chat just opened at the bottom right.")
        : tx(`${spots.length}곳 중 ${countFound}곳 찾음`, `${countFound} of ${spots.length} found`);

  return (
    <>
      {/* 왼쪽 위 방 이름(엔진의 #cname) 대신 서비스 이름. 이름 칸은 CSS 가 자리만 남기고 감춘다. */}
      <Logo className="oc-corner" />

      <div
        className={`oc-guide${guideShown ? (spot === "center" ? " open center" : " open") : ""}`}
        aria-live="polite"
        aria-hidden={!guideShown}
      >
        <Paper tape={["top"]}>
          <div key={active ?? "welcome"} className="oc-swap">
            <h3 className="oc-rounded">{activeSpot ? tx(activeSpot.nameKo, activeSpot.name) : tx("어서 오세요.", "Welcome in.")}</h3>
            <p>
              {activeSpot
                ? tx(activeSpot.storyKo, activeSpot.story)
                : tx(
                    "바닥을 눌러 걸어 보세요. 탁자에 앉아 폴라로이드를 뒤적이고, 휴대폰과 문, 방명록도 찾아보세요.",
                    "Click the floor to walk around. Sit at the table to dig through the polaroids, and look for the phone, the door and the guestbook.",
                  )}
            </p>
          </div>
          <div className="oc-progress">
            <span className="oc-dots" role="img" aria-label={tx(`${spots.length}곳 중 ${countFound}곳 둘러봄`, `${countFound} of ${spots.length} explored`)}>
              {spots.map((id) => (
                <span key={id} className={seen.includes(id) ? "on" : ""}>
                  {seen.includes(id) ? "●" : "○"}
                </span>
              ))}
            </span>
            <span>{progressNote}</span>
          </div>
        </Paper>
      </div>

      {/* 메뉴 단추보다 먼저 그려서 단추가 위에 남는다 */}
      {sheet === "settings" && <SettingsBook onClose={closeSheet} />}
      {sheet === "mypage" && signedIn && <MyPageSheet onClose={closeSheet} />}

      <nav className="oc-menu" aria-label={tx("메뉴", "Menu")}>
        <button type="button" className="oc-menu-btn" onClick={goHome} aria-label={tx("홈", "Home")} title={tx("홈", "Home")}>
          <MenuIcon name="home" size={MENU_ICON} />
        </button>
        {signedIn ? (
          <button
            type="button"
            className="oc-menu-btn"
            onClick={() => setSheet("mypage")}
            aria-label={viewerName ? `${tx("마이페이지", "My page")} (${viewerName})` : tx("마이페이지", "My page")}
            title={tx("마이페이지", "My page")}
          >
            <MenuIcon name="mypage" size={MENU_ICON} />
          </button>
        ) : (
          <button
            type="button"
            className="oc-menu-btn"
            onClick={() => {
              setSheet(null);
              openLogin(null);
            }}
            aria-label={tx("로그인", "Login")}
            title={tx("로그인", "Login")}
          >
            <MenuIcon name="login" size={MENU_ICON} />
          </button>
        )}
        <button type="button" className="oc-menu-btn" onClick={() => setSheet("settings")} aria-label={tx("설정", "Settings")} title={tx("설정", "Settings")}>
          <MenuIcon name="setting" size={MENU_ICON} />
        </button>
        {together && signedIn && (
          <button
            type="button"
            // 나 숨기기나 다른 사람 숨기기가 켜져 다른 사람이 보이지 않으면 단추를 흐리게 한다
            className={othersHidden ? "oc-menu-btn oc-menu-dim" : "oc-menu-btn"}
            onClick={() => setSheet("together")}
            aria-label={tx("함께 있기", "Together")}
            title={tx("함께 있기", "Together")}
          >
            <MenuIcon name="together" size={MENU_ICON} />
          </button>
        )}
      </nav>

      {sheet === "together" && together && signedIn && <TogetherPopup isOwner={isOwner} onClose={closeSheet} />}

      {/* 방 안에 들어오면 바로 둔다. 둘러보기 수와 상관없다 (휴대폰과 로그인 뒤 채팅 열기가 이 창을 연다, 이슈 #190) */}
      {chatRoom && live && (
        <ChatDock
          room={chatRoom}
          signedIn={signedIn}
          onAskSignIn={() => openLogin("chat")}
        />
      )}

      {login && <LoginPopup reason={lang === "en" ? login.reason : (REASON_KO[login.reason] ?? login.reason)} onClose={closeLogin} onSignedIn={onSignedIn} />}
    </>
  );
}

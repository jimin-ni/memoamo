// 화면 위 글자: 방 이름, TODAY/TOTAL, 다녀감, 안내 문구, 알림, 모드에 따른 버튼.
import { srcUrl } from './format.js';
import { tr, msg } from './lang.js';

export function setupHud(ctx) {
  const { root, C, creator, $, DATA, reels, opts } = ctx;

  root.style.setProperty('--clay', C.accent);
  // 방 이름을 화면에 쓴다. 꾸미기(edit.js)가 이름을 고치면 저장하기 전에도 바로 바꿔 쓴다 (팔로워로 보기에 보인다).
  function showName(name) {
    document.title = ctx.roomTitle = `${name} Miniroom`;
    $('cname').textContent = name;
    $('avatar').textContent = Array.from(name)[0] ?? '';
  }
  showName(creator.name);
  $('phone-title').textContent = creator.phoneTitle || creator.name;
  $('phone-sub').textContent = tr('버블', 'Bubble');

  ctx.visits = { today: DATA.visits.today, total: DATA.visits.total };
  // 새 쪽지: 방 주인에게만 센다 (opts.unreadNotes 는 서버가 주인에게만 0 이 아닌 값을 준다). live.js 의 폴링이 바꾼다.
  ctx.unreadNotes = opts.isOwner && Number.isFinite(opts.unreadNotes) ? opts.unreadNotes : 0;
  // 왼쪽 위 이름 밑 글줄: TODAY·TOTAL, 그 밑에 크리에이터의 마지막 방문, 사진 더미를 보는 동안(sit)만 그 밑에 쇼츠·롱폼 수.
  // 영상 수는 그릴 때마다 센다: 채널 탭이 영상을 넣고 빼면 reels 가 바뀐다 (live.js 의 replaceReels)
  function renderMeta() {
    const total = ctx.visits.total.toLocaleString(tr('ko-KR', 'en-US'));
    $('meta').textContent = tr(`오늘 ${ctx.visits.today} · 전체 ${total}`, `TODAY ${ctx.visits.today} · TOTAL ${total}`);
    const nShorts = reels.filter(r => !r.wide).length;
    $('reels').textContent = tr(`쇼츠 ${nShorts} · 롱폼 ${reels.length - nShorts}`, `Shorts ${nShorts} · Long-form ${reels.length - nShorts}`);
  }
  renderMeta();
  // 다녀감: the day the creator last came by, "2026.11.12" (Asia/Seoul), or null. From heap_rooms.creator_visited_at.
  ctx.creatorDay = typeof DATA.creatorVisit === 'string' && /^\d{4}\.\d{1,2}\.\d{1,2}$/.test(DATA.creatorVisit) ? DATA.creatorVisit : null;
  // 월.일.년 으로 쓴다 (creatorDay 는 "2026.11.12")
  function renderCreatorVisit() { if (ctx.creatorDay) { const [y, m, d] = ctx.creatorDay.split('.'); $('visit').textContent = `${tr('크리에이터의 마지막 방문', 'Creator’s last visit')}: ${m}.${d}.${y}`; $('visit').hidden = false; } }
  renderCreatorVisit();

  // 안내 글: 끌기 안내(#guide)와 같은 모양의 쪽지로 화면 가운데에 띄운다 (바닥의 단추 같은 줄은 쓰지 않는다).
  // 안내마다 이 방문에서 한 번만 띄우고, 누르거나 키를 누르면(꾹 누르고 있는 반복은 빼고) 지운다.
  // 줄바꿈(\n)은 CSS 의 white-space: pre-line 이 줄로 보여 준다. 빈 글이면 띄우지 않는다.
  const hint = $('hint');
  const HINTS = {
    room: ['방향키·WASD 또는 바닥을 눌러 걸어 보세요', 'Use the arrow keys, WASD or tap the floor to walk'],
    near: ['E 또는 사진 더미를 눌러 보세요', 'Press E or tap the photo pile'],
    nearShelf: ['E 또는 책장을 눌러 보세요', 'Press E or tap the bookshelf'],
    nearDoor: ['E 또는 문을 눌러 다른 방으로', 'Press E or tap the door to visit other rooms'],
    sit: '', // 사진 더미 앞에서는 끌기 안내만 띄운다
    held: ['사진을 눌러 뒤집기\n두 번 눌러 영상 보기', 'Tap the photo to flip it\nDouble-tap to watch the video'],
    drag: '',
    shelf: ['앨범을 눌러 안을 보세요', 'Tap an album to look inside'],
    nearTree: ['E 또는 트리를 눌러 보세요', 'Press E or tap the tree'],
    tree: ['장식을 눌러 쪽지를 읽어 보세요', 'Tap an ornament to read a letter'],
    treeNote: '',
    globe: '', // 글로브는 끌기 안내만 띄운다
    perch: '',
  };
  // 트리 모드 안내에는 쪽지함의 개수가 붙는다 (자리가 없는 쪽지: tree.js 의 ctx.boxedNotes)
  // 값이 [한국어, 영어] 이면 지금 언어로 고른다
  const hintText = k => (Array.isArray(HINTS[k]) ? tr(...HINTS[k]) : HINTS[k] ?? '') + (k === 'tree' && ctx.boxedNotes > 0 ? tr(`\n쪽지함 ${ctx.boxedNotes}장은 상자를 눌러 열기`, `\nTap the box to open ${ctx.boxedNotes} more in the letter box`) : '');
  const seenHints = new Set();
  const setHint = k => {
    const t = hintText(k);
    if (hint.dataset.k === k && hint.textContent === t) return;
    const fresh = hint.dataset.k !== k;
    hint.dataset.k = k; hint.textContent = t;
    if (fresh) hint.classList.toggle('on', !!t && !seenHints.has(k));
    if (t && fresh) seenHints.add(k);
  };
  const refreshHint = () => { if (hint.dataset.k) setHint(hint.dataset.k); };
  const dismissHint = () => hint.classList.remove('on');
  ctx.on(root, 'pointerdown', dismissHint, { capture: true });
  ctx.on(window, 'keydown', e => { if (!e.repeat) dismissHint(); });

  // 끌기 안내: 화면 가운데에 아이콘과 글을 띄우고, 그 동작을 할 때까지(doneGuide) 둔다. 그 모드에 다시 들어오면 다시 띄운다.
  // 안내마다 모드가 있어, 그 모드를 떠나도 지운다 (syncUI). 끌기 안내는 바닥 안내 줄(HINTS)에 다시 쓰지 않는다.
  const ICONS = { // Pixelarticons 2.4.2 (MIT): move, arrows-horizontal, drag-and-drop
    move: 'M13 2h2v2h2v2h-4v5h5V7h2v2h2v2h2v2h-2v2h-2v2h-2v-4h-5v5h4v2h-2v2h-2v2h-2v-2H9v-2H7v-2h4v-5H6v4H4v-2H2v-2H0v-2h2V9h2V7h2v4h5V6H7V4h2V2h2V0h2v2Z',
    turn: 'M13 13v-2h10v2zm6 2v-2h2v2zm-2 2v-2h2v2zm2-6V9h2v2zM17 15V7h2v8zm-6-2v-2H1v2zm-6 2v-2H3v2zm2 2v-2H5v2zm-2-6V9H3v2zM7 15V7H5v8z',
    drop: 'M11 21H9v-2h2v2Zm10 0h-2v-2h2v2ZM9 19H7V9h2v10Zm10-4h-2v2h-2v2h-2v-6h6v2Zm0 4h-2v-2h2v2ZM5 17H3v-2h2v2Zm0-4H3v-2h2v2Zm16-2h-2V9h2v2ZM5 9H3V7h2v2Zm14 0H9V7h10v2ZM5 5H3V3h2v2Zm4 0H7V3h2v2Zm4 0h-2V3h2v2Zm4 0h-2V3h2v2Z',
  };
  const GUIDES = {
    sit: { mode: 'sit', icon: 'move', text: ['사진을 끌어서 옮겨 보세요', 'Drag the photos around'] },
    tree: { mode: 'tree', icon: 'turn', text: ['끌어서 트리를 돌려 보세요', 'Drag to turn the tree'] },
    globe: { mode: 'globe', icon: 'turn', text: ['끌어서 글로브를 돌려 보세요', 'Drag to turn the globe'] },
    treeDrop: { mode: 'tree', icon: 'drop', text: ['접은 쪽지를 트리 위로 끌어다 놓으세요', 'Drag the folded letter onto the tree'] },
  };
  const guideEl = $('guide');
  let guideKey = null;
  function hideGuide() { guideKey = null; guideEl.classList.remove('on'); }
  function showGuide(k) {
    const g = GUIDES[k];
    if (!g) return;
    $('guide-icon').innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="${ICONS[g.icon]}" fill="currentColor"/></svg>`;
    $('guide-text').textContent = tr(...g.text);
    guideKey = k; guideEl.dataset.k = k; guideEl.classList.add('on');
  }
  const doneGuide = k => { if (guideKey === k) hideGuide(); };
  ctx.onDispose(hideGuide);

  function syncUI() {
    if (guideKey && GUIDES[guideKey].mode !== ctx.mode) hideGuide();
    guideEl.classList.toggle('held', !!ctx.held); // 사진을 든 동안은 가운데의 사진을 가리지 않게 잠시 감춘다 (내려놓으면 다시 보인다)
    $('reels').hidden = ctx.mode !== 'sit'; // 쇼츠·롱폼 수는 사진 더미를 보는 동안만
    $('flip').hidden = !(ctx.mode === 'sit' && ctx.held);
    const isFan = c => c?.userData.reel.kind === 'fan';
    $('srclink').hidden = !(ctx.mode === 'sit' && ctx.held) || isFan(ctx.held);
    if (ctx.held && !isFan(ctx.held)) $('srclink').href = srcUrl(ctx.held.userData.reel);
    $('eject').hidden = true; $('ytlink').hidden = true; // 영사기를 걷어 내며 쓰지 않는다 (마크업은 heap-room.tsx)
    $('albumrow').hidden = ctx.mode !== 'sort';
    $('tree-write').hidden = ctx.mode !== 'tree'; // 쪽지 쓰기 (tree-write.js)
    root.dispatchEvent(new CustomEvent('heap:mode', { detail: ctx.mode })); // heap-room.tsx shows its 꾸미기 button in room mode only
  }

  ctx.toastTimer = 0;
  // 서버가 준 한국어 안내도 고른 언어로 바꿔 보인다 (lang.js 의 msg)
  function toast(t) { $('toast').textContent = msg(t); ctx.toastTimer = 2.2; }

  // 설정에서 언어를 바꾸면(방 위에 띄운 설정) 떠 있는 글을 다시 쓴다
  ctx.on(window, 'cmms:prefs', () => {
    renderMeta(); renderCreatorVisit(); refreshHint();
    $('phone-sub').textContent = tr('버블', 'Bubble');
    if (guideKey) $('guide-text').textContent = tr(...GUIDES[guideKey].text);
  });

  Object.assign(ctx, { setHint, refreshHint, syncUI, showGuide, doneGuide, toast, renderMeta, renderCreatorVisit, showName });
}

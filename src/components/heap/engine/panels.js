// 겹쳐 뜨는 창: 휴대폰, PC, 기념품, 달력, 문 앞 방 목록. 기능 가구를 눌렀을 때 하는 일.
import { thumbUrl } from './util.js';
import { el, link, shortUrl, bindOverlay } from './dom.js';
import { srcUrl, ksDay, seoulDay } from './format.js';
import { tr, onLanguage } from './lang.js';

export function setupPanels(ctx) {
  const { opts, creator, $, keepsakeLook, newestReel, toast, openMusic, ROOMS, roomId, onDispose } = ctx;

  const safeHref = u => (opts.isSafeLink(u) ? u : null); // 서버가 저장 전에 레이아웃 링크를 검사한다. 이것은 DOM 이 받는 값에 하는 같은 검사다

  // 링크 하나를 말풍선으로: 제목 붙은 링크, 또는 (L.email) 주소와 복사 버튼. 휴대폰의 대체 목록과 PC 창이 함께 쓴다.
  function linkBubble(L) {
    const b = el('div', 'bubble');
    if (L.email) {
      b.appendChild(el('small', null, L.title));
      const em = el('span', 'email', L.email); b.appendChild(em);
      const cp = el('button', 'copy', tr('주소 복사', 'Copy address')); cp.type = 'button';
      cp.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(L.email); cp.textContent = tr('복사했어요', 'Copied'); }
        catch { const s = getSelection(), rg = document.createRange(); rg.selectNodeContents(em); s.removeAllRanges(); s.addRange(rg); cp.textContent = tr('주소를 선택했어요', 'Address selected'); }
      });
      b.appendChild(cp);
    } else if (safeHref(L.url)) {
      b.appendChild(link(`${L.title} ↗`, L.url));
      b.appendChild(el('small', null, shortUrl(L.url)));
    } else b.appendChild(el('span', null, L.title));
    return b;
  }
  // creator.json 링크, 휴대폰에 있던 그대로: 안내 글, 링크들, 링크트리 전체 목록
  function legacyLinks(into) {
    if (creator.linksNote) into.appendChild(el('span', 'chip', creator.linksNote));
    for (const L of creator.links) into.appendChild(linkBubble(L));
    if (creator.linktree) { const lt = el('div', 'bubble'); lt.appendChild(link(`${creator.linktree.replace(/^https:\/\//, '')} ${tr('전체 보기', 'View all')} ↗`, creator.linktree)); into.appendChild(lt); }
  }
  const hasPc = () => ctx.build.items.some(it => it.fn?.kind === 'pc');
  ctx.phonePic = null; // { card, im }: 휴대폰이 그림을 보여 주는 카드. 나중에 더 선명한 단계가 오면 휴대폰에도 닿게 한다
  function showPhonePic() {
    const pic = ctx.phonePic.card.userData.img; // 캔버스(팬 그림, 잘린 단계) 또는 가까운 단계의 Image 그대로
    if (pic) ctx.phonePic.im.src = pic.toDataURL ? pic.toDataURL('image/jpeg', 0.8) : pic.src;
  }
  function openPhone() {
    // 오른쪽 아래 채팅 창이 있는 화면(opts.openChat): 휴대폰 화면을 띄우지 않고 채팅 창을 바로 편다.
    // 로그인 전이면 로그인 팝업을 띄운다 (opts.askSignIn)
    if (opts.openChat) { if (!opts.signedIn && opts.askSignIn) opts.askSignIn(); else opts.openChat(); return; }
    const feedEl = $('phone-feed'); feedEl.replaceChildren();
    const bb = el('div', 'bubble');
    bb.appendChild(el('small', null, tr('크리에이터와 1:1 대화', '1:1 chat with the creator')));
    const open = el('a', null, tr('버블 열기 →', 'Open Bubble →')); open.href = opts.bubbleHref;
    open.addEventListener('click', e => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      // 온보딩: 로그인 전이면 대화로 가지 않고 로그인 팝업을 띄운다 (opts.askSignIn)
      if (!opts.signedIn && opts.askSignIn) opts.askSignIn(); else opts.navigate(opts.bubbleHref);
    });
    bb.appendChild(open);
    feedEl.appendChild(bb);
    const curCard = ctx.held || ctx.loaded, cur = curCard?.userData.reel;
    ctx.phonePic = null;
    if (cur) {
      const b = el('div', 'bubble');
      b.appendChild(el('small', null, cur.kind === 'fan' ? `${tr('지금 보고 있는 팬 작품', 'Fan work you’re viewing')} · ${cur.by}` : tr('지금 보고 있는 사진', 'Photo you’re viewing')));
      const im = el('img'); im.crossOrigin = 'anonymous'; im.alt = ''; b.appendChild(im);
      ctx.phonePic = { card: curCard, im }; showPhonePic();
      b.appendChild(el('span', null, cur.title));
      if (cur.kind !== 'fan') b.appendChild(link(tr('원본 보기 ↗', 'View original ↗'), srcUrl(cur)));
      feedEl.appendChild(b);
    }
    if (!hasPc()) legacyLinks(feedEl);
    $('phone').hidden = false;
  }
  bindOverlay(ctx, 'phone', 'phone-close', { backdrop: true });

  // PC (fn.kind "pc" 가 달린 책상, 모니터, 노트북): 크리에이터의 링크. fn.links 가 주인의 목록이고, 없으면 creator.json 링크가 대신한다.
  // 마이페이지(settings/clipboard.css)와 같은 양식: 칸 제목과 굵은 밑줄, 그 아래 한 줄씩 이름(대문자) / 주소 / 흰 단추
  function pcCopyBtn(L, em) {
    const cp = el('button', 'pc-btn', tr('주소 복사', 'Copy address')); cp.type = 'button';
    cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(L.email); cp.textContent = tr('복사했어요', 'Copied'); }
      catch { const s = getSelection(), rg = document.createRange(); rg.selectNodeContents(em); s.removeAllRanges(); s.addRange(rg); cp.textContent = tr('선택했어요', 'Selected'); }
    });
    return cp;
  }
  function pcRow(L) {
    const row = el('div', 'pc-row');
    row.appendChild(el('span', 'pc-label', L.title));
    if (L.email) {
      const em = el('span', 'pc-value email', L.email); row.appendChild(em);
      row.appendChild(pcCopyBtn(L, em));
    } else if (safeHref(L.url)) {
      row.appendChild(el('span', 'pc-value', shortUrl(L.url)));
      const a = link(tr('열기 ↗', 'Open ↗'), L.url); a.className = 'pc-btn'; row.appendChild(a);
    }
    return row;
  }
  function openPc(fn) {
    const list = $('pc-list'); list.replaceChildren();
    const legacy = !Array.isArray(fn.links);
    const links = legacy ? (creator.links ?? []) : fn.links;
    if (legacy && creator.linksNote) list.appendChild(el('p', 'pc-empty', creator.linksNote));
    if (links.length || (legacy && creator.linktree)) {
      const sec = el('section', 'pc-section');
      sec.appendChild(el('h2', 'pc-head', 'LINKS'));
      for (const L of links) sec.appendChild(pcRow(L));
      if (legacy && creator.linktree) sec.appendChild(pcRow({ title: tr('전체 목록', 'All links'), url: creator.linktree }));
      list.appendChild(sec);
    } else list.appendChild(el('p', 'pc-empty', tr('아직 링크가 없어요.', 'No links yet.')));
    $('pc').hidden = false;
  }
  bindOverlay(ctx, 'pc', null, { backdrop: true }); // 닫기 단추 없이 창 바깥을 누르면 닫힌다
  // 링크를 연 것으로 센다: 창 안의 바깥 링크를 누르거나 가운데 단추로 열 때
  const countLinkClicks = e => { const a = e.target.closest?.('a[href]'); if (a && opts.isWebLink(a.href)) ctx.countOpen?.('link', a.getAttribute('href')); };
  for (const id of ['pc-list', 'ks-body']) { const box = $(id); ctx.on(box, 'click', countLinkClicks); ctx.on(box, 'auxclick', e => { if (e.button === 1) countLinkClicks(e); }); }

  // 기념품(액자 또는 선반 위 스탠드): 이름, 날짜, 설명, 원본 링크
  function openKeepsake(fn) {
    $('ks-title').textContent = fn.name;
    const body = $('ks-body'); body.replaceChildren();
    const look = keepsakeLook(fn);
    if (look.id) {
      const im = el('img', look.tall ? 'ks-pic tall' : 'ks-pic'); im.alt = '';
      const files = look.tall ? ['oardefault', 'hqdefault'] : ['hq720', 'mqdefault'];
      let n = 0;
      const next = () => { im.src = thumbUrl({ id: look.id }, files[n]); };
      im.addEventListener('load', () => { if (im.naturalWidth <= 120 && ++n < files.length) next(); }); // 없는 썸네일은 120px 자리 표시 그림이다
      im.addEventListener('error', () => { if (++n < files.length) next(); else im.remove(); });
      next(); body.appendChild(im);
    }
    if (fn.date) body.appendChild(el('div', 'ks-meta', ksDay(fn.date)));
    if (fn.caption) body.appendChild(el('p', 'ks-caption', fn.caption));
    if (fn.link && opts.isWebLink(fn.link)) {
      if (!look.id && look.host) body.appendChild(el('div', 'ks-meta', look.host));
      const a = link(tr('원본 보기', 'View original'), fn.link); a.className = 'btn'; body.appendChild(a);
    }
    $('keepsake').hidden = false;
  }
  bindOverlay(ctx, 'keepsake', 'ks-close', { backdrop: true });
  // 달력(책상 위): 오늘부터의 날짜를 가까운 순서로, 며칠 남았는지와 함께. 지난 날짜는 뺀다.
  function openCalendar(fn) {
    const body = $('cal-body'); body.replaceChildren();
    const today = seoulDay.format(new Date()), asDay = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
    const up = (fn.entries ?? []).filter(e => typeof e?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.label === 'string' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    for (const e of up) {
      const n = Math.round((asDay(e.date) - asDay(today)) / 864e5), row = el('div', 'cal-row');
      row.appendChild(el('b', null, ksDay(e.date)));
      row.appendChild(el('span', null, e.label));
      row.appendChild(el('small', null, n === 0 ? tr('오늘', 'Today') : n === 1 ? tr('내일', 'Tomorrow') : tr(`${n}일 뒤`, `In ${n} days`)));
      body.appendChild(row);
    }
    if (!up.length) body.appendChild(el('p', 'note', tr('예정된 날짜가 없어요.', 'No upcoming dates.')));
    $('calendar').hidden = false;
  }
  bindOverlay(ctx, 'calendar', 'cal-close', { backdrop: true });

  // TV(fn "latest"): 가장 최근 영상을 공식 플레이어로 바로 연다
  function watchLatest() {
    if (ctx.mode !== 'room') return;
    const reel = newestReel();
    if (!reel) { toast(tr('아직 올라온 영상이 없어요', 'No videos yet')); return; }
    ctx.openPlayer(reel);
  }
  const openSlot = slot => {
    const k = slot.fn.kind;
    if (k === 'tree') { ctx.openTree?.(slot.it, slot.group, slot); return; } // 쪽지 트리: 나중 모듈이 ctx.openTree(item, group, slot) 를 단다
    if (k === 'phone') { openPhone(); return; } // 휴대폰 가구 (fixtures.js)
    if (k === 'guestbook') { ctx.openGuestbook(); return; } // 방명록 가구 (fixtures.js)
    if (k === 'globe') { ctx.enterGlobe(); return; } // 스노우 글로브 소품 (fixtures.js, globe.js)
    if (k === 'pc') openPc(slot.fn); else if (k === 'keepsake') openKeepsake(slot.fn);
    else if (k === 'music') openMusic(slot.fn); else if (k === 'latest') watchLatest(); else if (k === 'calendar') openCalendar(slot.fn);
  };

  // 방 목록: 문 앞에서 다른 방을 보여 준다. 이동은 화면을 어둡게 한 뒤 고른 id 를 opts.onNavigate 에 넘긴다.
  // 방 카드 (Figma "방 이동" 템플릿): 위쪽에 방 사진(저녁 빛, r.shot), 방 이름, 소개, 단추(지금 있는 방 = CURRENT ROOM, 다른 방 = ENTER).
  // 방 이름과 소개는 크리에이터가 쓴 그대로 두고, 단추 글만 고른 언어로 쓴다
  // keepQuery: 언어를 바꿔 다시 쓸 때는 친 검색어를 그대로 둔다. 새로 열 때는 비운다
  function openRooms(keepQuery = false) {
    const list = $('roomlist'); list.innerHTML = '';
    if (!keepQuery) $('rooms-q').value = '';
    let anyChanged = false;
    // 지금 있는 방이 맨 앞 (템플릿 그대로), 나머지는 서버 순서
    for (const r of [...ROOMS].sort((a, b) => (b.id === roomId) - (a.id === roomId))) {
      const here = r.id === roomId;
      const card = el('article', here ? 'room-card here' : 'room-card');
      const pic = el('div', 'room-shot');
      if (r.shot) {
        const im = el('img'); im.alt = ''; im.decoding = 'async'; im.src = r.shot;
        im.addEventListener('error', () => im.remove()); // 사진이 없으면 체크무늬 자리만 남는다
        pic.appendChild(im);
      }
      card.appendChild(pic);
      const name = el('h3', 'room-name', r.name);
      if (r.changed === true && !here) { // 방문자가 마지막으로 다녀간 뒤 바뀐 방 (heap/repo.ts listChangedRoomSlugs). 로그인한 사람에게만 페이지가 보낸다
        const dot = el('span', 'dot'); dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', tr('다녀간 뒤 바뀐 방', 'Changed since your last visit')); name.appendChild(dot); anyChanged = true;
      }
      card.appendChild(name);
      card.appendChild(el('p', 'room-blurb', r.blurb || '-'));
      const b = el('button', here ? 'cb-btn on' : 'cb-btn', here ? tr('지금 있는 방', 'Current room') : tr('들어가기', 'Enter')); b.type = 'button'; b.disabled = here;
      b.setAttribute('aria-label', here ? tr(`${r.name}: 지금 있는 방`, `${r.name}: current room`) : tr(`${r.name} 방으로 들어가기`, `Enter ${r.name}`));
      b.addEventListener('click', () => jump(r.id));
      card.appendChild(b);
      card.dataset.name = foldName(r.name);
      list.appendChild(card);
    }
    $('rooms-legend').hidden = !anyChanged;
    filterRooms();
    $('rooms').hidden = false;
  }
  // 대소문자, 앞뒤 빈칸, 한글 조합 차이(NFC)를 무시하고 방 이름에 검색어가 들어 있는지 본다
  function foldName(s) { return String(s ?? '').normalize('NFC').trim().toLowerCase(); }
  function filterRooms() {
    const list = $('roomlist');
    const q = foldName($('rooms-q').value);
    let shown = 0;
    for (const card of list.querySelectorAll('.room-card')) {
      const hit = !q || card.dataset.name.includes(q);
      card.hidden = !hit; if (hit) shown++;
    }
    list.querySelector('.gb-empty')?.remove();
    if (!shown) list.appendChild(el('p', 'gb-empty', tr('찾는 방이 없어요.', 'No rooms match.')));
  }
  $('rooms-q').addEventListener('input', filterRooms);
  function jump(id) {
    $('rooms').hidden = true; $('fade').classList.add('on');
    setTimeout(() => { if (!ctx.disposed) opts.onNavigate(id); }, 380);
  }
  // 열린 채로 언어를 바꾸면 카드를 다시 쓴다
  onDispose(onLanguage(() => { if (!ctx.disposed && !$('rooms').hidden) openRooms(true); }));
  bindOverlay(ctx, 'rooms', 'rooms-close', { backdrop: true }); // 창 바깥을 누르면 닫힌다 (PC 와 같다)

  Object.assign(ctx, { showPhonePic, openRooms, openPhone, openSlot });
}

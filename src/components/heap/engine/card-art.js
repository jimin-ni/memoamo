// 카드 그림: 앞면, 뒷면, 팬 작품.
import * as THREE from 'three';
import { tr } from './lang.js';
import { mulberry32 } from './util.js';
import { paper, drawFit, NO_PHOTO, wrap, crayon, ring, makeCanvas } from './draw.js';
import { hasThumb, platformOf, PLATFORM_NAME } from './format.js';
import { MEMOAMO_MARK, MEMOAMO_WORD } from './memoamo-mark.js';

export function setupCardArt(ctx) {
  const { C, creator } = ctx;

  // 카드 그림: 쇼츠는 세로, 영상은 가로. 캔버스에 그리고 텍스처로 쓴다.
  // S 는 탁자 위 카드의 크기다 (예전 0.26 의 60%). 집어 든 카드는 화면 크기에 맞춰 다가오므로 S 와 관계없이 같은 크기로 보인다.
  // 영상 카드의 텍스처는 시안 px(PX 기준)의 LOW 배로 작게 그린다. 집어 들면 card-view.js 가 그 자리에 선명한 HTML 카드를 겹친다.
  const PX = 340, PXB = 220, S = 0.26 * 0.6, LOW = 0.5;
  const DIMS = {
    tall: { CW: 1, B: 0.06, PW: 0.88, PH: 0.88 * 16 / 9, STRIP: 0.30 },
    wide: { CW: 1.5, B: 0.05, PW: 1.4, PH: 1.4 * 9 / 16, STRIP: 0.27 },
  };
  for (const d of Object.values(DIMS)) { d.CH = d.B + d.PH + d.STRIP; d.w = d.CW * S; d.h = d.CH * S; d.geo = new THREE.PlaneGeometry(d.w, d.h); }

  // 붙여 넣은 게시물 카드(인스타그램·틱톡·X)의 색: 방 팔레트에서 플랫폼마다 하나씩 가져온다.
  const LINK_TONE = { instagram: 'accent', tiktok: 'olive', x: 'ink' };
  // 플랫폼 표시. 로고 파일을 쓰지 않고 선 몇 개로 그린다. col 은 선 색이다.
  function platformMark(g, platform, cx, cy, s, col) {
    g.save();
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(2, s * 0.1); g.lineCap = 'round'; g.lineJoin = 'round';
    if (platform === 'instagram') {
      const r = s * 0.3;
      g.beginPath(); g.roundRect(cx - s * 0.75, cy - s * 0.75, s * 1.5, s * 1.5, r); g.stroke();
      g.beginPath(); g.arc(cx, cy, s * 0.42, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx + s * 0.46, cy - s * 0.46, s * 0.1, 0, Math.PI * 2); g.fill();
    } else if (platform === 'tiktok') {
      g.beginPath(); g.arc(cx - s * 0.3, cy + s * 0.5, s * 0.3, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(cx, cy + s * 0.5); g.lineTo(cx, cy - s * 0.75); g.stroke();
      g.beginPath(); g.moveTo(cx, cy - s * 0.75); g.quadraticCurveTo(cx + s * 0.8, cy - s * 0.55, cx + s * 0.55, cy - s * 0.02); g.stroke();
    } else if (platform === 'x') {
      g.beginPath(); g.moveTo(cx - s * 0.6, cy - s * 0.6); g.lineTo(cx + s * 0.6, cy + s * 0.6); g.stroke();
      g.beginPath(); g.moveTo(cx + s * 0.6, cy - s * 0.6); g.lineTo(cx - s * 0.6, cy + s * 0.6); g.stroke();
    } else {
      g.beginPath(); g.moveTo(cx - s * 0.4, cy - s * 0.6); g.lineTo(cx + s * 0.65, cy); g.lineTo(cx - s * 0.4, cy + s * 0.6); g.closePath(); g.fill();
    }
    g.restore();
  }
  // 썸네일이 없는 카드의 사진 자리: 방 색으로 칠하고 플랫폼 표시와 이름을 올린다.
  function drawLinkFace(g, reel, x0, y0, w, h) {
    const platform = platformOf(reel);
    g.fillStyle = C[LINK_TONE[platform] || 'woodB'] || C.olive;
    g.fillRect(x0, y0, w, h);
    const ink = C.paper || '#F3EADB';
    platformMark(g, platform, x0 + w / 2, y0 + h * 0.42, Math.min(w, h) * 0.17, ink);
    g.save();
    g.fillStyle = ink; g.globalAlpha = 0.9; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 ${Math.round(Math.min(w, h) * 0.085)}px "IBM Plex Sans KR", system-ui, sans-serif`;
    g.fillText(PLATFORM_NAME[platform] || platform, x0 + w / 2, y0 + h * 0.68);
    g.restore();
  }

  // 영상 카드의 글꼴과 색 (시안 「폴라로이드 - 쇼츠·롱폼」 앞뒷면). 제목은 카페24 PRO Slim(Max, Fit), 본문은 Pretendard 다.
  // heap-room.tsx 가 루트에 붙인 next/font 의 CSS 변수에서 글꼴 이름을 읽는다. index.js 의 fontsReady 가 이 글꼴을 기다린다.
  const cssFont = (name, fallback) => getComputedStyle(ctx.root).getPropertyValue(name).trim() || fallback;
  const F = { pixel: cssFont('--font-title-max', 'sans-serif'), rounded: cssFont('--font-title-fit', 'sans-serif'), body: cssFont('--font-oc-body', 'system-ui, sans-serif'),
    spine: `${cssFont('--font-oswald', '')}, ${cssFont('--font-title-max', 'sans-serif')}`.replace(/^, /, '') }; // spine: 앨범 책장 이름표 (shelf.js)
  const INK = '#000000';
  // 시안 SVG 를 그대로 쓰는 방. 뒷면은 방 폴더의 SVG(시안의 뒷면 파일 그대로)를 그리고, 앞면은 흰 바탕에 조회수를 쉼표를 넣은 전체 수로 적는다.
  // 다른 방은 위 시안을 본뜬 그림(종이 바탕, MEMOAMO 로고, 크리에이터 이름, 방 소개, @핸들)이다.
  const SVG_ROOMS = new Set(['lovesoo']);
  const svgRoom = SVG_ROOMS.has(ctx.roomId);
  const BACK_SVG = svgRoom ? { tall: `${ctx.dataBase}${ctx.roomId}/polaroid-back-tall.svg`, wide: `${ctx.dataBase}${ctx.roomId}/polaroid-back-wide.svg` } : {};
  const backImg = {};
  // 앞면 제목 왼쪽의 유튜브 표시 그림 (시안 앞면에 든 그림 그대로)
  const YT_MARK = '/heap/card/youtube-mark.png';
  // index.js 가 글꼴과 함께 기다린다: 더미를 짓기 전에 뒷면 그림과 유튜브 표시가 와 있어야 한다. 뒷면을 받지 못하면 그 방도 본뜬 뒷면을 그린다.
  const artReady = Promise.all(Object.entries({ ...BACK_SVG, yt: YT_MARK }).map(([k, src]) => new Promise(done => {
    const im = new Image();
    im.onload = () => { backImg[k] = im; done(); }; im.onerror = () => done();
    im.src = src;
    ctx.onDispose(() => { im.onload = im.onerror = null; });
  })));
  const kindOf = reel => (reel.wide ? 'wide' : 'tall');
  // 카드 앞면의 조회수 글자
  const viewsText = reel => (svgRoom && Number.isFinite(reel.viewCount) ? reel.viewCount.toLocaleString('en-US') : reel.views);
  // 카드 바탕. 시안 방은 흰 종이, 다른 방은 낡은 종이다.
  const paperColour = age => (svgRoom ? '#ffffff' : `hsl(40, ${30 + age * 22}%, ${93 - age * 8}%)`);
  function ground(g, W, H, r, age) {
    if (svgRoom) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); } else paper(g, W, H, r, age);
  }
  // 픽셀 아이콘 (Pixelarticons 모양). path 는 시안 SVG 의 것을 그대로 옮겼고, o 는 그 path 의 왼쪽 위, w·h 는 크기다.
  const ICON = {
    calendar: { o: [32.125, 602.917], w: 12.75, h: 14.167, d: 'M33.5417 604.333H43.4583V605.75H33.5417V604.333ZM33.5417 615.667H43.4583V617.083H33.5417V615.667ZM32.125 608.583H33.5417V615.667H32.125V608.583ZM32.125 605.75H33.5417V607.167H32.125V605.75ZM43.4583 605.75H44.875V607.167H43.4583V605.75ZM43.4583 608.583H44.875V615.667H43.4583V608.583ZM32.125 607.167H44.875V608.583H32.125V607.167ZM40.625 602.917H42.0417V604.333H40.625V602.917ZM34.9583 602.917H36.375V604.333H34.9583V602.917ZM34.9583 610H36.375V611.417H34.9583V610ZM34.9583 612.833H36.375V614.25H34.9583V612.833ZM37.7917 610H39.2083V611.417H37.7917V610ZM37.7917 612.833H39.2083V614.25H37.7917V612.833ZM40.625 610H42.0417V611.417H40.625V610Z' },
    eye: { o: [30, 625.333], w: 17, h: 11.333, d: 'M41.3333 636.667H35.6667V635.25H41.3333V636.667ZM35.6667 635.25H32.8333V633.833H35.6667V635.25ZM44.1667 635.25H41.3333V633.833H44.1667V635.25ZM32.8333 633.833H31.4167V632.417H32.8333V633.833ZM39.9167 629.583H38.5V631H39.9167V629.583ZM39.9167 629.583H41.3333V632.417H39.9167V633.833H37.0833V632.417H35.6667V629.583H37.0833V628.167H39.9167V629.583ZM45.5833 633.833H44.1667V632.417H45.5833V633.833ZM31.4167 632.417H30V629.583H31.4167V632.417ZM47 632.417H45.5833V629.583H47V632.417ZM32.8333 629.583H31.4167V628.167H32.8333V629.583ZM45.5833 629.583H44.1667V628.167H45.5833V629.583ZM35.6667 628.167H32.8333V626.75H35.6667V628.167ZM44.1667 628.167H41.3333V626.75H44.1667V628.167ZM41.3333 626.75H35.6667V625.333H41.3333V626.75Z' },
    link: { o: [253, 564], w: 36, h: 36, d: 'M269 568H253V572H269V568ZM257 572H253V596H257V572ZM285 596H253V600H285V596ZM285 584H281V596H285V584ZM269 584H265V588H269V584ZM273 580H269V584H273V580ZM277 576H273V580H277V576ZM281 572H277V576H281V572ZM285 568H281V572H285V568ZM289 564H285V580H289V564ZM289 564H273V568H289V564Z' },
  };
  for (const I of Object.values(ICON)) I.p = new Path2D(I.d);
  // 아이콘을 왼쪽 x, 가운데 높이 cy 에 그린다
  function icon(g, k, x, cy) {
    const I = ICON[k];
    g.save(); g.translate(x - I.o[0], cy - I.h / 2 - I.o[1]); g.fillStyle = INK; g.fill(I.p); g.restore();
  }
  // 한 줄에 넣는다: 글자 크기를 size 에서 min 까지 줄여 보고, 그래도 넘치면 끝을 "…" 로 자른다. g.font 는 고른 크기로 남는다.
  function fitLine(g, text, maxW, font, size, min = size) {
    g.font = font(size);
    while (size > min && g.measureText(text).width > maxW) g.font = font(--size);
    if (g.measureText(text).width <= maxW) return text;
    const ch = Array.from(text);
    while (ch.length && g.measureText(ch.join('') + '…').width > maxW) ch.pop();
    return ch.join('') + '…';
  }

  // 앞면의 자리: 사진, 그 아래 띠에 플랫폼 표시와 제목(카페24 PRO Slim Max), 달력과 날짜, 눈과 조회수. 텍스처(drawCard)와 집어 든 HTML 카드(card-view.js)가 함께 쓴다.
  // PX(340) 가 시안의 쇼츠 폭과 같아서 시안의 px 를 그대로 쓴다 (롱폼 510 = 1.5 × PX). 롱폼 앞면은 띠의 줄들이 쇼츠보다 왼쪽 9, 위 275 에 있다.
  // mark: 플랫폼 표시 상자 · title.size, title.text: 한 줄에 맞춘 글자 크기와 글 · rows: 아이콘(k)의 왼쪽 ix 와 가운데 높이 icy, 글의 왼쪽 tx 와 가운데 높이 cy
  const PHOTO = { tall: { x: 21, y: 20, w: 299, h: 532 }, wide: { x: 17, y: 17, w: 476, h: 268 } };
  const ROW_FONT = `400 15.5px ${F.body}`;
  const measure = makeCanvas(1, 1).getContext('2d');
  function frontSpec(reel) {
    const d = reel.wide ? DIMS.wide : DIMS.tall;
    const W = Math.round(d.CW * PX), H = Math.round(d.CH * PX);
    const dx = reel.wide ? -9 : 0, dy = reel.wide ? -275 : 0, tx = 62 + dx, ph = PHOTO[kindOf(reel)];
    const text = fitLine(measure, reel.title || '', W - tx - ph.x, s => `${s}px ${F.pixel}`, 22, 16);
    const size = parseFloat(measure.font);
    const rows = [['calendar', 610, 610.9, reel.published], ['eye', 631, 632.2, viewsText(reel)]]
      .map(([k, icy, cy, t]) => ({ k, ix: ICON[k].o[0] + dx, icy: icy + dy, tx, cy: cy + dy, text: t || '' }))
      .filter(row => row.text);
    return { W, H, photo: { ...ph }, mark: { x: 18 + dx, y: 565 + dy, w: 41, h: 35 }, title: { x: tx, cy: 582.5 + dy, size, text }, rows, rowFont: ROW_FONT, paper: paperColour(reel.age) }; // 사진 위에는 빛바램 색을 덮지 않는다: 썸네일은 바꾸지 않고 보인다 (유튜브 Developer Policies guide). 오래됨은 종이 색으로만
  }
  // 플랫폼 표시: 유튜브는 시안의 그림, 다른 플랫폼은 선으로 그린 표시다
  function drawMark(g, reel, { x, y, w, h }) {
    const platform = platformOf(reel);
    if (platform === 'youtube' && backImg.yt) g.drawImage(backImg.yt, x, y, w, h);
    else platformMark(g, platform, x + w / 2, y + h / 2, 13, INK);
  }
  // 뒷면 오른쪽 아래의 링크 아이콘 자리 (아이콘의 왼쪽 x, 가운데 높이 cy)
  const backLink = wide => ({ ...(wide ? { x: 431, cy: 326 } : { x: 274, cy: 579 }), size: ICON.link.w });

  // 앞면 텍스처. 카드 자신의 캔버스를 넘기면 그 자리에서 다시 그린다. 시드가 같아 틀과 글씨는 그대로이고 사진만 바뀐다.
  // k: 시안 px 의 몇 배로 그릴지. 더미에서는 LOW, 집어 든 카드는 화면 크기만큼 (thumbs.js 의 sharpen)
  function drawCard(reel, img, c = document.createElement('canvas'), k = LOW) {
    const r = mulberry32(reel.seed), sp = frontSpec(reel), { W, H } = sp, { x: x0, y: y0, w, h } = sp.photo;
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    ground(g, W, H, r, reel.age);
    const link = !hasThumb(reel); // 붙여 넣은 게시물 카드: 썸네일이 없어 플랫폼 표시로 그린다
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    if (link) drawLinkFace(g, reel, x0, y0, w, h);
    else if (img) drawFit(g, img, x0, y0, w, h, true);
    else { g.fillStyle = NO_PHOTO; g.fillRect(x0, y0, w, h); }
    g.restore();
    drawMark(g, reel, sp.mark);
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `${sp.title.size}px ${F.pixel}`;
    g.fillText(sp.title.text, sp.title.x, sp.title.cy);
    g.font = ROW_FONT;
    for (const row of sp.rows) { icon(g, row.k, row.ix, row.icy); g.fillText(row.text, row.tx, row.cy); }
    return c;
  }

  // 뒷면: 왼쪽 위에 MEMOAMO 로고, 그 오른쪽에 크리에이터 이름(Oswald), 방 소개와 @핸들(흐리게). 오른쪽 아래에 원본으로 가는 링크 아이콘.
  // 시안의 px 로 그리고 k 배 크기의 캔버스에 담는다: 더미의 텍스처는 LOW, 집어 든 HTML 카드는 더 크게. 팬 작품의 뒷면은 여전히 PXB 다.
  // 시안 방은 시안의 뒷면 SVG 를 그대로 그린다. 롱폼 뒷면은 쇼츠 뒷면의 로고와 글을 오른쪽 13, 위 26 옮긴 자리다.
  const LOGO = [new Path2D(MEMOAMO_MARK), new Path2D(MEMOAMO_WORD)];
  function drawBack(reel, k = LOW) {
    const d = reel.wide ? DIMS.wide : DIMS.tall, r = mulberry32(reel.seed + 7);
    const W = Math.round(d.CW * PX), H = Math.round(d.CH * PX);
    const c = makeCanvas(Math.round(W * k), Math.round(H * k));
    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    const svg = backImg[kindOf(reel)];
    if (svg) { ground(g, W, H, r, 0); g.drawImage(svg, 0, 0, W, H); return c; }
    paper(g, W, H, r, reel.age * 0.6);
    const dx = reel.wide ? 13 : 0, dy = reel.wide ? -26 : 0, tx = 168.5 + dx, maxW = W - tx - 31 - dx;
    g.save();
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.save(); g.translate(dx, dy); for (const p of LOGO) g.fill(p); g.restore();
    const name = (creator.name || reel.channel || '').trim();
    const blurb = ctx.ROOMS?.find(x => x.id === ctx.roomId)?.blurb || '';
    const handle = reel.handle || PLATFORM_NAME[platformOf(reel)] || '';
    g.fillText(fitLine(g, name, maxW, s => `400 ${s}px ${F.spine}`, 14, 10), tx - 0.5, 70 + dy);
    const small = s => `400 ${s}px ${F.body}`;
    g.globalAlpha = 0.5;
    g.fillText(fitLine(g, blurb, maxW, small, 9.5), tx, 79.4 + dy);
    g.fillText(fitLine(g, handle, maxW, small, 9.5), tx, 112 + dy);
    g.globalAlpha = 1;
    const ln = backLink(reel.wide);
    icon(g, 'link', ln.x, ln.cy);
    g.restore();
    return c;
  }

  function drawFanFront(p) {
    const d = DIMS.tall, r = mulberry32(p.seed);
    const W = Math.round(d.CW * PX), H = Math.round(d.CH * PX);
    const c = makeCanvas(W, H);
    const g = c.getContext('2d');
    paper(g, W, H, r, 0);
    const x0 = d.B * PX, y0 = d.B * PX, w = d.PW * PX, h = d.PH * PX, cx = x0 + w / 2, cy = y0 + h * 0.42, s = w * 0.36;
    g.fillStyle = '#fbf5e8'; g.fillRect(x0, y0, w, h);
    for (let i = 0; i < 18; i++) crayon(g, [[x0 + r() * w, y0 + h * 0.85 + r() * h * 0.12], [x0 + r() * w, y0 + h * 0.85 + r() * h * 0.12]], '#9fbf7a', 6, r);
    const M = p.motif;
    if (M === 'heart') {
      const pts = Array.from({ length: 30 }, (_, i) => { const t = i / 30 * Math.PI * 2; return [cx + s * 0.06 * 16 * Math.sin(t) ** 3, cy - s * 0.06 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
      crayon(g, pts, '#d9534f', 9, r, true);
      for (let i = 0; i < 40; i++) { const [a, b] = pts[Math.floor(r() * pts.length)]; crayon(g, [[a, b], [cx + (a - cx) * 0.2, cy + (b - cy) * 0.2]], '#e8837f', 7, r); }
    } else if (M === 'magnet') {
      crayon(g, [[cx - s, cy - s * 0.6], [cx + s, cy - s * 0.6], [cx + s, cy + s * 0.6], [cx - s, cy + s * 0.6]], C.accent, 10, r, true);
      g.fillStyle = C.accent; g.font = `${Math.round(s * 0.42)}px "Nanum Pen Script", cursive`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(creator.name, cx, cy);
      crayon(g, [[cx - s * 0.9, cy - s * 0.85], [cx + s * 0.9, cy - s * 0.85]], '#888', 5, r);
    } else if (M === 'face') {
      crayon(g, ring(cx, cy, s * 0.75, s * 0.85), '#e0a37a', 8, r, true);
      crayon(g, ring(cx, cy - s * 0.35, s * 0.85, s * 0.55, 16, a => (Math.sin(a) < 0 ? 1 : 0.2)), '#4a3328', 12, r);
      crayon(g, [[cx - s * 0.3, cy], [cx - s * 0.22, cy]], '#333', 8, r); crayon(g, [[cx + s * 0.22, cy], [cx + s * 0.3, cy]], '#333', 8, r);
      crayon(g, [[cx - s * 0.25, cy + s * 0.3], [cx, cy + s * 0.42], [cx + s * 0.25, cy + s * 0.3]], '#c0392b', 6, r);
    } else if (M === 'block' || M === 'creeper') {
      const col = M === 'creeper' ? '#5aa64a' : '#c79a4a';
      crayon(g, [[cx - s * 0.8, cy - s * 0.8], [cx + s * 0.8, cy - s * 0.8], [cx + s * 0.8, cy + s * 0.8], [cx - s * 0.8, cy + s * 0.8]], col, 10, r, true);
      for (let i = 0; i < 30; i++) { const y = cy - s * 0.75 + i * s * 0.05; crayon(g, [[cx - s * 0.75, y], [cx + s * 0.75, y]], col, 6, r); }
      if (M === 'creeper') for (const [a, b, ww, hh] of [[-0.5, -0.4, 0.3, 0.3], [0.2, -0.4, 0.3, 0.3], [-0.15, 0, 0.3, 0.45], [-0.35, 0.2, 0.2, 0.4], [0.15, 0.2, 0.2, 0.4]]) { g.fillStyle = '#222'; g.fillRect(cx + a * s, cy + b * s, ww * s, hh * s); }
      else { g.fillStyle = '#fff'; g.font = `${Math.round(s * 0.9)}px "Nanum Pen Script", cursive`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', cx, cy); }
    } else {
      crayon(g, [[cx, cy - s], [cx + s * 0.8, cy - s * 0.2], [cx, cy + s], [cx - s * 0.8, cy - s * 0.2]], '#4fb3c9', 10, r, true);
      crayon(g, [[cx - s * 0.8, cy - s * 0.2], [cx + s * 0.8, cy - s * 0.2]], '#4fb3c9', 6, r);
    }
    g.fillStyle = 'rgba(86,83,68,0.85)'; g.font = `${Math.round(PX * 0.07)}px "Nanum Pen Script", cursive`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(`${creator.name} ♥`, cx, y0 + h * 0.82);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    const sy = (d.B + d.PH) * PX;
    g.fillStyle = 'rgba(86, 83, 68, 0.95)'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.font = `${Math.round(PX * 0.085)}px "Nanum Pen Script", cursive`;
    wrap(g, p.caption, W * 0.84).slice(0, 2).forEach((l, i) => g.fillText(l, W * 0.08, sy + d.STRIP * PX * 0.12 + i * PX * 0.09));
    return c;
  }
  function drawFanBack(p) {
    const d = DIMS.tall, r = mulberry32(p.seed + 7);
    const W = Math.round(d.CW * PXB), H = Math.round(d.CH * PXB);
    const c = makeCanvas(W, H);
    const g = c.getContext('2d');
    paper(g, W, H, r, 0);
    const pad = W * 0.09; g.textBaseline = 'top';
    g.fillStyle = C.accent; g.font = `${Math.round(PXB * 0.1)}px "Nanum Pen Script", cursive`; g.fillText(tr('팬 작품', 'Fan work'), pad, pad);
    g.fillStyle = 'rgba(86, 83, 68, 0.95)'; g.font = `${Math.round(PXB * 0.095)}px "Nanum Pen Script", cursive`;
    let y = pad + PXB * 0.16;
    for (const l of [`${tr('보낸 사람', 'From')} · ${p.by}`, p.date, ...wrap(g, p.caption, W - pad * 2)]) { g.fillText(l, pad, y); y += PXB * 0.1; }
    return c;
  }

  Object.assign(ctx, { DIMS, CARD_FONT: F, cardArtReady: artReady, cardIcon: ICON, INK, BACK_SVG, YT_MARK, frontSpec, backLink, drawMark, drawLinkFace, drawFanFront, drawCard, drawFanBack, drawBack });
}

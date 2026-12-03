// [시안, 개발 서버에서만] 좌식 탁자를 실제 비율로: ?table=a | b | c
// 지금의 탁자(2.6 x 1.8, 높이 0.56)는 Kenney 커피 탁자를 두 배로 늘린 것이라 침대 둘만큼 넓다. 방의 다른 가구(소파 1.96, 앉는 높이 0.46)와 같은 자로,
// 폭 1.7 (Yoon, 2026-12-03) 세 가지를 짓는다. 탁자 위의 영사기, 휴대폰, 머그는 뺀다.
// 방석에 앉으면 카메라는 더미 위 44 도쯤에서 윗판을 내려다본다 (loop.js 의 SIT_CAM): 다리는 거의 안 보이고 윗판이 화면을 채운다.
// 그래서 세 시안 모두 윗판의 짜임을 보이게 한다.
//   a 좌탁 1.7 x 0.9 x 0.36: 판재 넷을 이은 윗판(이음 틈이 보인다)과 양 끝을 가로지르는 마구리 판, 안으로 들인 다리와 띠장
//   b 커피 탁자 1.7 x 0.85 x 0.42: 짙은 테두리 틀 안에 밝은 판이 한 단 내려앉은 윗판, 바깥으로 벌어진 다리, 아래 살 선반
//   c 타원 찻상 1.7 x 1.0 x 0.38: 양 끝이 둥근 윗판 밑에 짙은 테 한 단, 다리 넷과 띠장
// 이 파일과 이를 부르는 자리는 시안을 고른 뒤 지운다.
import * as THREE from 'three';
import { chamferBox, mergeFlat } from './chamfer.js';
import { tone } from './palette.js';

const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search).get('table') : null;
export const TABLE_MOCK = ['a', 'b', 'c'].includes(q) ? q : null;

const DIMS = { a: { w: 1.7, d: 0.9, top: 0.36 }, b: { w: 1.7, d: 0.85, top: 0.42 }, c: { w: 1.7, d: 1.0, top: 0.38 } };
const OLD = { hx: 1.3, hz: 0.9, top: 0.56 };
const DROP = new Set(['projector', 'phone']); // 탁자 위에서 빼는 것
export const mockDims = () => DIMS[TABLE_MOCK];
/** 방석까지의 거리 (탁자 가운데에서 앞으로) */
export const mockSeat = () => DIMS[TABLE_MOCK].d / 2 + 0.45;

/** 서버 표 대신 쓸 바닥 크기 (회전 포함) */
export function mockExtents(item, orig) {
  if (item?.type !== 'lowTable') return orig(item);
  const { w, d } = DIMS[TABLE_MOCK], a = THREE.MathUtils.degToRad(item.rot || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { hx: (w * c + d * s) / 2, hz: (w * s + d * c) / 2 };
}

/** 탁자 위에 놓인 것(더미, 글로브 …)을 새 윗판 위 같은 비율 자리로 옮기고, 영사기와 휴대폰은 뺀다. 원본 목록은 건드리지 않는다 */
export function mockLayout(items) {
  const { w, d, top } = DIMS[TABLE_MOCK], out = items.map(it => ({ ...it })), gone = new Set();
  for (const t of out.filter(it => it.type === 'lowTable')) {
    const a = THREE.MathUtils.degToRad(t.rot || 0), cos = Math.cos(a), sin = Math.sin(a);
    for (const it of out) {
      if (it === t || Math.abs((it.y || 0) - OLD.top) > 0.04) continue;
      const dx = it.x - t.x, dz = it.z - t.z, lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      if (Math.abs(lx) > OLD.hx || Math.abs(lz) > OLD.hz) continue;
      if (DROP.has(it.type)) { gone.add(it); continue; }
      const nx = lx * (w / 2 - 0.16) / OLD.hx, nz = lz * (d / 2 - 0.12) / OLD.hz;
      it.x = t.x + nx * cos + nz * sin; it.z = t.z - nx * sin + nz * cos; it.y = top;
    }
  }
  return out.filter(it => !gone.has(it));
}

// 네 모 기둥이 위로 갈수록 굵어지거나 가늘어진다. 밑면은 바닥에 닿아 보이지 않으니 없앤다
const leg = (rTop, rBot, h, sides = 4) => {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, sides, 1, true);
  if (sides === 4) g.rotateY(Math.PI / 4);
  return g;
};
// 양 끝이 반원인 판 (x 로 긴 타원 꼴). 위가 y=0, 두께 t 만큼 아래로
function stadium(w, d, t, seg = 7) {
  const r = d / 2, L = w / 2 - r, s = new THREE.Shape();
  s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-L, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: seg });
  g.rotateX(Math.PI / 2); // 모양의 y 가 z 로, 두께는 아래로
  return g;
}

/** g 에 시안 탁자를 짓는다. 러그, 방석도 새 크기에 맞춘다. 돌려주는 값은 BUILD.lowTable 과 같다 */
export function buildMockTable(ctx, g, it, build) {
  const { C } = ctx, { w, d, top } = DIMS[TABLE_MOCK];
  const wood = tone(C, 'woodB'), dark = tone(C, 'woodDark');
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  ctx.fitModel(g, build, 'rugRectangle', { z: 0.25, y: 0.004, w: w + 1.1, h: 0.02, d: d + 1.4, rug: true, as: { carpet: 'carpetWhite', carpetDarker: 'carpet' } });
  ctx.fitModel(g, build, 'pillow', { z: mockSeat(), w: 0.6, h: 0.09, d: 0.6, lay: true });

  if (TABLE_MOCK === 'a') {
    // 윗판: 긴 판재 넷 (사이 틈 4 mm, 틈 밑은 짙은 판이 받쳐 틈이 어둡게 읽힌다), 양 끝 마구리 판이 판재 끝을 덮는다
    const t = 0.045, end = 0.11, gap = 0.004, n = 4, pw = (d - gap * (n - 1)) / n, inner = w - 2 * end;
    const planks = [];
    for (let k = 0; k < n; k++) planks.push({ geo: chamferBox(inner, t, pw, 0.006), y: top - t / 2, z: -d / 2 + pw / 2 + k * (pw + gap) });
    for (const sx of [-1, 1]) planks.push({ geo: chamferBox(end, t + 0.006, d + 0.02, 0.008), x: sx * (w / 2 - end / 2), y: top - t / 2 + 0.003 });
    add(mergeFlat(planks), wood);
    const legH = top - t, ix = w / 2 - 0.16, iz = d / 2 - 0.1, parts = [{ geo: new THREE.BoxGeometry(inner - 0.02, 0.012, d - 0.04), y: top - t - 0.004 }];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: leg(0.034, 0.024, legH), x: sx * ix, y: legH / 2, z: sz * iz });
    for (const sz of [-1, 1]) parts.push({ geo: chamferBox(2 * ix, 0.07, 0.024, 0.006), y: legH - 0.04, z: sz * iz });
    for (const sx of [-1, 1]) parts.push({ geo: chamferBox(0.024, 0.07, 2 * iz, 0.006), x: sx * ix, y: legH - 0.04 });
    add(mergeFlat(parts), dark);
  } else if (TABLE_MOCK === 'b') {
    // 윗판: 짙은 틀(폭 0.08) 안에 밝은 판이 4 mm 내려앉는다
    const t = 0.04, f = 0.08, frame = [];
    for (const sz of [-1, 1]) frame.push({ geo: chamferBox(w, t, f, 0.008), y: top - t / 2, z: sz * (d / 2 - f / 2) });
    for (const sx of [-1, 1]) frame.push({ geo: chamferBox(f, t, d - 2 * f, 0.008), x: sx * (w / 2 - f / 2), y: top - t / 2 });
    const legH = top - t, ix = w / 2 - 0.2, iz = d / 2 - 0.14, splay = 0.13;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) frame.push({ geo: leg(0.026, 0.014, legH + 0.02, 6), x: sx * (ix + 0.02), y: legH / 2, z: sz * (iz + 0.015), rz: -sx * splay, rx: sz * splay * 0.7 });
    add(mergeFlat(frame), dark);
    const panel = [{ geo: new THREE.BoxGeometry(w - 2 * f, t - 0.004, d - 2 * f), y: top - t / 2 - 0.002 }];
    for (let k = 0; k < 6; k++) panel.push({ geo: chamferBox(2 * ix - 0.04, 0.018, 0.07, 0.005), y: 0.14, z: (k - 2.5) * 0.095 });
    add(mergeFlat(panel), wood);
    const rails = [];
    for (const sx of [-1, 1]) rails.push({ geo: chamferBox(0.03, 0.03, 0.6, 0.006), x: sx * (ix - 0.04), y: 0.12 });
    add(mergeFlat(rails), dark);
  } else {
    const t = 0.04, legH = top - t - 0.03;
    const topGeo = stadium(w, d, t); topGeo.translate(0, top, 0);
    add(topGeo, wood);
    const rim = stadium(w - 0.06, d - 0.06, 0.03); rim.translate(0, top - t, 0); // 윗판 밑 짙은 테: 옆에서 윗판 아래 짙은 줄로 읽힌다
    const ix = w / 2 - 0.3, iz = d / 2 - 0.17, parts = [{ geo: rim }];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: leg(0.03, 0.022, legH, 6), x: sx * ix, y: legH / 2, z: sz * iz });
    parts.push({ geo: chamferBox(2 * ix, 0.03, 0.03, 0.006), y: 0.1 });
    for (const sx of [-1, 1]) parts.push({ geo: chamferBox(0.03, 0.03, 2 * iz, 0.006), x: sx * ix, y: 0.1 });
    add(mergeFlat(parts), dark);
  }
  return { hw: w / 2 + 0.25, hd: d / 2 + 0.25 };
}

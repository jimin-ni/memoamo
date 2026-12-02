// [시안, 개발 서버에서만] 좌식 탁자를 실제 비율로: ?table=a | b | c
// 지금의 탁자(2.6 x 1.8, 높이 0.56)는 Kenney 커피 탁자를 두 배로 늘린 것이라 침대 둘만큼 넓다. 방의 다른 가구(소파 1.96, 앉는 높이 0.46,
// Kenney 커피 탁자 1.32 x 0.8 x 0.46)와 같은 자로 세 가지를 짓는다. 이 파일과 이를 부르는 자리는 시안을 고른 뒤 지운다.
//   a 좌탁: 두꺼운 윗판에 짙은 테두리 띠, 안으로 들인 다리가 조금 벌어진다, 다리 사이 띠장
//   b 커피 탁자: 모서리를 크게 깎은 윗판, 바깥으로 벌어진 가는 다리, 아래 살 선반
//   c 둥근 찻상: 열두 모 윗판에 포인트 색 테, 다리 넷과 아래 X 자 버팀
import * as THREE from 'three';
import { chamferBox, mergeFlat } from './chamfer.js';
import { tone } from './palette.js';

const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search).get('table') : null;
export const TABLE_MOCK = ['a', 'b', 'c'].includes(q) ? q : null;

const DIMS = { a: { w: 1.2, d: 0.72, top: 0.38 }, b: { w: 1.3, d: 0.7, top: 0.42 }, c: { w: 1.0, d: 1.0, top: 0.4 } };
const OLD = { hx: 1.3, hz: 0.9, top: 0.56 };
export const mockDims = () => DIMS[TABLE_MOCK];
/** 방석까지의 거리 (탁자 가운데에서 앞으로) */
export const mockSeat = () => DIMS[TABLE_MOCK].d / 2 + 0.45;

/** 서버 표 대신 쓸 바닥 크기 (회전 포함) */
export function mockExtents(item, orig) {
  if (item?.type !== 'lowTable') return orig(item);
  const { w, d } = DIMS[TABLE_MOCK], a = THREE.MathUtils.degToRad(item.rot || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { hx: (w * c + d * s) / 2, hz: (w * s + d * c) / 2 };
}

/** 탁자 위에 놓인 것(더미, 글로브, 휴대폰 …)을 새 윗판 위 같은 비율 자리로 옮긴다. 원본 목록은 건드리지 않는다 */
export function mockLayout(items) {
  const { w, d, top } = DIMS[TABLE_MOCK], out = items.map(it => ({ ...it }));
  for (const t of out.filter(it => it.type === 'lowTable')) {
    const a = THREE.MathUtils.degToRad(t.rot || 0), cos = Math.cos(a), sin = Math.sin(a);
    for (const it of out) {
      if (it === t || Math.abs((it.y || 0) - OLD.top) > 0.04) continue;
      const dx = it.x - t.x, dz = it.z - t.z, lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      if (Math.abs(lx) > OLD.hx || Math.abs(lz) > OLD.hz) continue;
      const nx = lx * (w / 2 - 0.12) / OLD.hx, nz = lz * (d / 2 - 0.1) / OLD.hz;
      it.x = t.x + nx * cos + nz * sin; it.z = t.z - nx * sin + nz * cos; it.y = top;
    }
  }
  return out;
}

// 네 모 기둥이 위로 갈수록 굵어지거나 가늘어진다 (CylinderGeometry 네 모를 45 도 돌림). 밑면은 바닥에 닿아 보이지 않으니 없앤다
const leg = (rTop, rBot, h, sides = 4) => {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, sides, 1, true);
  if (sides === 4) g.rotateY(Math.PI / 4);
  return g;
};

/** g 에 시안 탁자를 짓는다. 러그, 방석, 머그도 새 크기에 맞춘다. 돌려주는 값은 BUILD.lowTable 과 같다 */
export function buildMockTable(ctx, g, it, build) {
  const { C } = ctx, { w, d, top } = DIMS[TABLE_MOCK];
  const wood = tone(C, 'woodB'), dark = tone(C, 'woodDark'), accent = tone(C, 'accent');
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  ctx.fitModel(g, build, 'rugRectangle', { z: 0.25, y: 0.004, w: w + 1.3, h: 0.02, d: d + 1.4, rug: true, as: { carpet: 'carpetWhite', carpetDarker: 'carpet' } });
  ctx.fitModel(g, build, 'pillow', { z: mockSeat(), w: 0.6, h: 0.09, d: 0.6, lay: true });

  if (TABLE_MOCK === 'a') {
    const t = 0.05, band = 0.022, legH = top - t - band, ix = w / 2 - 0.11, iz = d / 2 - 0.1, splay = 0.08;
    add(chamferBox(w, t, d, 0.014), wood).position.y = top - t / 2;
    // 테두리 띠: 윗판 밑에 조금 작은 짙은 판. 옆에서 보면 윗판 아래 짙은 줄이 한 번 돈다
    const parts = [{ geo: chamferBox(w - 0.03, band, d - 0.03, 0.006), y: top - t - band / 2 }];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: leg(0.028, 0.018, legH), x: sx * ix, y: legH / 2, z: sz * iz, rz: -sx * splay, rx: sz * splay });
    for (const sz of [-1, 1]) parts.push({ geo: new THREE.BoxGeometry(2 * ix - 0.04, 0.06, 0.022), y: legH - 0.03, z: sz * iz });
    for (const sx of [-1, 1]) parts.push({ geo: new THREE.BoxGeometry(0.022, 0.06, 2 * iz - 0.04), x: sx * ix, y: legH - 0.03 });
    add(mergeFlat(parts), dark);
  } else if (TABLE_MOCK === 'b') {
    const t = 0.04, cut = 0.16, s = new THREE.Shape();
    const pts = [[-w / 2 + cut, -d / 2], [w / 2 - cut, -d / 2], [w / 2, -d / 2 + cut], [w / 2, d / 2 - cut], [w / 2 - cut, d / 2], [-w / 2 + cut, d / 2], [-w / 2, d / 2 - cut], [-w / 2, -d / 2 + cut]];
    pts.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x, z));
    const topGeo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 1 });
    topGeo.rotateX(Math.PI / 2); topGeo.translate(0, top, 0); // 모양의 y 가 z 로 눕고 두께가 아래로 내려간다
    add(topGeo, wood);
    const legH = top - t, ix = w / 2 - 0.2, iz = d / 2 - 0.13, splay = 0.16, parts = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: leg(0.022, 0.012, legH + 0.02, 6), x: sx * (ix + Math.sin(splay) * legH / 2 * 0.5), y: legH / 2, z: sz * (iz + Math.sin(splay) * legH / 2 * 0.3), rz: -sx * splay, rx: sz * splay * 0.6 });
    add(mergeFlat(parts), dark);
    // 아래 살 선반: 다리 사이에 가로 살 다섯
    const slats = [];
    for (let k = 0; k < 5; k++) slats.push({ geo: chamferBox(2 * ix - 0.02, 0.018, 0.07, 0.005), y: 0.13, z: (k - 2) * 0.1 });
    for (const sz of [-1, 1]) slats.push({ geo: new THREE.BoxGeometry(0.02, 0.03, 0.56), x: sz * (ix - 0.01), y: 0.11 });
    add(mergeFlat(slats), wood);
  } else {
    const t = 0.04, R = w / 2, legH = top - t - 0.02;
    const topGeo = new THREE.CylinderGeometry(R, R, t, 12); topGeo.translate(0, top - t / 2, 0);
    add(topGeo, wood);
    const rim = new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.016, 12, 1, true); rim.translate(0, top - 0.006, 0); // 윗판 둘레 포인트 색 띠
    add(rim, accent);
    const parts = [{ geo: new THREE.CylinderGeometry(R - 0.06, R - 0.06, 0.02, 12, 1, true), y: top - t - 0.01 }]; // 윗판 밑 테
    const r = R * 0.62;
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; parts.push({ geo: leg(0.026, 0.018, legH, 6), x: Math.cos(a) * r, y: legH / 2, z: Math.sin(a) * r }); }
    for (const a of [Math.PI / 4, -Math.PI / 4]) parts.push({ geo: new THREE.BoxGeometry(2 * r, 0.03, 0.03), y: 0.1, ry: a });
    add(mergeFlat(parts), dark);
  }
  const mug = add(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 8, 1, true), tone(C, 'paper')); mug.position.set(w / 2 - 0.16, top + 0.045, d / 2 - 0.14);
  const coffee = add(new THREE.CircleGeometry(0.042, 8), tone(C, 'woodDark')); coffee.rotation.x = -Math.PI / 2; coffee.position.set(w / 2 - 0.16, top + 0.08, d / 2 - 0.14);
  return { hw: w / 2 + 0.25, hd: d / 2 + 0.25 };
}

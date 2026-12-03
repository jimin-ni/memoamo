// 좌식 탁자 (lowTable): 짙은 틀 안에 밝은 판이 한 단 내려앉은 윗판, 바깥으로 조금 벌어진 다리, 아래 살 선반 (Yoon, 2026-12-03, 시안 b 를 2.0 x 1.75 로).
// 크기는 방의 다른 가구와 같은 자다 (소파 1.96, 앉는 높이 0.46). 예전 탁자(2.6 x 1.8, 높이 0.56)는 Kenney 커피 탁자를 두 배로 늘린 것이었다.
// 방석에 앉으면 카메라가 어깨 너머에서 윗판을 내려다본다 (loop.js 의 SIT_CAM): 다리는 거의 안 보이고 윗판이 화면을 채워서, 윗판의 짜임(틀과 판)이 생김새를 맡는다.
// 서버의 바닥 크기(layout.ts 의 HAND_FOOTPRINT)와 윗면 높이(surfaces.ts)가 이 값과 같아야 한다.
import * as THREE from 'three';
import { chamferBox, mergeFlat } from './chamfer.js';
import { tone } from './palette.js';

export const LOW_TABLE = { w: 2.0, d: 1.75, top: 0.42 };
/** 방석: 탁자 앞 가장자리에서 0.45 앞 (탁자 가운데에서 잰 거리) */
export const LOW_TABLE_SEAT = LOW_TABLE.d / 2 + 0.45;

/** g 에 좌식 탁자를 짓는다. 러그(it.rug 또는 탁자보다 1.3 x 1.4 큰 것)와 앞 방석도 둔다 */
export function buildLowTable(ctx, g, it, build) {
  const { C } = ctx, { w, d, top } = LOW_TABLE;
  const wood = tone(C, 'woodB'), dark = tone(C, 'woodDark');
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // 러그는 종이 색 바탕에 포인트 색 테두리다: 바닥 널(나무색)과 구별된다
  ctx.fitModel(g, build, 'rugRectangle', { z: 0.2, y: 0.004, w: it.rug?.w ?? w + 1.3, h: 0.02, d: it.rug?.d ?? d + 1.4, rug: true, as: { carpet: 'carpetWhite', carpetDarker: 'carpet' } });
  ctx.fitModel(g, build, 'pillow', { z: LOW_TABLE_SEAT, w: 0.6, h: 0.09, d: 0.6, lay: true });
  // 짙은 틀(폭 0.08)과 다리. 다리는 틀 안쪽에서 바깥으로 조금 벌어진다
  const t = 0.04, f = 0.08, legH = top - t, ix = w / 2 - 0.22, iz = d / 2 - 0.15, splay = 0.13, frame = [];
  for (const sz of [-1, 1]) frame.push({ geo: chamferBox(w, t, f, 0.008), y: top - t / 2, z: sz * (d / 2 - f / 2) });
  for (const sx of [-1, 1]) frame.push({ geo: chamferBox(f, t, d - 2 * f, 0.008), x: sx * (w / 2 - f / 2), y: top - t / 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.CylinderGeometry(0.028, 0.015, legH + 0.02, 6, 1, true); // 밑면은 바닥에 닿아 보이지 않는다
    frame.push({ geo: leg, x: sx * (ix + 0.02), y: legH / 2, z: sz * (iz + 0.015), rz: -sx * splay, rx: sz * splay * 0.7 });
  }
  for (const sx of [-1, 1]) frame.push({ geo: chamferBox(0.03, 0.03, 2 * iz - 0.05, 0.006), x: sx * (ix - 0.04), y: 0.12 });
  add(mergeFlat(frame), dark);
  // 밝은 판: 틀 안에 4 mm 내려앉는다. 아래 살 선반의 살 여섯도 같은 밝은 나무다
  const panel = [{ geo: new THREE.BoxGeometry(w - 2 * f, t - 0.004, d - 2 * f), y: top - t / 2 - 0.002 }];
  for (let k = 0; k < 6; k++) panel.push({ geo: chamferBox(2 * ix - 0.04, 0.018, 0.08, 0.005), y: 0.144, z: (k - 2.5) * (2 * iz - 0.1) / 6 });
  add(mergeFlat(panel), wood);
  return { hw: w / 2 + 0.25, hd: d / 2 + 0.25 };
}

// [개발 서버에서만] ?refit=1: 예전 탁자(2.6 x 1.8, 높이 0.56) 위에 저장된 물건을 새 윗판으로 옮겨 보인다. 저장하지 않는다.
// DB 는 .claude/session-artifacts/db/table-refit.mjs 가 같은 셈으로 고친다. 그 뒤에는 이 미리보기를 지운다
export const REFIT_PREVIEW = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' && new URLSearchParams(window.location.search).get('refit') === '1';
export function refitPreview(items) {
  const OLD = { hx: 1.3, hz: 0.9, top: 0.56 }, out = items.map(it => ({ ...it })), gone = new Set();
  for (const t of out.filter(it => it.type === 'lowTable')) {
    const a = THREE.MathUtils.degToRad(t.rot || 0), cos = Math.cos(a), sin = Math.sin(a);
    for (const it of out) {
      if (it === t || Math.abs((it.y || 0) - OLD.top) > 0.04) continue;
      const dx = it.x - t.x, dz = it.z - t.z, lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      if (Math.abs(lx) > OLD.hx || Math.abs(lz) > OLD.hz) continue;
      if (it.type === 'projector') { gone.add(it); continue; } // 휴대폰은 버블로 들어가는 길이라 탁자에 남긴다 (Yoon, 2026-12-03)
      const nx = lx * (LOW_TABLE.w / 2 - 0.16) / OLD.hx, nz = lz * (LOW_TABLE.d / 2 - 0.12) / OLD.hz;
      Object.assign(it, { x: t.x + nx * cos + nz * sin, z: t.z - nx * sin + nz * cos, y: LOW_TABLE.top });
    }
  }
  return out.filter(it => !gone.has(it));
}

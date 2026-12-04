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
/** 러그의 기본 크기: 탁자보다 1.3 x 1.4 크다. 서버의 HAND_FOOTPRINT.rug (layout.ts) 와 같다 */
export const RUG_DEFAULT = { w: LOW_TABLE.w + 1.3, d: LOW_TABLE.d + 1.4 };
/** 탁자의 러그는 탁자 가운데에서 지역 +z 로 이만큼 나와 있다 (convert-rugs.mjs 가 같은 값으로 따로 선 러그를 둔다) */
export const TABLE_RUG_Z = 0.2;

/**
 * g 에 네모 러그를 깐다: 종이 색 바탕에 포인트 색 테두리 (바닥 널의 나무색과 구별된다).
 * 그림자를 드리우지 않고 build.rugMeshes 에 들어 발소리가 먹먹해진다 (furniture.js 의 fitModel 의 rug).
 * item 을 주면 그 가구의 colors 로 칠하고 paintItem 으로 다시 칠할 수 있다 (따로 선 러그 가구). 바탕은 pale, 테두리는 fabric 부분이다
 */
export function buildRug(ctx, g, build, { z = 0, w = RUG_DEFAULT.w, d = RUG_DEFAULT.d }, item) {
  ctx.fitModel(g, build, 'rugRectangle', { z, y: 0.004, w, h: 0.02, d, rug: true, as: { carpet: 'carpetWhite', carpetDarker: 'carpet' }, item });
}

/** g 에 좌식 탁자를 짓는다. 러그(it.rug 또는 RUG_DEFAULT, it.rug 가 false 면 없다)와 앞 방석도 둔다 */
export function buildLowTable(ctx, g, it, build) {
  const { C } = ctx, { w, d, top } = LOW_TABLE;
  const wood = tone(C, 'woodB'), dark = tone(C, 'woodDark');
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // rug false: 러그를 따로 선 러그 가구(type "rug")로 옮긴 탁자
  if (it.rug !== false) buildRug(ctx, g, build, { z: TABLE_RUG_Z, w: it.rug?.w ?? RUG_DEFAULT.w, d: it.rug?.d ?? RUG_DEFAULT.d });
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

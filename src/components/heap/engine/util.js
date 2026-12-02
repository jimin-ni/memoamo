// 엔진 전체가 쓰는 순수 함수. 상태를 갖지 않는다.

export const thumbUrl = (reel, name) => `https://i.ytimg.com/vi/${reel.id}/${name}.jpg`;

// 시드를 받는 난수. 같은 시드는 같은 수열을 낸다.
export function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 꼭짓점 법선이 모두 면의 법선과 같은가 (면마다 꼭짓점을 따로 가진 각진 모델). 그렇다면 flatShading 을 켜도 화면이 같다.
// 모델의 재질을 각진 재질 하나의 셰이더로 모으는 데 쓴다 (2026-12-01: 같은 모양인데 셰이더가 따로 지어졌다)
export function isFaceted(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  if (!p || !n) return false;
  const idx = geometry.index?.array, count = idx ? idx.length : p.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = idx ? idx[i] : i, b = idx ? idx[i + 1] : i + 1, c = idx ? idx[i + 2] : i + 2;
    const ux = p.getX(b) - p.getX(a), uy = p.getY(b) - p.getY(a), uz = p.getZ(b) - p.getZ(a);
    const vx = p.getX(c) - p.getX(a), vy = p.getY(c) - p.getY(a), vz = p.getZ(c) - p.getZ(a);
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx, len = Math.hypot(fx, fy, fz);
    if (!len) continue; // 넓이 없는 삼각형
    for (const j of [a, b, c]) if ((n.getX(j) * fx + n.getY(j) * fy + n.getZ(j) * fz) / len < 0.995) return false;
  }
  return true;
}

// root 아래의 MeshStandardMaterial 중 그것을 쓰는 메시가 모두 각진 모양인 재질에 flatShading 을 켠다 (화면은 같다).
// 각진 재질과 둥근 재질이 같은 모양인데도 셰이더가 따로 지어지므로, 방의 재질을 각진 쪽 하나로 모은다 (index.js 의 precompile, furniture.js).
const facetedCache = new WeakMap();
export function flattenFaceted(root) {
  const ok = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    let f = facetedCache.get(o.geometry);
    if (f === undefined) { f = isFaceted(o.geometry); facetedCache.set(o.geometry, f); }
    for (const m of [].concat(o.material)) if (m?.isMeshStandardMaterial && !m.flatShading) ok.set(m, (ok.get(m) ?? true) && f);
  });
  for (const [m, f] of ok) if (f) { m.flatShading = true; m.needsUpdate = true; }
}

// keep: 이 객체보다 오래 사는 지오메트리와 재질의 Set (모델 캐시)
export function disposeScene(scene, keep) {
  scene.traverse(o => {
    if (!keep?.has(o.geometry)) o.geometry?.dispose();
    for (const m of [].concat(o.material ?? [])) {
      if (keep?.has(m)) continue;
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}

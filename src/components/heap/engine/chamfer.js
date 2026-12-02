// 모서리를 한 단 비스듬히 깎은 상자: 면 6, 모서리 띠 12, 꼭짓점 세모 8 = 삼각형 44 (RoundedBoxGeometry 한 단은 108).
// 꼭짓점은 공유하지 않는다: 면마다 평평한 그늘이다 (Kenney 가구와 같은 각진 모양).
// k: 모서리에서 깎아 낸 다리 길이. 각 변의 절반을 넘지 않게 부르는 쪽이 정한다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function chamferBox(w, h, d, k) {
  const H = [w / 2, h / 2, d / 2];
  // 꼭짓점 (s = 각 축의 부호, a = 그 축 쪽 면 위에 있는 점)
  const v = (s, a) => H.map((hv, i) => s[i] * (i === a ? hv : hv - k));
  const pos = [];
  const tri = (p, q, r) => { // 볼록한 모양이고 가운데가 원점이라, 법선이 바깥을 보게 감는다
    const e1 = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)), e2 = new THREE.Vector3(...r).sub(new THREE.Vector3(...p));
    const n = e1.cross(e2), c = new THREE.Vector3(...p).add(new THREE.Vector3(...q)).add(new THREE.Vector3(...r));
    pos.push(...(n.dot(c) >= 0 ? [...p, ...q, ...r] : [...p, ...r, ...q]));
  };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  const S = [-1, 1];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (const sa of S) { // 면: 축 a 의 sa 쪽
      const at = (sb, sc) => { const s = []; s[a] = sa; s[b] = sb; s[c] = sc; return v(s, a); };
      quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
    }
    for (const sa of S) for (const sb of S) { // 모서리 띠: 축 a, b 가 만나고 축 c 를 따라 달린다
      const at = (sc, t) => { const s = []; s[a] = sa; s[b] = sb; s[c] = sc; return v(s, t); };
      quad(at(-1, a), at(1, a), at(1, b), at(-1, b));
    }
  }
  for (const sx of S) for (const sy of S) for (const sz of S) tri(v([sx, sy, sz], 0), v([sx, sy, sz], 1), v([sx, sy, sz], 2)); // 꼭짓점 세모
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

// 같은 재질로 칠할 조각들을 기하 하나로 합친다 (그리기 한 번). 조각마다 index 와 uv 를 버리고 자리를 구워 넣는다.
// 법선은 다시 셈하지 않는다: 각진 조각은 이미 면마다 평평하다 (flat 재질은 화면에서 다시 각지게 칠한다).
// parts: [{ geo, x?, y?, z?, rx?, ry?, rz? }] — geo 는 이 함수가 가져가 버린다
export function mergeFlat(parts) {
  const geos = parts.map(({ geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    return g;
  });
  const out = mergeGeometries(geos);
  geos.forEach(g => g.dispose());
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

// 여러 상자의 고른 면만 한 기하로 모은다 (면마다 삼각형 둘). 보이지 않는 면(책의 뒤, 밑)은 아예 만들지 않는다.
// boxes: [{ x, y, z, w, h, d, rx?, ry?, rz? }] (가운데, 크기, 제 가운데에서 도는 각), faces: '+x' '-x' '+y' '-y' '+z' '-z' 중 고른 것
const FACE = { '+x': [0, 1], '-x': [0, -1], '+y': [1, 1], '-y': [1, -1], '+z': [2, 1], '-z': [2, -1] };
export function boxFaces(boxes, faces) {
  const pos = [], nor = [];
  const R = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const bx of boxes) {
    const c = [bx.x, bx.y, bx.z], h = [bx.w / 2, bx.h / 2, bx.d / 2];
    R.makeRotationFromEuler(new THREE.Euler(bx.rx ?? 0, bx.ry ?? 0, bx.rz ?? 0)); // 상자마다 제 가운데에서 돈다 (기댄 책, 비뚤게 쌓은 책)
    for (const f of faces) {
      const [a, s] = FACE[f], b = (a + 1) % 3, e = (a + 2) % 3;
      const at = (sb, se) => { const p = [0, 0, 0]; p[a] = s * h[a]; p[b] = sb * h[b]; p[e] = se * h[e]; v.fromArray(p).applyMatrix4(R); return [v.x + c[0], v.y + c[1], v.z + c[2]]; };
      // 축 순서 (a, b, e) 가 오른손 좌표라 이 차례로 감으면 +a 쪽 면이 바깥을 본다. - 쪽은 거꾸로 감는다
      const q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
      if (s < 0) q.reverse();
      pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
      const n = [0, 0, 0]; n[a] = s; v.fromArray(n).transformDirection(R);
      for (let i = 0; i < 6; i++) nor.push(v.x, v.y, v.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

// 모서리를 한 단 비스듬히 깎은 상자: 면 6, 모서리 띠 12, 꼭짓점 세모 8 = 삼각형 44 (RoundedBoxGeometry 한 단은 108).
// 꼭짓점은 공유하지 않는다: 면마다 평평한 그늘이다 (Kenney 가구와 같은 각진 모양).
// k: 모서리에서 깎아 낸 다리 길이. 각 변의 절반을 넘지 않게 부르는 쪽이 정한다.
import * as THREE from 'three';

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

// 여러 상자의 고른 면만 한 기하로 모은다 (면마다 삼각형 둘). 보이지 않는 면(책의 뒤, 밑)은 아예 만들지 않는다.
// boxes: [{ x, y, z, w, h, d }] (가운데와 크기), faces: '+x' '-x' '+y' '-y' '+z' '-z' 중 고른 것
const FACE = { '+x': [0, 1], '-x': [0, -1], '+y': [1, 1], '-y': [1, -1], '+z': [2, 1], '-z': [2, -1] };
export function boxFaces(boxes, faces) {
  const pos = [], nor = [];
  for (const bx of boxes) {
    const c = [bx.x, bx.y, bx.z], h = [bx.w / 2, bx.h / 2, bx.d / 2];
    for (const f of faces) {
      const [a, s] = FACE[f], b = (a + 1) % 3, e = (a + 2) % 3;
      const at = (sb, se) => { const p = [...c]; p[a] += s * h[a]; p[b] += sb * h[b]; p[e] += se * h[e]; return p; };
      // 축 순서 (a, b, e) 가 오른손 좌표라 이 차례로 감으면 +a 쪽 면이 바깥을 본다. - 쪽은 거꾸로 감는다
      const q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
      if (s < 0) q.reverse();
      pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
      const n = [0, 0, 0]; n[a] = s;
      for (let i = 0; i < 6; i++) nor.push(...n);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

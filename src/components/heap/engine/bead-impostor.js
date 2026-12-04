// 깎은 구슬: 구슬마다 카메라를 보는 사각형 하나(삼각형 2). 셰이더가 그 안에 육각형 구슬을 그린다.
// 면은 13 개(가운데 하나, 안쪽 고리 여섯, 바깥 고리 여섯)이고 면마다 평평한 법선이라 방의 불빛을 진짜로 받는다 (Kenney 처럼 각진 그늘).
// 구슬마다 면의 방향을 instance 번호로 조금씩 돌려 줄이 한 무늬로 보이지 않는다.
// 기하로 지은 20면체 구슬(삼각형 20)과 달리 가까이 보아도 모양이 무너지지 않고, 멀리서는 2 px 로 같다.
// 그림자는 드리우지도 받지도 않는다: 사각형이 카메라를 보므로 빛에서 본 모양이 맞지 않는다.
import * as THREE from 'three';

const VERT_HEAD = /* glsl */`
varying vec2 vBead;
varying float vSpin;
`;
// 가운데를 instance 행렬로 옮기고, 크기는 그 행렬(과 모델 배율)의 x, y 열 길이로 보는 공간에서 편다. 반지름의 반만큼 카메라 쪽으로 당겨 잎에 묻히지 않게 한다
const VERT_BODY = /* glsl */`
vBead = position.xy;
vSpin = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453) * 6.2831853;
vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float sx = length((modelViewMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
float sy = length((modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
mvPosition.xy += position.xy * vec2(sx, sy);
mvPosition.z += 0.5 * min(sx, sy);
gl_Position = projectionMatrix * mvPosition;
`;
const FRAG_HEAD = /* glsl */`
varying vec2 vBead;
varying float vSpin;
const float TAU = 6.2831853;
vec3 beadFacet() {
  float c = cos(-vSpin), s = sin(-vSpin);
  vec2 p = mat2(c, -s, s, c) * vBead;
  // 육각 거리: 변의 법선 세 방향에 대한 투영의 최대 (꼭짓점까지 1)
  float hr = max(max(abs(p.y), abs(dot(p, vec2(0.8660254, 0.5)))), abs(dot(p, vec2(0.8660254, -0.5)))) / 0.8660254;
  if (hr > 1.0) discard;
  if (hr < 0.36) return vec3(0.0, 0.0, 1.0);
  float k = floor(mod(atan(p.y, p.x) + vSpin, TAU) / (TAU / 6.0));
  float a = (k + 0.5) * (TAU / 6.0), rho = hr < 0.74 ? 0.5 : 0.86;
  return normalize(vec3(cos(a) * rho, sin(a) * rho, sqrt(1.0 - rho * rho)));
}
`;

/**
 * mat 에 구슬 셰이더를 단다. 같은 재질을 다른 데 쓰지 않는다.
 * lit: false 면 조명 없는 재질(MeshBasicMaterial)이다. 면마다 밝기만 바꿔 깎인 모양을 보인다
 */
export function facetBead(mat, { lit = true } = {}) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + (lit
      ? sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = beadFacet();')
      : sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= 0.55 + 0.45 * beadFacet().z;'));
  };
  mat.customProgramCacheKey = () => 'facet-bead-' + (lit ? 1 : 0);
  return mat;
}

/** 구슬 instance 메시: 행렬의 이동이 가운데, x/y 열 길이가 반지름이다. 광선 판정은 하지 않는다 (트리 표면 묻기와 누르기를 가리지 않게) */
export function beadMesh(mat, count, opts) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), facetBead(mat, opts), count);
  m.castShadow = m.receiveShadow = false;
  m.raycast = () => {};
  return m;
}
